import React, { useState, useEffect, useRef } from 'react';
import { XIcon } from '@stowed/shared-ui';
import api from '../api';

function fmtDuration(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n) || n < 0) return '';
  const m = Math.floor(n / 60);
  const s = Math.floor(n % 60);
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

const entryKey = (e, i) => e?.url || e?.id || String(i);

export default function InspectPanel({
  result,
  loading = false,
  onClose,
  onDownload,
  showToast,
  sourceUrl = '',
}) {
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const reqIdRef = useRef(0);

  useEffect(() => {
    if (!result) {
      setSelected(new Set());
      return;
    }
    if (result.type === 'playlist' && Array.isArray(result.entries)) {
      setSelected(new Set(result.entries.map((e, i) => entryKey(e, i)).filter(Boolean)));
    } else {
      setSelected(new Set());
    }
  }, [result]);

  useEffect(() => () => { reqIdRef.current += 1; }, []);

  if (!loading && !result) return null;

  const toggle = (key) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const downloadSingle = async () => {
    const target = (result && result.url) || sourceUrl;
    if (!target || busy) return;
    const reqId = reqIdRef.current;
    setBusy(true);
    try {
      await onDownload?.([target]);
      if (reqIdRef.current === reqId) onClose?.();
    } catch (_) {
      /* parent surfaces the error toast */
    } finally {
      if (reqIdRef.current === reqId) setBusy(false);
    }
  };

  const downloadSelected = async () => {
    const urls = [...selected];
    if (!urls.length) {
      showToast?.('Select at least one video', 'warning');
      return;
    }
    if (busy) return;
    const reqId = reqIdRef.current;
    setBusy(true);
    try {
      await onDownload?.(urls);
      if (reqIdRef.current === reqId) onClose?.();
    } catch (_) {
      /* parent surfaces the error toast */
    } finally {
      if (reqIdRef.current === reqId) setBusy(false);
    }
  };

  const playlistCount = result?.count || result?.entries?.length || 0;

  return (
    <section className="inspect-panel" aria-label="Preview">
      <div className="inspect-header">
        <h2 className="section-title-main">Preview</h2>
        <button
          type="button"
          className="icon-btn inspect-close-btn"
          onClick={() => onClose?.()}
          aria-label="Close preview"
          title="Close preview"
        >
          <XIcon size={15} />
        </button>
      </div>

      {loading && (
        <div className="inspect-loading" role="status">
          <span className="player-spinner" aria-hidden="true" />
          <span>Checking link…</span>
        </div>
      )}

      {!loading && result?.type === 'video' && (
        <div className="inspect-single">
          {result.thumbnail && (
            <img
              className="inspect-thumb"
              src={api.thumbUrl(result.thumbnail)}
              alt=""
              loading="lazy"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          )}
          <div className="inspect-info">
            <div className="inspect-title">{result.title}</div>
            <div className="inspect-sub">{[result.uploader, fmtDuration(result.duration)].filter(Boolean).join(' · ')}</div>
            <div className="inspect-actions">
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={downloadSingle}
                disabled={busy}
              >
                {busy ? 'Adding…' : 'Download'}
              </button>
            </div>
          </div>
        </div>
      )}

      {!loading && result?.type === 'playlist' && (
        <div className="inspect-playlist">
          <div className="inspect-playlist-header">
            <span className="inspect-playlist-heading">
              <span className="inspect-playlist-title">{result.title}</span>{' '}
              <span className="inspect-playlist-count">
                {result.count && result.count > (result.entries || []).length
                  ? `first ${(result.entries || []).length} of ${result.count}`
                  : `${playlistCount} video${playlistCount === 1 ? '' : 's'}`}
              </span>
            </span>
            <span className="inspect-actions inspect-playlist-actions">
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => setSelected(new Set((result.entries || []).map((e, i) => entryKey(e, i))))}
              >
                Select all
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => setSelected(new Set())}
              >
                Clear
              </button>
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={downloadSelected}
                disabled={selected.size === 0 || busy}
              >
                {busy ? 'Adding…' : selected.size > 0 ? `Download ${selected.size}` : 'Download'}
              </button>
            </span>
          </div>
          <ul className="inspect-list">
            {(result.entries || []).map((e, i) => {
              const key = entryKey(e, i);
              const checked = selected.has(key);
              return (
                <li key={key} className="inspect-item">
                  <label className="inspect-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(key)}
                      aria-label={`Select ${e.title || key}`}
                    />
                    {e.thumbnail && (
                      <img
                        className="inspect-thumb-small"
                        src={api.thumbUrl(e.thumbnail)}
                        alt=""
                        loading="lazy"
                        onError={(ev) => { ev.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <span className="inspect-item-info">
                      <span className="inspect-item-title">{e.title}</span>
                      <span className="inspect-item-sub">{[e.uploader, fmtDuration(e.duration)].filter(Boolean).join(' · ')}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
