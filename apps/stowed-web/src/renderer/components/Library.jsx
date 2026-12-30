import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  SearchIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  ListIcon,
  GridIcon,
  PlayIcon,
  ShuffleIcon,
  DownloadIcon,
  PencilIcon,
  FolderIcon,
  FolderOpenIcon,
  NoteIcon,
  XIcon,
} from '@stowed/shared-ui';
import api from '../api';

const VIEWS = ['list', 'grid', 'folders'];
const PAGE_SIZE = 200;

function fmtDur(s) {
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return '';
  const m = Math.floor(n / 60);
  const sec = Math.floor(n % 60);
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}:${String(m % 60).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function stripExt(name) {
  return String(name || '').replace(/\.[^.]+$/, '');
}

export default function Library({
  onEdit,
  onDownload,
  onPlay,
  reloadKey = 0,
  searchInputRef,
  focusSearchSignal = 0,
  currentPlayingPath,
  onCountChange,
  onTotalChange,
}) {
  const [view, setViewState] = useState(() => {
    try {
      const saved = localStorage.getItem('stow-library-view');
      return VIEWS.includes(saved) ? saved : 'list';
    } catch (_) {
      return 'list';
    }
  });
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sort, setSort] = useState('name');
  const [order, setOrder] = useState('asc');
  const [retryTick, setRetryTick] = useState(0);

  // Library data (List / Grid), sourced from the tagged library API.
  const [libEntries, setLibEntries] = useState([]);
  const [libTotal, setLibTotal] = useState(0);
  const [libLoading, setLibLoading] = useState(true);
  const [libError, setLibError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(null);

  // Folder browser data (Folders), sourced from the filesystem API.
  const [dir, setDir] = useState('');
  const [dirName, setDirName] = useState('Downloads');
  const [parent, setParent] = useState(null);
  const [entries, setEntries] = useState([]);
  const [folderLoading, setFolderLoading] = useState(true);
  const [folderError, setFolderError] = useState(null);
  const dirRef = useRef('');

  const libReqRef = useRef(0);
  const folderReqRef = useRef(0);
  const handledSearchSignalRef = useRef(0);
  const onCountChangeRef = useRef(onCountChange);
  const onTotalChangeRef = useRef(onTotalChange);

  useEffect(() => {
    onCountChangeRef.current = onCountChange;
    onTotalChangeRef.current = onTotalChange;
  }, [onCountChange, onTotalChange]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  // `/` shortcut: make sure the search field exists (leave Folders mode) and focus it.
  useEffect(() => {
    if (!focusSearchSignal || focusSearchSignal === handledSearchSignalRef.current) return undefined;
    if (view === 'folders') {
      setViewState('list');
      try { localStorage.setItem('stow-library-view', 'list'); } catch (_) {}
      return undefined;
    }
    handledSearchSignalRef.current = focusSearchSignal;
    const t = setTimeout(() => searchInputRef?.current?.focus?.(), 0);
    return () => clearTimeout(t);
  }, [focusSearchSignal, view, searchInputRef]);

  const loadFolder = useCallback((targetDir) => {
    const id = folderReqRef.current + 1;
    folderReqRef.current = id;
    setFolderLoading(true);
    setFolderError(null);
    api.listFiles(targetDir)
      .then((data) => {
        if (folderReqRef.current !== id) return;
        const nextDir = data?.dir || '';
        dirRef.current = nextDir;
        setDir(nextDir);
        setDirName((nextDir || '').split('/').filter(Boolean).pop() || 'Downloads');
        setParent(data?.parent || null);
        setEntries(Array.isArray(data?.entries) ? data.entries : []);
      })
      .catch((err) => {
        if (folderReqRef.current !== id) return;
        setFolderError(err.message || 'Failed to load folder');
        setEntries([]);
      })
      .finally(() => {
        if (folderReqRef.current === id) setFolderLoading(false);
      });
  }, []);

  useEffect(() => {
    if (view === 'folders') {
      libReqRef.current += 1;
      return undefined;
    }
    const id = libReqRef.current + 1;
    libReqRef.current = id;
    setLibLoading(true);
    setLibError(null);
    setMoreError(null);
    setLoadingMore(false);
    api.getLibrary({ q: debouncedQuery, sort, order, limit: PAGE_SIZE, offset: 0 })
      .then((data) => {
        if (libReqRef.current !== id) return;
        const nextEntries = Array.isArray(data?.entries) ? data.entries : [];
        const total = Number(data?.total) || 0;
        setLibEntries(nextEntries);
        setLibTotal(total);
        onCountChangeRef.current?.(total);
        onTotalChangeRef.current?.(total);
      })
      .catch((err) => {
        if (libReqRef.current !== id) return;
        setLibError(err.message || 'Failed to load library');
        setLibEntries([]);
      })
      .finally(() => {
        if (libReqRef.current === id) setLibLoading(false);
      });
    return () => {
      if (libReqRef.current === id) libReqRef.current += 1;
    };
  }, [view, debouncedQuery, sort, order, reloadKey, retryTick]);

  useEffect(() => {
    if (view !== 'folders') {
      folderReqRef.current += 1;
      return undefined;
    }
    loadFolder(dirRef.current);
    return () => {
      folderReqRef.current += 1;
    };
  }, [view, reloadKey, retryTick, loadFolder]);

  const dirs = useMemo(() => entries.filter((e) => e.isDirectory), [entries]);
  const audio = useMemo(() => entries.filter((e) => !e.isDirectory && e.isAudio), [entries]);

  const playbackQueue = useMemo(() => libEntries.map((e) => ({
    path: e.path,
    title: e.title || e.name || '',
    artist: e.artist || '',
    album: e.album || '',
    hasCover: Boolean(e.hasCover),
  })), [libEntries]);

  const folderAudioQueue = useMemo(() => audio.map((e) => ({
    path: e.path,
    title: stripExt(e.name) || e.name || '',
    artist: '',
    album: '',
    hasCover: false,
  })), [audio]);

  const setViewMode = (next) => {
    setViewState(next);
    try { localStorage.setItem('stow-library-view', next); } catch (_) {}
  };

  const applyFilter = (term) => {
    const value = String(term || '').trim();
    if (!value) return;
    setQuery(value);
    setDebouncedQuery(value);
  };

  const clearQuery = () => {
    setQuery('');
    setDebouncedQuery('');
  };

  const playAll = () => {
    if (!playbackQueue.length) return;
    onPlay?.(playbackQueue[0].path, playbackQueue);
  };

  const shufflePlay = () => {
    if (!playbackQueue.length) return;
    const shuffled = [...playbackQueue];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    onPlay?.(shuffled[0].path, shuffled);
  };

  const playTrack = (entry) => {
    if (!entry?.path) return;
    const queue = playbackQueue.length
      ? playbackQueue
      : [{
          path: entry.path,
          title: entry.title || entry.name || '',
          artist: entry.artist || '',
          album: entry.album || '',
          hasCover: Boolean(entry.hasCover),
        }];
    onPlay?.(entry.path, queue);
  };

  const playFolderTrack = (entry) => {
    if (!entry?.path) return;
    const queue = folderAudioQueue.length
      ? folderAudioQueue
      : [{ path: entry.path, title: stripExt(entry.name) || entry.name || '', artist: '', album: '', hasCover: false }];
    onPlay?.(entry.path, queue);
  };

  const handleLoadMore = async () => {
    if (loadingMore || libLoading) return;
    const id = libReqRef.current + 1;
    libReqRef.current = id;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const data = await api.getLibrary({
        q: debouncedQuery,
        sort,
        order,
        limit: PAGE_SIZE,
        offset: libEntries.length,
      });
      if (libReqRef.current !== id) return;
      setLibEntries((prev) => [...prev, ...(Array.isArray(data?.entries) ? data.entries : [])]);
      if (typeof data?.total === 'number') setLibTotal(data.total);
    } catch (err) {
      if (libReqRef.current !== id) return;
      setMoreError(err.message || 'Failed to load more');
    } finally {
      setLoadingMore(false);
    }
  };

  const isCurrent = (path) => Boolean(currentPlayingPath && path && currentPlayingPath === path);
  const renderEq = () => (
    <span className="library-eq" aria-hidden="true">
      <span /><span /><span />
    </span>
  );

  const renderListSkeleton = () => (
    <div className="library-skeleton-list" role="status" aria-live="polite">
      <span className="sr-only">Loading library…</span>
      {Array.from({ length: 6 }).map((_, i) => (
        <div className="skeleton-row" key={i} aria-hidden="true">
          <span className="skeleton skeleton-thumb" />
          <span className="skeleton-row-lines">
            <span className="skeleton skeleton-line skeleton-line-lg" />
            <span className="skeleton skeleton-line skeleton-line-sm" />
          </span>
          <span className="skeleton skeleton-line skeleton-line-xs" />
        </div>
      ))}
    </div>
  );

  const renderGridSkeleton = () => (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading library…</span>
      <div className="library-grid library-skeleton-grid" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <div className="skeleton-card" key={i}>
            <span className="skeleton skeleton-cover" />
            <span className="skeleton skeleton-line skeleton-line-lg" />
            <span className="skeleton skeleton-line skeleton-line-sm" />
          </div>
        ))}
      </div>
    </div>
  );

  const renderError = (message, title = 'Couldn’t load library') => (
    <div className="library-empty">
      <div className="library-empty-title">{title}</div>
      <div>{message}</div>
      <button
        type="button"
        className="btn btn-secondary btn-small"
        onClick={() => setRetryTick((t) => t + 1)}
      >
        Retry
      </button>
    </div>
  );

  const renderEmptyLibrary = () => {
    const activeQuery = query.trim();
    return (
      <div className="library-empty">
        <span className="library-empty-icon" aria-hidden="true"><NoteIcon size={28} /></span>
        {activeQuery ? (
          <>
            <div className="library-empty-title">No tracks match “{activeQuery}”</div>
            <div>Try a different search or clear the filter.</div>
            <button type="button" className="btn btn-secondary btn-small" onClick={clearQuery}>
              Clear filter
            </button>
          </>
        ) : (
          <>
            <div className="library-empty-title">No tracks yet</div>
            <div>Paste a link in Download to get started.</div>
          </>
        )}
      </div>
    );
  };

  const activeQuery = query.trim();
  const paginated = libTotal > libEntries.length;
  const headerCount = view === 'folders'
    ? dirName
    : (libLoading && libEntries.length === 0
        ? '…'
        : (paginated ? `Showing ${libEntries.length} of ${libTotal}` : `${libTotal} track${libTotal === 1 ? '' : 's'}`));

  const renderToolbar = () => (
    <>
      <div className="library-toolbar">
        <span className="library-search-wrap">
          <span className="search-icon" aria-hidden="true"><SearchIcon size={15} /></span>
          <input
            ref={searchInputRef}
            className="form-input library-search"
            type="search"
            placeholder="Search title, artist, album…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search library"
          />
          {query && (
            <button
              type="button"
              className="icon-btn library-search-clear"
              onClick={clearQuery}
              aria-label="Clear search"
              title="Clear search"
            >
              <XIcon size={14} />
            </button>
          )}
        </span>
        <div className="library-toolbar-actions">
          <select
            className="form-input library-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort library"
          >
            <option value="name">Name</option>
            <option value="artist">Artist</option>
            <option value="album">Album</option>
            <option value="year">Year</option>
            <option value="duration">Duration</option>
          </select>
          <button
            type="button"
            className="icon-btn library-order-btn"
            onClick={() => setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
            aria-label={`Sort order ${order === 'asc' ? 'ascending' : 'descending'}, activate to toggle`}
            title={`Order: ${order === 'asc' ? 'ascending' : 'descending'}`}
          >
            {order === 'asc' ? <ArrowUpIcon size={16} /> : <ArrowDownIcon size={16} />}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small library-play-all-btn"
            onClick={playAll}
            disabled={libEntries.length === 0}
            title="Play all loaded tracks"
          >
            <PlayIcon size={14} />
            Play all
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small library-shuffle-btn"
            onClick={shufflePlay}
            disabled={libEntries.length === 0}
            title="Shuffle loaded tracks"
          >
            <ShuffleIcon size={14} />
            Shuffle
          </button>
        </div>
      </div>
      {activeQuery && (
        <div className="library-filter-row">
          <span className="library-filter-chip">
            <span className="library-filter-chip-label">Filter: <strong>{activeQuery}</strong></span>
            <button
              type="button"
              className="library-filter-chip-clear"
              onClick={clearQuery}
              aria-label="Clear filter"
              title="Clear filter"
            >
              <XIcon size={12} />
            </button>
          </span>
        </div>
      )}
    </>
  );

  const renderList = () => (
    <div className="library-table" role="table" aria-label="Library tracks">
      <div className="library-table-head" role="row">
        <span role="columnheader">Title</span>
        <span role="columnheader">Artist</span>
        <span role="columnheader">Album</span>
        <span role="columnheader" className="library-col-duration">Duration</span>
        <span role="columnheader" className="library-col-actions"><span className="sr-only">Actions</span></span>
      </div>
      <ul className="library-list library-rows-flat" role="rowgroup">
        {libEntries.map((entry) => {
          const current = isCurrent(entry.path);
          const title = entry.title || entry.name || 'Untitled';
          return (
            <li key={entry.path} className={`library-row${current ? ' is-playing' : ''}`} role="row">
              <div className="library-row-main" role="cell">
                <button
                  type="button"
                  className="library-row-play"
                  onClick={() => playTrack(entry)}
                  aria-label={current ? `Playing ${title}` : `Play ${title}`}
                  title={current ? 'Now playing' : `Play ${title}`}
                >
                  {current ? renderEq() : <PlayIcon size={14} />}
                </button>
                <span className="library-row-thumb" aria-hidden="true">
                  {entry.hasCover ? (
                    <img
                      src={api.coverUrlWithKey(entry.path)}
                      alt=""
                      loading="lazy"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : (
                    <NoteIcon size={16} />
                  )}
                </span>
                <span className="library-row-title" title={title}>{title}</span>
              </div>
              <div className="library-row-artist" role="cell">
                {entry.artist ? (
                  <button
                    type="button"
                    className="library-filter-link"
                    onClick={() => applyFilter(entry.artist)}
                    title={`Filter by artist ${entry.artist}`}
                  >
                    {entry.artist}
                  </button>
                ) : (
                  <span className="library-cell-empty" aria-hidden="true">—</span>
                )}
              </div>
              <div className="library-row-album" role="cell">
                {entry.album ? (
                  <button
                    type="button"
                    className="library-filter-link"
                    onClick={() => applyFilter(entry.album)}
                    title={`Filter by album ${entry.album}`}
                  >
                    {entry.album}
                  </button>
                ) : (
                  <span className="library-cell-empty" aria-hidden="true">—</span>
                )}
              </div>
              <div className="library-row-duration" role="cell">
                {fmtDur(entry.duration) || '—'}
              </div>
              <div className="library-actions" role="cell">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onEdit?.(entry.path)}
                  title={`Edit ${title}`}
                  aria-label={`Edit ${title}`}
                >
                  <PencilIcon size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onDownload?.(entry.path)}
                  title={`Save ${title}`}
                  aria-label={`Save ${title}`}
                >
                  <DownloadIcon size={15} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const renderGrid = () => (
    <ul className="library-grid">
      {libEntries.map((entry) => {
        const current = isCurrent(entry.path);
        const title = entry.title || entry.name || 'Untitled';
        return (
          <li key={entry.path} className={`library-card${current ? ' is-playing' : ''}`}>
            <button
              type="button"
              className="library-card-cover"
              onClick={() => playTrack(entry)}
              title={current ? 'Now playing' : `Play ${title}`}
              aria-label={current ? `Playing ${title}` : `Play ${title}`}
            >
              {entry.hasCover ? (
                <img
                  src={api.coverUrlWithKey(entry.path)}
                  alt=""
                  loading="lazy"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              ) : (
                <span className="library-card-placeholder" aria-hidden="true"><NoteIcon size={28} /></span>
              )}
              <span className="library-card-play" aria-hidden="true">
                {current ? renderEq() : <PlayIcon size={16} />}
              </span>
            </button>
            <div className="library-card-info">
              <div className="library-card-title" title={title}>{title}</div>
              <div className="library-card-sub">
                {entry.artist ? (
                  <button
                    type="button"
                    className="library-filter-link library-card-filter"
                    onClick={() => applyFilter(entry.artist)}
                    title={`Filter by artist ${entry.artist}`}
                  >
                    {entry.artist}
                  </button>
                ) : null}
                {entry.artist && entry.album ? <span className="library-meta-sep" aria-hidden="true">·</span> : null}
                {entry.album ? (
                  <button
                    type="button"
                    className="library-filter-link library-card-filter"
                    onClick={() => applyFilter(entry.album)}
                    title={`Filter by album ${entry.album}`}
                  >
                    {entry.album}
                  </button>
                ) : null}
                {!entry.artist && !entry.album ? (
                  <span className="library-card-filename" title={entry.name}>{entry.name}</span>
                ) : null}
              </div>
            </div>
            <div className="library-actions library-card-actions">
              <button
                type="button"
                className="icon-btn"
                onClick={() => onEdit?.(entry.path)}
                title={`Edit ${title}`}
                aria-label={`Edit ${title}`}
              >
                <PencilIcon size={15} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onDownload?.(entry.path)}
                title={`Save ${title}`}
                aria-label={`Save ${title}`}
              >
                <DownloadIcon size={15} />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );

  const renderPagination = () => {
    if (!paginated) return null;
    return (
      <>
        <div className="library-count">Showing {libEntries.length} of {libTotal} tracks</div>
        {moreError && <div className="library-more-error" role="alert">{moreError}</div>}
        <div className="library-more">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading more…' : 'Load more'}
          </button>
        </div>
      </>
    );
  };

  const renderFolderView = () => (
    <>
      {parent && (
        <button
          type="button"
          className="file-browser-item dir library-parent-btn"
          onClick={() => loadFolder(parent)}
        >
          <span className="fb-icon" aria-hidden="true"><FolderOpenIcon size={16} /></span>
          <span className="fb-name">Up a folder</span>
        </button>
      )}
      {folderLoading ? (
        renderListSkeleton()
      ) : folderError ? (
        renderError(folderError, 'Couldn’t load folder')
      ) : dirs.length === 0 && audio.length === 0 ? (
        <div className="library-empty">
          <span className="library-empty-icon" aria-hidden="true"><FolderIcon size={28} /></span>
          <div className="library-empty-title">This folder is empty</div>
          <div>No audio files here yet.</div>
        </div>
      ) : (
        <ul className="library-list library-rows-flat folder-list">
          {dirs.map((entry) => (
            <li key={entry.path}>
              <button
                type="button"
                className="file-browser-item dir"
                onClick={() => loadFolder(entry.path)}
              >
                <span className="fb-icon" aria-hidden="true"><FolderIcon size={16} /></span>
                <span className="fb-name">{entry.name}</span>
              </button>
            </li>
          ))}
          {audio.map((entry) => {
            const current = isCurrent(entry.path);
            const title = stripExt(entry.name) || entry.name || 'Untitled';
            return (
              <li key={entry.path} className={`library-row library-row-simple${current ? ' is-playing' : ''}`}>
                <div className="library-row-main">
                  <button
                    type="button"
                    className="library-row-play"
                    onClick={() => playFolderTrack(entry)}
                    aria-label={current ? `Playing ${title}` : `Play ${title}`}
                    title={current ? 'Now playing' : `Play ${entry.name}`}
                  >
                    {current ? renderEq() : <PlayIcon size={14} />}
                  </button>
                  <span className="library-row-thumb" aria-hidden="true">
                    <NoteIcon size={16} />
                  </span>
                  <span className="library-row-title" title={entry.name}>{entry.name}</span>
                </div>
                <div className="library-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onEdit?.(entry.path)}
                    title={`Edit metadata for ${entry.name}`}
                    aria-label={`Edit ${entry.name}`}
                  >
                    <PencilIcon size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onDownload?.(entry.path)}
                    title={`Save ${entry.name}`}
                    aria-label={`Save ${entry.name}`}
                  >
                    <DownloadIcon size={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {dir && <div className="library-folder-path" title={dir}>{dir}</div>}
    </>
  );

  return (
    <section className="library" aria-label="Library">
      <div className="section-header library-header">
        <div className="library-heading">
          <h1 className="view-title">Library <span className="count">{headerCount}</span></h1>
          <p className="view-sub">Browse and play your tagged collection.</p>
        </div>
        <span className="segmented library-view-toggle" role="group" aria-label="Library view">
          <button
            type="button"
            className={view === 'list' ? 'active' : ''}
            onClick={() => setViewMode('list')}
            aria-pressed={view === 'list'}
            title="List view"
          >
            <ListIcon size={15} />List
          </button>
          <button
            type="button"
            className={view === 'grid' ? 'active' : ''}
            onClick={() => setViewMode('grid')}
            aria-pressed={view === 'grid'}
            title="Grid view"
          >
            <GridIcon size={15} />Grid
          </button>
          <button
            type="button"
            className={view === 'folders' ? 'active' : ''}
            onClick={() => setViewMode('folders')}
            aria-pressed={view === 'folders'}
            title="Folders view"
          >
            <FolderIcon size={15} />Folders
          </button>
        </span>
      </div>

      {view === 'folders' ? (
        renderFolderView()
      ) : (
        <>
          {renderToolbar()}
          {libLoading ? (
            view === 'grid' ? renderGridSkeleton() : renderListSkeleton()
          ) : libError ? (
            renderError(libError)
          ) : libEntries.length === 0 ? (
            renderEmptyLibrary()
          ) : view === 'grid' ? (
            <>
              {renderGrid()}
              {renderPagination()}
            </>
          ) : (
            <>
              {renderList()}
              {renderPagination()}
            </>
          )}
        </>
      )}
    </section>
  );
}
