import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  PlayIcon,
  PauseIcon,
  XIcon,
  PencilIcon,
  ShuffleIcon,
  RepeatIcon,
  PrevIcon,
  NextIcon,
  VolumeIcon,
  VolumeMuteIcon,
  NoteIcon,
} from '@stowed/shared-ui';
import api from '../api';

function formatTime(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n) || n < 0) return '0:00';
  const total = Math.floor(n);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function readStoredVolume() {
  try {
    const raw = localStorage.getItem('stow-volume');
    if (raw == null) return 0.8;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) return Math.min(1, Math.max(0, parsed));
  } catch (_) {
    /* storage unavailable */
  }
  return 0.8;
}

function storeVolume(value) {
  try {
    localStorage.setItem('stow-volume', String(value));
  } catch (_) {
    /* storage unavailable */
  }
}

function randomOtherIndex(len, exclude) {
  if (len <= 1) return exclude;
  let idx = Math.floor(Math.random() * (len - 1));
  if (idx >= exclude) idx += 1;
  return idx;
}

function isFormField(el) {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest && el.closest('[contenteditable="true"]'));
}

export default function PlayerBar({
  filePath,
  playlist = [],
  onSelectTrack,
  onEdit,
  onClose,
}) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState('off');
  const [shuffle, setShuffle] = useState(false);
  const [volume, setVolume] = useState(readStoredVolume);
  const [muted, setMuted] = useState(false);
  const [meta, setMeta] = useState({ title: '', artist: '', album: '', coverUrl: null });

  const tracks = useMemo(() => {
    const list = Array.isArray(playlist)
      ? playlist.filter((t) => t && t.path)
      : [];
    if (filePath && list.some((t) => t.path === filePath)) return list;
    return filePath ? [{ path: filePath }] : list;
  }, [playlist, filePath]);

  const currentIndex = tracks.findIndex((t) => t.path === filePath);
  const currentTrack = currentIndex >= 0 ? tracks[currentIndex] : null;
  const trackTitleHint = currentTrack?.title || '';
  const trackArtistHint = currentTrack?.artist || '';
  const trackAlbumHint = currentTrack?.album || '';

  // Load display metadata for the active file (playlist hint first, then tags).
  useEffect(() => {
    if (!filePath) return undefined;
    let cancelled = false;
    setMeta({
      title: trackTitleHint,
      artist: trackArtistHint,
      album: trackAlbumHint,
      coverUrl: `${api.coverUrlWithKey(filePath)}&t=${Date.now()}`,
    });
    setCurrentTime(0);
    setDuration(0);
    setPlaying(false);
    api.readMetadata(filePath)
      .then((r) => {
        if (cancelled) return;
        const t = (r && r.tags) || {};
        setMeta((prev) => ({
          ...prev,
          title: t.title || prev.title || '',
          artist: t.artist || prev.artist || '',
          album: t.album || prev.album || '',
        }));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [filePath, trackTitleHint, trackArtistHint, trackAlbumHint]);

  // Wire the HTML5 audio source whenever the active file changes.
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!filePath) {
      el.pause();
      el.removeAttribute('src');
      el.load();
      setPlaying(false);
      return;
    }
    el.src = api.fileUrlWithKey(filePath);
    el.load();
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => { if (audioRef.current === el) setPlaying(false); });
    }
  }, [filePath]);

  // Apply persisted volume / mute to the audio element.
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = volume;
    el.muted = muted;
  }, [volume, muted, filePath]);

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || !filePath) return;
    if (el.paused || el.ended) {
      if (el.ended) {
        try { el.currentTime = 0; } catch (_) {}
        setCurrentTime(0);
      }
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [filePath]);

  const seekBy = useCallback((delta) => {
    const el = audioRef.current;
    if (!el) return;
    const dur = Number.isFinite(el.duration) ? el.duration : 0;
    if (!(dur > 0)) return;
    const next = Math.max(0, Math.min(dur, (el.currentTime || 0) + delta));
    try { el.currentTime = next; } catch (_) {}
    setCurrentTime(next);
  }, []);

  // Global Space / ArrowLeft / ArrowRight shortcuts while the player is open.
  useEffect(() => {
    if (!filePath) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (typeof document !== 'undefined' && document.querySelector('.modal-overlay')) return;
      const target = e.target;
      if (isFormField(target)) return;
      if (e.key === ' ' || e.code === 'Space') {
        if (target && target.closest && target.closest('button, a, summary, [role="button"], [role="tab"]')) return;
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(5);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filePath, togglePlay, seekBy]);

  const goToIndex = useCallback((idx) => {
    const item = tracks[idx];
    if (!item || !item.path) return;
    if (item.path === filePath) {
      const el = audioRef.current;
      if (!el) return;
      try { el.currentTime = 0; } catch (_) {}
      setCurrentTime(0);
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return;
    }
    onSelectTrack?.(item.path);
  }, [tracks, filePath, onSelectTrack]);

  const goNext = () => {
    const len = tracks.length;
    if (len === 0) return;
    if (shuffle && len > 1) {
      goToIndex(randomOtherIndex(len, currentIndex));
      return;
    }
    if (currentIndex >= 0 && currentIndex < len - 1) {
      goToIndex(currentIndex + 1);
      return;
    }
    if (repeatMode === 'all') {
      goToIndex(0);
      return;
    }
    if (len === 1) goToIndex(0);
  };

  const goPrev = () => {
    const el = audioRef.current;
    if (el && el.currentTime > 3) {
      try { el.currentTime = 0; } catch (_) {}
      setCurrentTime(0);
      return;
    }
    const len = tracks.length;
    if (len === 0) return;
    if (shuffle && len > 1) {
      goToIndex(randomOtherIndex(len, currentIndex));
      return;
    }
    if (currentIndex > 0) {
      goToIndex(currentIndex - 1);
      return;
    }
    if (repeatMode === 'all' && len > 1) {
      goToIndex(len - 1);
      return;
    }
    goToIndex(0);
  };

  const handleEnded = () => {
    setPlaying(false);
    const el = audioRef.current;
    if (repeatMode === 'one') {
      if (el) {
        try { el.currentTime = 0; } catch (_) {}
        setCurrentTime(0);
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      return;
    }
    const len = tracks.length;
    if (len <= 1) {
      if (repeatMode === 'all' && el) {
        try { el.currentTime = 0; } catch (_) {}
        setCurrentTime(0);
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      return;
    }
    if (shuffle) {
      goToIndex(randomOtherIndex(len, currentIndex));
      return;
    }
    if (currentIndex >= 0 && currentIndex < len - 1) {
      goToIndex(currentIndex + 1);
    } else if (repeatMode === 'all') {
      goToIndex(0);
    }
  };

  const handleSeekChange = (e) => {
    const next = Number(e.target.value);
    if (!Number.isFinite(next)) return;
    const el = audioRef.current;
    if (el) {
      try { el.currentTime = next; } catch (_) {}
    }
    setCurrentTime(next);
  };

  const handleVolumeChange = (e) => {
    const next = Math.min(1, Math.max(0, Number(e.target.value)));
    if (!Number.isFinite(next)) return;
    setVolume(next);
    setMuted(false);
    storeVolume(next);
    const el = audioRef.current;
    if (el) {
      el.volume = next;
      el.muted = false;
    }
  };

  const toggleMute = () => {
    if (muted || volume === 0) {
      setMuted(false);
      if (volume === 0) {
        setVolume(0.6);
        storeVolume(0.6);
      }
    } else {
      setMuted(true);
    }
  };

  const cycleRepeat = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  if (!filePath) return null;

  const fileName = (filePath || '').split('/').filter(Boolean).pop() || 'Unknown track';
  const displayTitle = meta.title || fileName;
  const displaySub = meta.artist || (meta.title && fileName !== meta.title ? fileName : '') || 'Unknown artist';
  const progressPct = duration > 0
    ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
    : 0;
  const volumePct = Math.round(volume * 100);
  const repeatLabel = repeatMode === 'off' ? 'Repeat off' : repeatMode === 'all' ? 'Repeat all' : 'Repeat one';

  return (
    <div className="player-bar" role="region" aria-label="Now playing">
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onLoadedMetadata={(e) => setDuration(Number(e.currentTarget.duration) || 0)}
        onDurationChange={(e) => setDuration(Number(e.currentTarget.duration) || 0)}
        onEnded={handleEnded}
      />

      <div className="player-track">
        {meta.coverUrl ? (
          <img
            className="player-cover"
            src={meta.coverUrl}
            alt=""
            onError={() => setMeta((prev) => ({ ...prev, coverUrl: null }))}
          />
        ) : (
          <span className="player-cover player-cover-fallback" aria-hidden="true">
            <NoteIcon size={18} />
          </span>
        )}
        <div className="player-info">
          <div className="player-title" title={displayTitle}>{displayTitle}</div>
          <div className="player-sub" title={filePath}>{displaySub}</div>
        </div>
        <button
          type="button"
          className="icon-btn player-edit-btn"
          onClick={() => onEdit?.(filePath)}
          aria-label="Edit metadata"
          title="Edit metadata"
        >
          <PencilIcon size={15} />
        </button>
      </div>

      <div className="player-center">
        <div className="player-controls">
          <button
            type="button"
            className={`icon-btn player-btn${shuffle ? ' is-active' : ''}`}
            onClick={() => setShuffle((v) => !v)}
            aria-label={shuffle ? 'Shuffle on' : 'Shuffle off'}
            aria-pressed={shuffle}
            title={shuffle ? 'Shuffle on' : 'Shuffle off'}
          >
            <ShuffleIcon size={16} />
          </button>
          <button
            type="button"
            className="icon-btn player-btn"
            onClick={goPrev}
            aria-label="Previous track"
            title="Previous track"
          >
            <PrevIcon size={16} />
          </button>
          <button
            type="button"
            className="player-play-btn"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            title={playing ? 'Pause' : 'Play'}
          >
            {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
          </button>
          <button
            type="button"
            className="icon-btn player-btn"
            onClick={goNext}
            aria-label="Next track"
            title="Next track"
          >
            <NextIcon size={16} />
          </button>
          <button
            type="button"
            className={`icon-btn player-btn repeat-btn${repeatMode !== 'off' ? ' is-active' : ''}`}
            onClick={cycleRepeat}
            aria-label={repeatLabel}
            aria-pressed={repeatMode !== 'off'}
            title={`${repeatLabel} — click to change`}
          >
            <RepeatIcon size={16} />
            {repeatMode === 'one' && <span className="player-repeat-one" aria-hidden="true">1</span>}
          </button>
        </div>
        <div className="player-progress-row">
          <span className="player-time" aria-label="Current time">{formatTime(currentTime)}</span>
          <input
            type="range"
            className="player-seek"
            min="0"
            max={duration > 0 ? duration : 1}
            step="0.1"
            value={duration > 0 ? Math.min(currentTime, duration) : 0}
            onChange={handleSeekChange}
            disabled={!(duration > 0)}
            aria-label="Seek"
            style={{ '--progress': `${progressPct}%` }}
          />
          <span className="player-time" aria-label="Duration">{formatTime(duration)}</span>
        </div>
      </div>

      <div className="player-right">
        <div className="player-volume">
          <button
            type="button"
            className="icon-btn player-btn"
            onClick={toggleMute}
            aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
            title={muted || volume === 0 ? 'Unmute' : 'Mute'}
          >
            {muted || volume === 0 ? <VolumeMuteIcon size={16} /> : <VolumeIcon size={16} />}
          </button>
          <input
            type="range"
            className="player-volume-slider"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={handleVolumeChange}
            aria-label="Volume"
            style={{ '--vol': `${volumePct}%` }}
          />
        </div>
        <button
          type="button"
          className="icon-btn player-close-btn"
          onClick={onClose}
          aria-label="Close player"
          title="Close player"
        >
          <XIcon size={16} />
        </button>
      </div>
    </div>
  );
}
