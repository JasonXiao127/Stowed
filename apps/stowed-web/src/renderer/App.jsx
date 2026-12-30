import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  useTheme,
  UrlInput,
  QueuePanel,
  DownloadIcon,
  DiscIcon,
  SettingsIcon,
  SunIcon,
  MoonIcon,
  XIcon,
  NoteIcon,
  CheckIcon,
} from '@stowed/shared-ui';
import MetadataEditor from './components/MetadataEditor';
import Library from './components/Library';
import InspectPanel from './components/InspectPanel';
import SettingsPanel from './components/SettingsPanel';
import PlayerBar from './components/PlayerBar';
import api from './api';

let toastId = 0;

function isJobActive(job) {
  if (!job) return false;
  const status = job.status || '';
  const stage = job.stage || '';
  return ['Pending', 'Fetching', 'Processing'].includes(status) ||
    (stage && !['done', 'failed'].includes(stage) && status !== 'Complete' && status !== 'Failed');
}

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest && target.closest('[contenteditable="true"]'));
}

function sponsorBlockLabel(value) {
  switch (value) {
    case 'mark:all': return 'SponsorBlock: Mark all';
    case 'mark:music_offtopic': return 'SponsorBlock: Mark off-topic';
    case 'remove:music_offtopic': return 'SponsorBlock: Remove off-topic';
    case 'remove:sponsor': return 'SponsorBlock: Remove sponsors';
    default: return 'SponsorBlock';
  }
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [view, setView] = useState('download');
  const [queue, setQueue] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [showMetadata, setShowMetadata] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [libraryKey, setLibraryKey] = useState(0);
  const [libraryCount, setLibraryCount] = useState(null);
  const [currentPlayingPath, setCurrentPlayingPath] = useState(null);
  const [playlist, setPlaylist] = useState([]);
  const [settings, setSettings] = useState(null);
  const [system, setSystem] = useState(null);
  const [systemLoading, setSystemLoading] = useState(true);
  const [inspectResult, setInspectResult] = useState(null);
  const [inspectSourceUrl, setInspectSourceUrl] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [searchFocusSignal, setSearchFocusSignal] = useState(0);
  const timersRef = useRef(new Map());
  const composerRef = useRef(null);
  const searchInputRef = useRef(null);
  const pendingFocusRef = useRef(null);
  const inspectReqRef = useRef(0);

  const toArr = (value) => (Array.isArray(value) ? value : []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    const id = ++toastId;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    const timer = setTimeout(() => dismissToast(id), 4000);
    timersRef.current.set(id, timer);
  }, [dismissToast]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  // Global shortcuts: Cmd/Ctrl+K -> composer, / -> library search, Esc -> modals.
  useEffect(() => {
    const requestFocus = (target) => {
      if (target === 'composer') {
        if (view === 'download') {
          composerRef.current?.focus?.();
          return;
        }
        pendingFocusRef.current = 'composer';
        setView('download');
        return;
      }
      setSearchFocusSignal((n) => n + 1);
      if (view === 'library') {
        searchInputRef.current?.focus?.();
        return;
      }
      pendingFocusRef.current = 'search';
      setView('library');
    };

    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (showClearConfirm) {
          e.preventDefault();
          setShowClearConfirm(false);
        }
        return;
      }
      if (showClearConfirm || showMetadata) return;
      if (isTypingTarget(e.target)) return;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        requestFocus('composer');
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        requestFocus('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, showClearConfirm, showMetadata]);

  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return undefined;
    if (target === 'composer' && view === 'download') {
      pendingFocusRef.current = null;
      const t = setTimeout(() => composerRef.current?.focus?.(), 0);
      return () => clearTimeout(t);
    }
    if (target === 'search' && view === 'library') {
      pendingFocusRef.current = null;
      const t = setTimeout(() => searchInputRef.current?.focus?.(), 0);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [view]);

  useEffect(() => {
    api.getQueue().then((q) => setQueue(toArr(q))).catch((err) => {
      console.error(err);
      showToast('Failed to load queue', 'error');
    });
  }, [showToast]);

  useEffect(() => {
    let cancelled = false;
    api.getSettings()
      .then((s) => { if (!cancelled) setSettings(s || null); })
      .catch(() => {});
    api.getSystem()
      .then((sys) => { if (!cancelled) setSystem(sys || null); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setSystemLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const cleanupAuth = api.onAuthRejected ? api.onAuthRejected(() => {
      showToast('API key rejected — re-enter it in Settings', 'error');
    }) : () => {};

    const cleanupQueue = api.onQueueUpdated((updatedQueue) => {
      setQueue(toArr(updatedQueue));
    });

    const cleanupProgress = api.onDownloadProgress((progress) => {
      setQueue((prev) =>
        prev.map((job) =>
          job.id === progress.id
            ? {
                ...job,
                progress: progress.progress ?? job.progress,
                downloadedBytes: progress.downloadedBytes ?? job.downloadedBytes,
                totalBytes: progress.totalBytes ?? job.totalBytes,
                speed: progress.speed ?? job.speed,
                eta: progress.eta ?? job.eta,
                elapsed: progress.elapsed ?? job.elapsed,
                stage: progress.stage || job.stage,
                status: progress.status || job.status,
              }
            : job
        )
      );
    });

    const cleanupComplete = api.onDownloadComplete((result) => {
      showToast(`Downloaded ${(result.outputPath || '').split('/').pop()}`, 'success');
      setLibraryKey((k) => k + 1);
    });

    const cleanupAllDone = api.onAllDownloadsComplete(() => {
      showToast('All downloads finished', 'success');
      setLibraryKey((k) => k + 1);
    });

    return () => {
      cleanupAuth();
      cleanupQueue();
      cleanupProgress();
      cleanupComplete();
      cleanupAllDone();
    };
  }, [showToast]);

  const statusPills = useMemo(() => {
    if (!settings) return [];
    const pills = [];
    if (settings.opusPreferred !== false) pills.push('Opus');
    if (settings.embedChapters) pills.push('Chapters');
    if (settings.sponsorblock) pills.push(sponsorBlockLabel(settings.sponsorblock));
    return pills;
  }, [settings]);

  const handleSettingsChange = useCallback((next) => {
    if (next) setSettings(next);
  }, []);

  const handleStartDownloads = async (urls) => {
    try {
      const result = await api.startDownloads(urls);
      if (result && result.skipped > 0) {
        showToast(`Skipped ${result.skipped} duplicate(s) — already in the queue`, 'warning');
      }
    } catch (err) {
      showToast(`Failed to start downloads: ${err.message}`, 'error');
      throw err;
    }
  };

  const handleInspect = useCallback(async (url) => {
    const target = String(url || '').trim();
    if (!target) return;
    const reqId = inspectReqRef.current + 1;
    inspectReqRef.current = reqId;
    setInspectSourceUrl(target);
    setInspectResult(null);
    setInspecting(true);
    try {
      const result = await api.inspectUrl(target, 20);
      if (inspectReqRef.current !== reqId) return;
      setInspectResult(result || null);
    } catch (err) {
      if (inspectReqRef.current !== reqId) return;
      setInspectResult(null);
      showToast(`Inspect failed: ${err.message}`, 'error');
    } finally {
      if (inspectReqRef.current === reqId) setInspecting(false);
    }
  }, [showToast]);

  const closeInspect = useCallback(() => {
    inspectReqRef.current += 1;
    setInspecting(false);
    setInspectResult(null);
    setInspectSourceUrl('');
  }, []);

  const handleCancelAll = () => {
    setShowClearConfirm(true);
  };

  const handleClearConfirm = async (deleteFiles) => {
    setClearing(true);
    setShowClearConfirm(false);

    try {
      if (deleteFiles) {
        const completeJobs = queue.filter(
          (j) => j.status === 'Complete' && j.outputPath
        );
        if (completeJobs.length > 0) {
          const paths = completeJobs.map((j) => j.outputPath);
          const results = await api.deleteFiles(paths);
          const deleted = results.filter((r) => r.deleted).length;
          const failed = results.filter((r) => !r.deleted).length;
          if (deleted > 0 && failed === 0) {
            showToast(`Deleted ${deleted} audio file(s)`, 'success');
          } else if (deleted > 0) {
            showToast(`Deleted ${deleted} file(s), ${failed} could not be deleted`, 'warning');
          } else if (failed > 0) {
            showToast(`${failed} file(s) could not be deleted`, 'warning');
          }
        }
      }
      await api.cancelDownloads();
      setQueue([]);
      setLibraryKey((k) => k + 1);
    } catch (err) {
      showToast(`Failed to clear downloads: ${err.message}`, 'error');
    }
    setClearing(false);
  };

  const handleCancelJob = async (jobId) => {
    try {
      await api.cancelJob(jobId);
    } catch (err) {
      showToast(`Failed to cancel job: ${err.message}`, 'error');
    }
  };

  const handleRetryJob = async (jobId) => {
    try {
      await api.retryJob(jobId);
    } catch (err) {
      showToast(`Failed to retry job: ${err.message}`, 'error');
    }
  };

  const handleRetryAll = async (failedIds) => {
    const ids = Array.isArray(failedIds) ? failedIds : [];
    if (ids.length === 0) return;
    let failures = 0;
    let lastError = '';
    for (const id of ids) {
      try {
        await api.retryJob(id);
      } catch (err) {
        failures += 1;
        lastError = err && err.message ? err.message : '';
      }
    }
    if (failures > 0) {
      showToast(
        `Failed to retry ${failures} job${failures === 1 ? '' : 's'}${lastError ? `: ${lastError}` : ''}`,
        'error'
      );
    }
  };

  const handleRemoveJob = async (jobId) => {
    try {
      await api.removeJob(jobId);
      setQueue((prev) => prev.filter((j) => j.id !== jobId));
    } catch (err) {
      showToast(`Failed to remove job: ${err.message}`, 'error');
    }
  };

  const thumbUrlFor = useCallback((job) => {
    if (job && job.thumbnailUrl) {
      try {
        return api.thumbUrl(job.thumbnailUrl);
      } catch (_) {
        return '';
      }
    }
    return '';
  }, []);

  const handleShowInFolder = (filePath) => {
    const win = api.openFile(filePath);
    if (!win) {
      showToast('Popup blocked — allow popups to download the file', 'warning');
    }
  };

  const handleEditDownloadedFile = (filePath) => {
    setSelectedFile(filePath);
    setShowMetadata(true);
  };

  const handleCloseMetadata = () => {
    setShowMetadata(false);
    setSelectedFile(null);
    setLibraryKey((k) => k + 1);
  };

  const handlePlayFromLibrary = useCallback((path, list) => {
    if (!path) return;
    const normalized = Array.isArray(list) ? list.filter((t) => t && t.path) : [];
    if (normalized.some((t) => t.path === path)) {
      setPlaylist(normalized);
    } else {
      const fallbackTitle = (path.split('/').filter(Boolean).pop() || '');
      setPlaylist([{ path, title: fallbackTitle, artist: '', album: '', hasCover: true }]);
    }
    setCurrentPlayingPath(path);
  }, []);

  const handlePlayQueueJob = useCallback((path) => {
    if (!path) return;
    const items = queue
      .filter((j) => j.status === 'Complete' && j.outputPath)
      .map((j) => ({
        path: j.outputPath,
        title: j.title || (j.outputPath.split('/').filter(Boolean).pop() || ''),
        artist: j.uploader || '',
        album: '',
        hasCover: Boolean(j.thumbnailUrl),
      }));
    if (items.some((item) => item.path === path)) {
      setPlaylist(items);
    } else {
      const fallbackTitle = (path.split('/').filter(Boolean).pop() || '');
      setPlaylist([{ path, title: fallbackTitle, artist: '', album: '', hasCover: true }]);
    }
    setCurrentPlayingPath(path);
  }, [queue]);

  const handleSelectTrack = useCallback((path) => {
    if (path) setCurrentPlayingPath(path);
  }, []);

  const handlePlayerClose = useCallback(() => {
    setCurrentPlayingPath(null);
    setPlaylist([]);
  }, []);

  const activeQueueCount = queue.filter(isJobActive).length;
  const hasQueue = queue.length > 0;
  const completedCount = queue.filter((j) => j.status === 'Complete' && j.outputPath).length;

  const ytdlp = system?.ytdlp || null;
  const engineOk = Boolean(ytdlp && ytdlp.version && !ytdlp.error);
  const engineLabel = systemLoading
    ? 'Checking…'
    : ytdlp?.version
      ? `yt-dlp ${ytdlp.version}`
      : ytdlp?.error
        ? 'yt-dlp unavailable'
        : 'yt-dlp unknown';
  const engineTitle = ytdlp?.error
    ? `yt-dlp error: ${ytdlp.error}`
    : ytdlp?.version
      ? `yt-dlp ${ytdlp.version}`
      : 'Engine status';

  const renderNavItems = (mobile = false) => {
    const baseClass = mobile ? 'mobile-tab' : 'nav-item';
    const items = [
      {
        id: 'download',
        label: 'Download',
        icon: <DownloadIcon size={mobile ? 19 : 17} />,
        badge: activeQueueCount > 0 ? activeQueueCount : null,
        badgeClass: mobile ? 'mobile-tab-badge' : 'nav-badge',
        badgeLabel: `${activeQueueCount} active download${activeQueueCount === 1 ? '' : 's'}`,
      },
      {
        id: 'library',
        label: 'Library',
        icon: <DiscIcon size={mobile ? 19 : 17} />,
        count: libraryCount != null ? libraryCount : null,
      },
      {
        id: 'settings',
        label: 'Settings',
        icon: <SettingsIcon size={mobile ? 19 : 17} />,
      },
    ];
    return items.map((item) => (
      <button
        key={item.id}
        type="button"
        className={`${baseClass}${view === item.id ? ' active' : ''}`}
        onClick={() => setView(item.id)}
        aria-current={view === item.id ? 'page' : undefined}
        title={item.label}
      >
        <span className={mobile ? 'mobile-tab-icon' : 'nav-icon'} aria-hidden="true">{item.icon}</span>
        <span className={mobile ? 'mobile-tab-label' : 'nav-label'}>{item.label}</span>
        {item.badge ? (
          <span className={item.badgeClass} aria-label={item.badgeLabel}>{item.badge}</span>
        ) : null}
        {item.count != null ? (
          <span className={mobile ? 'mobile-tab-count' : 'nav-count'} aria-label={`${item.count} tracks`}>{item.count}</span>
        ) : null}
      </button>
    ));
  };

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden="true">
            <NoteIcon size={17} />
          </span>
          <span className="brand-name">Stow</span>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {renderNavItems(false)}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-engine"
            onClick={() => setView('settings')}
            title={engineTitle}
            aria-label={`Engine status: ${engineLabel}. Open settings`}
          >
            <span className={`engine-dot ${engineOk ? 'is-ok' : 'is-warn'}`} aria-hidden="true" />
            <span className="engine-info">
              <span className="engine-label">Engine</span>
              <span className="engine-version">{engineLabel}</span>
            </span>
          </button>
          <div className="sidebar-footer-row">
            <button
              type="button"
              className="sidebar-theme-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title="Toggle theme"
            >
              {theme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
              <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
            </button>
            <span className="sidebar-kbd" aria-label="Shortcut Command K" title="Quick download shortcut">
              <kbd>⌘</kbd><kbd>K</kbd>
            </span>
          </div>
        </div>
      </aside>

      <div className="app-body">
        <header className="mobile-topbar">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <NoteIcon size={16} />
            </span>
            <span className="brand-name">Stow</span>
          </div>
          <div className="mobile-topbar-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title="Toggle theme"
            >
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>
          </div>
        </header>

        <main className="main">
          <div className="view-panel" hidden={view !== 'download'}>
            <div className="download-view">
              {hasQueue ? (
                <div className="view-header">
                  <div>
                    <h1 className="view-title">Download</h1>
                    <p className="view-sub">Add more links while your queue runs.</p>
                  </div>
                </div>
              ) : (
                <section className="hero" aria-label="Download audio">
                  <h1 className="hero-title">Download audio from YouTube</h1>
                  <p className="hero-sub">Paste a link. Get a tagged Opus file.</p>
                  {statusPills.length > 0 && (
                    <div className="hero-pills" aria-label="Active download settings">
                      {statusPills.map((pill, i) => (
                        <button
                          key={i}
                          type="button"
                          className="status-pill status-pill-btn"
                          onClick={() => setView('settings')}
                          title="Open settings"
                        >
                          {pill}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              )}

              <UrlInput
                onStartDownloads={handleStartDownloads}
                onInspect={handleInspect}
                inspecting={inspecting}
                inputRef={composerRef}
                statusPills={statusPills}
                onPasteError={(message) => showToast(message, 'warning')}
                onOpenSettings={() => setView('settings')}
              />

              {(inspecting || inspectResult) && (
                <InspectPanel
                  result={inspectResult}
                  loading={inspecting}
                  sourceUrl={inspectSourceUrl}
                  onClose={closeInspect}
                  onDownload={handleStartDownloads}
                  showToast={showToast}
                />
              )}

              {hasQueue && (
                <QueuePanel
                  queue={queue}
                  onCancelAll={handleCancelAll}
                  onCancelJob={handleCancelJob}
                  onRetryJob={handleRetryJob}
                  onRemoveJob={handleRemoveJob}
                  onEditFile={handleEditDownloadedFile}
                  onShowInFolder={handleShowInFolder}
                  onPlayFile={handlePlayQueueJob}
                  thumbUrlFor={thumbUrlFor}
                  onRetryAll={handleRetryAll}
                  currentPlayingPath={currentPlayingPath}
                />
              )}

              {completedCount > 0 && (
                <div className="recent-downloads">
                  <span className="recent-downloads-text">
                    <CheckIcon size={15} />
                    <span>{completedCount} downloaded — ready in Library</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => setView('library')}
                  >
                    Open Library
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="view-panel" hidden={view !== 'library'}>
            <Library
              onEdit={handleEditDownloadedFile}
              onDownload={handleShowInFolder}
              onPlay={handlePlayFromLibrary}
              reloadKey={libraryKey}
              searchInputRef={searchInputRef}
              focusSearchSignal={searchFocusSignal}
              currentPlayingPath={currentPlayingPath}
              onCountChange={setLibraryCount}
              onTotalChange={setLibraryCount}
            />
          </div>

          {view === 'settings' && (
            <div className="view-panel">
              <div className="view-header">
                <div>
                  <h1 className="view-title">Settings</h1>
                  <p className="view-sub">Engine, downloads, cookies and access.</p>
                </div>
              </div>
              <SettingsPanel showToast={showToast} onSettingsChange={handleSettingsChange} />
            </div>
          )}
        </main>

        <PlayerBar
          filePath={currentPlayingPath}
          playlist={playlist}
          onSelectTrack={handleSelectTrack}
          onEdit={handleEditDownloadedFile}
          onClose={handlePlayerClose}
        />

        <nav className="mobile-tabbar" aria-label="Primary navigation">
          {renderNavItems(true)}
        </nav>
      </div>

      {showClearConfirm && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowClearConfirm(false);
          }}
        >
          <div className="modal-dialog modal-dialog-narrow" role="dialog" aria-modal="true" aria-label="Clear downloads">
            <div className="confirm-dialog">
              <h3 className="confirm-title">
                Clear downloads?
              </h3>
              <p className="confirm-text">
                {completedCount > 0
                  ? `There ${completedCount === 1 ? 'is' : 'are'} ${completedCount} completed download(s) with audio files on disk.`
                  : 'No completed downloads with files to clean up.'}
              </p>
              <div className="confirm-actions">
                <div className="confirm-row">
                  <button
                    type="button"
                    className="btn btn-ghost btn-block"
                    onClick={() => setShowClearConfirm(false)}
                    disabled={clearing}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-block"
                    onClick={() => handleClearConfirm(false)}
                    disabled={clearing}
                  >
                    {clearing ? 'Clearing…' : 'Clear list'}
                  </button>
                </div>
                {completedCount > 0 && (
                  <button
                    type="button"
                    className="btn btn-danger btn-block confirm-danger"
                    onClick={() => handleClearConfirm(true)}
                    disabled={clearing}
                  >
                    {clearing ? 'Clearing…' : 'Clear and delete files'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showMetadata && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              if (typeof window !== 'undefined' && window.__stowRequestMetadataClose) window.__stowRequestMetadataClose();
              else handleCloseMetadata();
            }
          }}
        >
          <div className="modal-dialog modal-dialog-wide metadata-dialog" role="dialog" aria-modal="true" aria-label="Metadata editor">
            <MetadataEditor
              filePath={selectedFile}
              onClose={handleCloseMetadata}
              showToast={showToast}
            />
          </div>
        </div>
      )}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`} role="status">
            <span className="toast-dot" aria-hidden="true" />
            <span className="toast-msg">{t.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
            >
              <XIcon size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
