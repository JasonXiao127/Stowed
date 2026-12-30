import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardIcon, DownloadIcon, EyeIcon } from './Icons.jsx';

export default function UrlInput({
  onStartDownloads,
  onInspect,
  inspecting = false,
  inputRef,
  statusPills = [],
  onPasteError,
  onOpenSettings,
}) {
  const [urls, setUrls] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [pasteFallback, setPasteFallback] = useState(false);
  const textareaRef = useRef(null);

  const lines = useMemo(
    () => urls.split('\n').map((u) => u.trim()).filter((u) => u.length > 0),
    [urls]
  );
  const count = lines.length;
  const rawLineCount = urls.split('\n').length;

  const setTextareaRef = useCallback((el) => {
    textareaRef.current = el;
    if (typeof inputRef === 'function') inputRef(el);
    else if (inputRef && typeof inputRef === 'object') inputRef.current = el;
  }, [inputRef]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 84), 240);
    el.style.height = `${nextHeight}px`;
  }, [urls]);

  const appendText = useCallback((text) => {
    const next = String(text || '').trim();
    if (!next) return false;
    setUrls((prev) => {
      const trimmedPrev = prev.trimEnd();
      return trimmedPrev ? `${trimmedPrev}\n${next}` : next;
    });
    return true;
  }, []);

  const handleSubmit = async () => {
    if (count === 0 || isLoading) return;
    setIsLoading(true);
    try {
      await onStartDownloads(lines);
      setUrls('');
    } catch (err) {
      console.error('Failed to start downloads:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInspect = () => {
    if (typeof onInspect !== 'function' || count !== 1 || inspecting) return;
    onInspect(lines[0]);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handlePasteClick = async () => {
    setPasteFallback(false);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        throw new Error('Clipboard is unavailable');
      }
      const text = await navigator.clipboard.readText();
      if (!appendText(text)) {
        setPasteFallback(true);
        onPasteError?.('Clipboard is empty — paste a link with Ctrl/⌘ + V');
      }
    } catch (_) {
      setPasteFallback(true);
      onPasteError?.('Clipboard access is blocked — paste a link with Ctrl/⌘ + V');
      textareaRef.current?.focus?.();
    }
  };

  const handleDragOver = (e) => {
    if (!e.dataTransfer) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    if (e.currentTarget && e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const text = e.dataTransfer?.getData('text/plain') || e.dataTransfer?.getData('text/uri-list') || '';
    if (!appendText(text)) {
      onPasteError?.('Drop a link as text or paste with Ctrl/⌘ + V');
    }
  };

  const pills = Array.isArray(statusPills) ? statusPills.filter(Boolean) : [];
  const showPreview = typeof onInspect === 'function' && count === 1;
  const showCountBadge = count > 1;

  return (
    <div className="url-section">
      <div
        className={`url-input-container composer composer-box${isDragging ? ' composer-drop-active' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="composer-input-wrap">
          <textarea
            ref={setTextareaRef}
            className="url-textarea"
            aria-label="Links, one per line"
            placeholder="Paste links, one per line — or drop them here"
            value={urls}
            onChange={(e) => { setUrls(e.target.value); setPasteFallback(false); }}
            onKeyDown={handleKeyDown}
            rows={Math.min(Math.max(rawLineCount, 1), 6)}
            disabled={isLoading}
          />
          {showCountBadge && (
            <span className="composer-count-badge" aria-label={`${count} links queued`}>
              {count} links
            </span>
          )}
        </div>
        <div className="composer-footer">
          <div className="composer-actions-left">
            <button
              type="button"
              className="btn btn-ghost btn-small composer-paste-btn"
              onClick={handlePasteClick}
              disabled={isLoading}
              title="Paste from clipboard"
            >
              <ClipboardIcon size={14} />
              <span>Paste</span>
            </button>
            {pills.length > 0 && (
              <span className="composer-pills" aria-label="Active download settings">
                {pills.map((pill, i) => (
                  onOpenSettings ? (
                    <button
                      key={i}
                      type="button"
                      className="status-pill status-pill-btn"
                      onClick={onOpenSettings}
                      title="Open settings"
                    >
                      {pill}
                    </button>
                  ) : (
                    <span key={i} className="status-pill">{pill}</span>
                  )
                ))}
              </span>
            )}
            <span className="composer-hint composer-kbd-hint">
              <kbd>Ctrl/⌘</kbd> + <kbd>Enter</kbd>
            </span>
          </div>
          <div className="composer-actions-right">
            {showPreview && (
              <button
                type="button"
                className="btn btn-secondary composer-preview-btn"
                onClick={handleInspect}
                disabled={isLoading || inspecting}
              >
                <EyeIcon size={15} />
                {inspecting ? 'Checking…' : 'Preview'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary composer-btn"
              onClick={handleSubmit}
              disabled={isLoading || count === 0}
            >
              <DownloadIcon size={15} />
              {isLoading ? 'Adding…' : count > 1 ? `Download ${count}` : 'Download'}
            </button>
          </div>
        </div>
      </div>
      <p className="composer-hint">
        {pasteFallback
          ? 'Clipboard access is blocked — paste with Ctrl/⌘ + V or drag a link onto the box.'
          : 'Ctrl/⌘ + Enter to start · saved as tagged Opus'}
      </p>
    </div>
  );
}
