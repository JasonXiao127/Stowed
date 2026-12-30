import React, { useState } from 'react';
import {
  XIcon,
  PlayIcon,
  DownloadIcon,
  PencilIcon,
  RetryIcon,
  NoteIcon,
} from './Icons.jsx';

/**
 * Shared queue panel for Stow apps — grouped, filterable studio queue.
 * `onRetryAll` is called with the array of failed job ids.
 */

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'done', label: 'Done' },
  { id: 'failed', label: 'Failed' },
];

function getStagePill(status, stage, isActive) {
  if (status === 'Complete') return { label: 'Downloaded', tone: 'done' };
  if (status === 'Failed') return { label: 'Failed', tone: 'failed' };
  const s = String(stage || '').toLowerCase();
  const stages = {
    fetching: ['Fetching', 'active'],
    downloading: ['Downloading', 'active'],
    converting: ['Converting', 'active'],
    tagging: ['Tagging', 'active'],
    cover: ['Cover', 'active'],
    finishing: ['Finishing', 'active'],
    chapters: ['Chapters', 'active'],
    processing: ['Processing', 'active'],
    queued: ['Pending', 'pending'],
    done: ['Downloaded', 'done'],
    failed: ['Failed', 'failed'],
  };
  if (s && stages[s]) return { label: stages[s][0], tone: stages[s][1] };
  if (status === 'Pending') return { label: 'Pending', tone: 'pending' };
  if (status === 'Fetching') return { label: 'Fetching', tone: 'active' };
  if (status === 'Processing') return { label: 'Downloading', tone: 'active' };
  return {
    label: status || (isActive ? 'Processing' : 'Pending'),
    tone: isActive ? 'active' : 'pending',
  };
}

function formatBytes(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num < 0) return '';
  if (num >= 1e9) return `${(num / 1e9).toFixed(1)} GB`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(1)} MB`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)} KB`;
  return `${num.toFixed(0)} B`;
}

function formatDuration(sec) {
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

function hostnameOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch (_) {
    return '';
  }
}

function sourceBadge(url) {
  const u = String(url || '').toLowerCase();
  if (!u) return '';
  if (u.includes('youtube.com') || u.includes('youtu.be') || u.includes('music.youtube')) return 'YouTube';
  if (u.includes('soundcloud.com')) return 'SoundCloud';
  if (u.includes('bandcamp.com')) return 'Bandcamp';
  if (u.includes('vimeo.com')) return 'Vimeo';
  if (u.includes('tiktok.com')) return 'TikTok';
  if (u.includes('instagram.com')) return 'Instagram';
  if (u.includes('twitter.com') || u.includes('x.com')) return 'X';
  if (u.includes('reddit.com')) return 'Reddit';
  if (u.includes('archive.org')) return 'Archive';
  if (u.includes('apple.com') || u.includes('podcasts')) return 'Apple';
  if (u.startsWith('ytsearch')) return 'Search';
  return hostnameOf(url);
}

function formatSpeed(speed) {
  if (!speed || speed === 'N/A' || speed === 'None') return '';
  const num = parseFloat(speed);
  if (!isFinite(num)) return '';
  if (num >= 1e6) return `${(num / 1e6).toFixed(1)} MB/s`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)} KB/s`;
  return `${num.toFixed(0)} B/s`;
}

function formatEta(eta) {
  if (!eta || eta === 'N/A' || eta === 'None') return '';
  const num = parseInt(eta, 10);
  if (!isFinite(num)) return '';
  if (num >= 3600) {
    const h = Math.floor(num / 3600);
    const m = Math.floor((num % 3600) / 60);
    return `${h}h ${m}m left`;
  }
  if (num >= 60) {
    const m = Math.floor(num / 60);
    const s = num % 60;
    return `${m}m ${s}s left`;
  }
  return `${num}s left`;
}

export default function QueuePanel({
  queue = [],
  onCancelAll,
  onCancelJob,
  onEditFile,
  onShowInFolder,
  onRetryJob,
  onRemoveJob,
  onPlayFile,
  thumbUrlFor,
  onRetryAll,
  currentPlayingPath,
  compact = false,
}) {
  const [filter, setFilter] = useState('all');

  if (queue.length === 0) return null;

  const isActiveJob = (j) => ['Pending', 'Fetching', 'Processing'].includes(j.status) ||
    (j.stage && !['done', 'failed'].includes(j.stage) && j.status !== 'Complete' && j.status !== 'Failed');
  const active = queue.filter(isActiveJob);
  const completed = queue.filter((j) => j.status === 'Complete');
  const failed = queue.filter((j) => j.status === 'Failed');

  const counts = {
    all: queue.length,
    active: active.length,
    done: completed.length,
    failed: failed.length,
  };
  const statusBuckets = [active.length, completed.length, failed.length].filter((n) => n > 0).length;
  const showFilters = statusBuckets > 1 || queue.length > 3;
  const effectiveFilter = filter !== 'all' && counts[filter] === 0 ? 'all' : filter;

  const renderJob = (job) => {
    const status = (job && job.status) || 'Pending';
    const stage = job.stage || '';
    const isActive = status === 'Pending' || status === 'Fetching' || status === 'Processing' ||
      (stage && !['done', 'failed'].includes(stage) && status !== 'Complete' && status !== 'Failed');
    const source = sourceBadge(job.url);
    const thumb = thumbUrlFor?.(job) || '';
    const pct = Number(job.progress) || 0;
    const hasTotal = Number.isFinite(Number(job.totalBytes)) && Number(job.totalBytes) > 0;
    const title = job.title || hostnameOf(job.url) || 'Untitled';
    const durationLabel = job.duration != null ? formatDuration(job.duration) : '';
    const speed = formatSpeed(job.speed);
    const eta = formatEta(job.eta);
    const pill = getStagePill(status, stage, isActive);
    const fileName = (job.outputPath || '').split('/').pop();
    const isCurrent = Boolean(currentPlayingPath && job.outputPath && currentPlayingPath === job.outputPath);

    const statParts = [];
    if (isActive) {
      if (pct > 0 || hasTotal) statParts.push(`${Math.round(pct)}%`);
      if (speed) statParts.push(speed);
      if (eta) statParts.push(eta);
    }

    const hasMeta = Boolean(job.uploader || durationLabel || source);

    return (
      <div
        key={job.id}
        className={`queue-row ${status.toLowerCase()}${isCurrent ? ' is-playing' : ''}`}
      >
        <div className="queue-cover">
          {thumb ? (
            <img
              src={thumb}
              alt=""
              loading="lazy"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          ) : (
            <span className="queue-cover-fallback" aria-hidden="true"><NoteIcon size={18} /></span>
          )}
        </div>
        <div className="queue-main">
          <div className="queue-title-row">
            <div className="queue-title" title={job.title || job.url}>
              {title}
            </div>
            {isCurrent && (
              <span className="queue-now-playing" aria-label="Now playing">
                <span className="queue-eq" aria-hidden="true">
                  <span /><span /><span />
                </span>
                <span className="queue-now-playing-text">Playing</span>
              </span>
            )}
          </div>
          {hasMeta && (
            <div className="queue-meta">
              {job.uploader && <span>{job.uploader}</span>}
              {job.uploader && durationLabel && <span className="queue-meta-sep" aria-hidden="true">·</span>}
              {durationLabel && <span>{durationLabel}</span>}
              {durationLabel && source && <span className="queue-meta-sep" aria-hidden="true">·</span>}
              {source && <span className="queue-source-badge">{source}</span>}
            </div>
          )}
          <div className="queue-status queue-status-row">
            <span
              className={`queue-stage-pill tone-${pill.tone}`}
              data-stage={pill.label.toLowerCase()}
            >
              {pill.label}
            </span>
            {status === 'Failed' && job.error && (
              <span className="queue-error" title={job.error}>{job.error}</span>
            )}
            {job.warnings && job.warnings.length > 0 && (
              <span className="queue-warning" title={job.warnings.join('\n')}>
                {job.warnings.length} warning{job.warnings.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
        </div>
        <div className="queue-side">
          {isActive && statParts.length > 0 && (
            <div className="queue-stats" aria-label={statParts.join(', ')}>
              {statParts.map((part, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className="queue-stat-sep" aria-hidden="true">·</span>}
                  <span className="queue-stat">{part}</span>
                </React.Fragment>
              ))}
            </div>
          )}
          <div className="queue-actions">
            {isActive && (
              <button
                className="icon-btn"
                onClick={() => onCancelJob(job.id)}
                title="Cancel"
                aria-label={`Cancel download ${title}`}
              >
                <XIcon size={16} />
              </button>
            )}
            {status === 'Complete' && job.outputPath && (
              <>
                {onPlayFile && (
                  <button
                    className="icon-btn"
                    onClick={() => onPlayFile?.(job.outputPath)}
                    title="Play"
                    aria-label={`Play ${fileName}`}
                  >
                    <PlayIcon size={16} />
                  </button>
                )}
                <button
                  className="icon-btn"
                  onClick={() => onShowInFolder?.(job.outputPath)}
                  title="Save file"
                  aria-label={`Save file ${fileName}`}
                >
                  <DownloadIcon size={16} />
                </button>
                <button
                  className="icon-btn"
                  onClick={() => onEditFile?.(job.outputPath)}
                  title="Edit metadata"
                  aria-label={`Edit metadata for ${fileName}`}
                >
                  <PencilIcon size={16} />
                </button>
              </>
            )}
            {status === 'Failed' && (
              <>
                {onRetryJob && (
                  <button
                    className="icon-btn"
                    onClick={() => onRetryJob(job.id)}
                    title="Retry download"
                    aria-label={`Retry download ${title}`}
                  >
                    <RetryIcon size={16} />
                  </button>
                )}
                {onRemoveJob && (
                  <button
                    className="icon-btn"
                    onClick={() => onRemoveJob(job.id)}
                    title="Remove from list"
                    aria-label={`Remove ${title}`}
                  >
                    <XIcon size={16} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {isActive && (
          <div
            className="queue-progress"
            role="progressbar"
            aria-valuenow={Math.round(pct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Download progress for ${title}`}
          >
            <div
              className="queue-progress-fill"
              style={(hasTotal || pct > 0) ? { width: `${Math.max(pct, 2)}%` } : undefined}
              data-indeterminate={!(hasTotal || pct > 0)}
            />
          </div>
        )}
      </div>
    );
  };

  const renderGroup = (label, jobs) => {
    if (jobs.length === 0) return null;
    return (
      <div className="queue-group">
        <h3 className="queue-group-label">{label}</h3>
        <div className="queue-rows">{jobs.map(renderJob)}</div>
      </div>
    );
  };

  const groups = [];
  if (effectiveFilter === 'all') {
    groups.push(['Active', active], ['Completed', completed], ['Failed', failed]);
  } else if (effectiveFilter === 'active') {
    groups.push(['Active', active]);
  } else if (effectiveFilter === 'done') {
    groups.push(['Completed', completed]);
  } else if (effectiveFilter === 'failed') {
    groups.push(['Failed', failed]);
  }

  return (
    <section
      className={`section queue-section-block${compact ? ' queue-compact' : ''}`}
      aria-label="Download queue"
    >
      <div className="section-header queue-header">
        <div className="queue-heading">
          <h2 className="section-title-main">Downloads <span className="count">{queue.length}</span></h2>
          {showFilters && (
            <div className="queue-filter-pills" role="group" aria-label="Filter downloads">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`queue-filter-pill${effectiveFilter === f.id ? ' active' : ''}`}
                  aria-pressed={effectiveFilter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                  <span className="queue-filter-count">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="queue-header-actions">
          {failed.length > 0 && onRetryAll && (
            <button
              type="button"
              className="btn btn-secondary btn-small queue-retry-all"
              onClick={() => onRetryAll(failed.map((j) => j.id))}
            >
              <RetryIcon size={14} />
              Retry failed
            </button>
          )}
          {queue.length > 0 && (
            <button type="button" className="btn btn-ghost btn-small" onClick={onCancelAll}>
              Clear list
            </button>
          )}
        </div>
      </div>
      {groups.map(([label, jobs]) => renderGroup(label, jobs))}
      {active.length === 0 && completed.length === 0 && failed.length === 0 && (
        <div className="queue-rows">{queue.map(renderJob)}</div>
      )}
    </section>
  );
}
