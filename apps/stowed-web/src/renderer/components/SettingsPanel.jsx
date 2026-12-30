import React, { useState, useEffect, useRef } from 'react';
import api from '../api';

export default function SettingsPanel({ showToast, onSettingsChange }) {
  const [system, setSystem] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cookiesText, setCookiesText] = useState('');
  const [cookiesStatus, setCookiesStatus] = useState(null);
  const [cookiesBusy, setCookiesBusy] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => (api.getApiKey ? api.getApiKey() : ''));
  const [hasStoredKey, setHasStoredKey] = useState(() => Boolean(api.getApiKey && api.getApiKey()));
  const cookiesFileRef = useRef(null);
  const onSettingsChangeRef = useRef(onSettingsChange);

  useEffect(() => {
    onSettingsChangeRef.current = onSettingsChange;
  }, [onSettingsChange]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      api.getSystem().catch(() => null),
      api.getSettings().catch(() => null),
      api.getCookiesStatus().catch(() => null),
    ])
      .then(([sys, s, c]) => {
        if (cancelled) return;
        setSystem(sys);
        setSettings(s);
        setCookiesStatus(c);
        if (s) onSettingsChangeRef.current?.(s);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const save = async (patch) => {
    setSaving(true);
    try {
      const next = await api.saveSettings(patch);
      setSettings(next);
      setSystem((prev) => prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev);
      onSettingsChangeRef.current?.(next);
      showToast?.('Settings saved', 'success');
    } catch (err) {
      showToast?.(`Failed to save settings: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveApiKey = () => {
    const key = (apiKeyInput || '').trim();
    api.setApiKey(key);
    setApiKeyInput(key);
    setHasStoredKey(Boolean(key));
    showToast?.(key ? 'API key saved' : 'API key cleared', 'success');
  };

  const clearApiKey = () => {
    api.setApiKey('');
    setApiKeyInput('');
    setHasStoredKey(false);
    showToast?.('API key cleared', 'success');
  };

  const saveCookies = async () => {
    if (!cookiesText.trim()) {
      showToast?.('Paste cookies.txt contents first', 'warning');
      return;
    }
    setCookiesBusy(true);
    try {
      await api.saveCookies(cookiesText);
      setCookiesText('');
      const st = await api.getCookiesStatus().catch(() => null);
      setCookiesStatus(st);
      showToast?.('Cookies saved', 'success');
    } catch (err) {
      showToast?.(`Failed to save cookies: ${err.message}`, 'error');
    } finally {
      setCookiesBusy(false);
    }
  };

  const saveCookiesFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setCookiesBusy(true);
    try {
      await api.saveCookiesFile(file);
      const st = await api.getCookiesStatus().catch(() => null);
      setCookiesStatus(st);
      showToast?.('Cookies saved', 'success');
    } catch (err) {
      showToast?.(`Failed to save cookies: ${err.message}`, 'error');
    } finally {
      setCookiesBusy(false);
    }
  };

  const removeCookies = async () => {
    setCookiesBusy(true);
    try {
      await api.removeCookies();
      setCookiesStatus({ configured: false, updatedAt: null });
      showToast?.('Cookies removed', 'success');
    } catch (err) {
      showToast?.(`Failed to remove cookies: ${err.message}`, 'error');
    } finally {
      setCookiesBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="settings-workspace">
        <div className="settings-loading" role="status">Loading settings…</div>
      </div>
    );
  }
  if (!settings && !system) {
    return (
      <div className="settings-workspace">
        <div className="settings-loading">Failed to load settings.</div>
      </div>
    );
  }

  const ytdlp = system?.ytdlp || {};
  const challenge = ytdlp.ejsAvailable == null ? 'Unknown' : ytdlp.ejsAvailable ? 'Automatic' : 'Missing';
  const challengeTone = ytdlp.ejsAvailable === true ? 'ok' : ytdlp.ejsAvailable === false ? 'warn' : 'neutral';
  const cookiesConfigured = Boolean(cookiesStatus?.configured);

  return (
    <div className="settings-workspace">
      <section className="settings-card" aria-labelledby="settings-access-title">
        <div className="settings-card-head">
          <h2 className="settings-card-title" id="settings-access-title">Access</h2>
          <p className="settings-card-sub">Shared secret for the web API and live updates.</p>
        </div>
        <div className="settings-card-body">
          <label className="form-label" htmlFor="api-key-input">API key</label>
          <div className="api-key-row">
            <input
              id="api-key-input"
              className="form-input api-key-input"
              type="password"
              placeholder="Optional"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') saveApiKey(); }}
              autoComplete="off"
            />
            <button type="button" className="btn btn-secondary btn-small" onClick={saveApiKey}>
              Save
            </button>
            {(hasStoredKey || apiKeyInput) && (
              <button type="button" className="btn btn-ghost btn-small" onClick={clearApiKey}>
                Clear
              </button>
            )}
          </div>
          <p className="form-hint">Only needed if STOW_API_KEY is set server-side.</p>
        </div>
      </section>

      <section className="settings-card" aria-labelledby="settings-engine-title">
        <div className="settings-card-head">
          <h2 className="settings-card-title" id="settings-engine-title">Engine</h2>
          <p className="settings-card-sub">Downloader and runtime available to the server.</p>
        </div>
        <div className="settings-card-body">
          <div className="settings-row">
            <span className="settings-label">yt-dlp version</span>
            <span className="settings-value">
              {ytdlp.version || 'unknown'}
              {ytdlp.error ? ` (${ytdlp.error})` : ''}
            </span>
          </div>
          <div className="settings-row">
            <span className="settings-label">JS runtime</span>
            <span className="settings-value">
              {ytdlp.jsRuntime || 'unknown'}
              {ytdlp.denoAvailable ? ' (Deno bundled)' : ''}
            </span>
          </div>
          <div className="settings-row">
            <span className="settings-label">Challenge support</span>
            <span className="settings-value">
              <span className={`settings-badge tone-${challengeTone}`}>{challenge}</span>
            </span>
          </div>
        </div>
      </section>

      <section className="settings-card" aria-labelledby="settings-downloads-title">
        <div className="settings-card-head">
          <h2 className="settings-card-title" id="settings-downloads-title">Downloads</h2>
          <p className="settings-card-sub">Defaults applied to new downloads.</p>
        </div>
        <div className="settings-card-body">
          <label className="settings-check">
            <input
              type="checkbox"
              checked={settings?.opusPreferred !== false}
              disabled={saving}
              onChange={(e) => save({ opusPreferred: e.target.checked })}
            />
            <span>
              <span className="settings-check-label">Prefer Opus source</span>
              <span className="settings-check-hint">No re-encode when the source is already Opus.</span>
            </span>
          </label>
          <label className="settings-check">
            <input
              type="checkbox"
              checked={Boolean(settings?.embedChapters)}
              disabled={saving}
              onChange={(e) => save({ embedChapters: e.target.checked })}
            />
            <span>
              <span className="settings-check-label">Embed chapters</span>
              <span className="settings-check-hint">Add chapter markers when the source provides them.</span>
            </span>
          </label>
          <div className="settings-row settings-row-select">
            <label className="settings-label" htmlFor="settings-sponsorblock">SponsorBlock</label>
            <select
              id="settings-sponsorblock"
              className="form-input"
              value={settings?.sponsorblock || ''}
              disabled={saving}
              onChange={(e) => save({ sponsorblock: e.target.value || null })}
            >
              <option value="">Off</option>
              <option value="mark:all">Mark all (chapters only)</option>
              <option value="mark:music_offtopic">Mark off-topic music</option>
              <option value="remove:music_offtopic">Remove off-topic music (cuts audio)</option>
              <option value="remove:sponsor">Remove sponsors (cuts audio)</option>
            </select>
          </div>
          <p className="form-hint">Remove cuts audio and cannot be undone. Mark only adds chapters.</p>
        </div>
      </section>

      <section className="settings-card" aria-labelledby="settings-cookies-title">
        <div className="settings-card-head">
          <h2 className="settings-card-title" id="settings-cookies-title">Cookies</h2>
          <p className="settings-card-sub">Needed for age-restricted or members-only videos. Export Netscape cookies.txt from your browser.</p>
        </div>
        <div className="settings-card-body">
          <div className="settings-row">
            <span className="settings-label">Status</span>
            <span className="settings-value">
              <span className={cookiesConfigured ? 'status-dot-ok' : 'status-dot-missing'} aria-hidden="true" />
              {cookiesConfigured
                ? `Configured${cookiesStatus.updatedAt ? ` · ${cookiesStatus.updatedAt.slice(0, 10)}` : ''}`
                : 'Not configured'}
            </span>
          </div>
          <textarea
            className="form-input cookies-textarea"
            placeholder="# Netscape HTTP Cookie File…"
            value={cookiesText}
            onChange={(e) => setCookiesText(e.target.value)}
            rows={4}
            aria-label="Cookies file contents"
          />
          <div className="settings-actions">
            <button type="button" className="btn btn-secondary btn-small" onClick={saveCookies} disabled={cookiesBusy}>
              Save
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => cookiesFileRef.current?.click()}
              disabled={cookiesBusy}
            >
              Upload file
            </button>
            <input
              ref={cookiesFileRef}
              type="file"
              accept=".txt"
              className="hidden-input"
              onChange={saveCookiesFile}
              aria-label="Upload cookies file"
            />
            {cookiesConfigured && (
              <button type="button" className="btn btn-ghost btn-small" onClick={removeCookies} disabled={cookiesBusy}>
                Remove
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
