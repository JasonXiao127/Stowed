const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { app } = require('electron');

const { parseVersion, compareVersions } = require('@stowed/core');

const execFileAsync = promisify(execFile);

const NIGHTLY_REPO = 'https://github.com/yt-dlp/yt-dlp-nightly-builds';
const NIGHTLY_LATEST_URL = `${NIGHTLY_REPO}/releases/latest`;
const NIGHTLY_DOWNLOAD_BASE = `${NIGHTLY_REPO}/releases/download`;

// Inactivity timeout for the binary download and a hard size cap (the
// PyInstaller binaries are 20-90 MB; anything larger is not a yt-dlp build).
const DOWNLOAD_TIMEOUT_MS = 60_000;
const MAX_BINARY_BYTES = 200 * 1024 * 1024;

function platformDir() {
  if (process.platform === 'win32') return 'win32';
  if (process.platform === 'darwin') return 'darwin';
  return 'linux';
}

function assetName() {
  if (process.platform === 'win32') return 'yt-dlp.exe';
  if (process.platform === 'darwin') return 'yt-dlp_macos';
  return 'yt-dlp_linux';
}

function getUserBinDir() {
  return path.join(app.getPath('userData'), 'bin', platformDir());
}

function getBundledBinDir() {
  if (app.isPackaged) return path.join(process.resourcesPath, 'bin', platformDir());
  return path.join(__dirname, '..', '..', 'bin', platformDir());
}

function currentBinaryPath() {
  const ext = process.platform === 'win32' ? '.exe' : '';
  const userPath = path.join(getUserBinDir(), `yt-dlp${ext}`);
  if (fs.existsSync(userPath)) return userPath;
  return path.join(getBundledBinDir(), `yt-dlp${ext}`);
}

/**
 * Read the active yt-dlp version. Async on purpose: this runs from the
 * Electron main process, and a synchronous spawn would freeze the UI while a
 * slow/corrupt binary times out.
 */
async function currentVersion() {
  try {
    const bin = currentBinaryPath();
    if (!fs.existsSync(bin)) return '';
    const { stdout, stderr } = await execFileAsync(bin, ['--version'], {
      encoding: 'utf8',
      timeout: 15000,
      windowsHide: true,
    });
    return parseVersion((stdout || '') + (stderr || ''));
  } catch (_) {
    return '';
  }
}

function fetchTextWithRedirects(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const get = (u, redirects) => {
      const req = https.get(u, { headers: { 'User-Agent': 'stow-ytdlp-updater' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          if (redirects > maxRedirects) {
            res.resume();
            return reject(new Error('Too many redirects'));
          }
          const next = res.headers.location.startsWith('http')
            ? res.headers.location
            : new URL(res.headers.location, u).toString();
          res.resume();
          return get(next, redirects + 1);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        let d = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { d += c; });
        res.on('end', () => resolve(d));
      });
      req.setTimeout(30_000, () => req.destroy(new Error('Request timed out')));
      req.on('error', reject);
    };
    get(url, 0);
  });
}

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let activeFile = null;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      try { if (activeFile) activeFile.destroy(); } catch (_) {}
      try { fs.unlinkSync(destPath); } catch (_) {}
      reject(err);
    };
    const get = (u, redirects = 0) => {
      if (redirects > 5) return fail(new Error('Too many redirects'));
      let received = 0;
      const req = https.get(u, { headers: { 'User-Agent': 'stow-ytdlp-updater' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const next = res.headers.location.startsWith('http')
            ? res.headers.location
            : new URL(res.headers.location, u).toString();
          return get(next, redirects + 1);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return fail(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        const announced = Number(res.headers['content-length']);
        if (Number.isFinite(announced) && announced > MAX_BINARY_BYTES) {
          res.resume();
          return fail(new Error(`Download too large (${announced} bytes)`));
        }
        const file = fs.createWriteStream(destPath);
        activeFile = file;
        file.on('error', fail);
        res.on('data', (chunk) => {
          received += chunk.length;
          if (received > MAX_BINARY_BYTES) {
            res.destroy();
            file.destroy();
            return fail(new Error('Download too large'));
          }
        });
        res.on('error', fail);
        res.pipe(file);
        file.on('finish', () => {
          if (settled) return;
          settled = true;
          file.close(() => resolve());
        });
      });
      req.setTimeout(DOWNLOAD_TIMEOUT_MS, () => {
        req.destroy(new Error('Download timed out'));
      });
      req.on('error', fail);
    };
    get(url);
  });
}

/**
 * Resolve the latest nightly tag from GitHub's `releases/latest` redirect.
 * This avoids the unauthenticated API rate limit (60 req/h/IP), which would
 * otherwise silently disable updates, and the large release JSON payload.
 */
function latestNightlyTag() {
  return new Promise((resolve, reject) => {
    const req = https.request(
      NIGHTLY_LATEST_URL,
      { method: 'HEAD', headers: { 'User-Agent': 'stow-ytdlp-updater' } },
      (res) => {
        res.resume();
        const location = res.headers.location;
        if (res.statusCode >= 300 && res.statusCode < 400 && location) {
          const tag = parseVersion(decodeURIComponent(new URL(location).pathname.split('/').pop() || ''));
          if (tag) return resolve(tag);
        }
        reject(new Error(`Could not resolve the latest yt-dlp nightly (HTTP ${res.statusCode})`));
      }
    );
    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('Timed out resolving the latest yt-dlp nightly')));
    req.end();
  });
}

async function checkForUpdate() {
  const current = await currentVersion();
  let latest = '';
  try {
    latest = await latestNightlyTag();
  } catch (e) {
    return { current, latest: '', updateAvailable: false, error: e.message };
  }
  // An empty current version means the binary is missing or unrunnable (e.g.
  // a corrupt previous update): treat that as "needs an update" instead of
  // permanently disabling updates because there is nothing to compare.
  const updateAvailable = Boolean(latest) && (!current || compareVersions(current, latest) < 0);
  return { current, latest, updateAvailable };
}

let activeUpdate = null;

/**
 * Download the latest nightly to the user bin dir (atomic + SHA verified).
 * Keeps a `.prev` backup copy and restores it if the new binary does not run.
 * Only one update runs at a time; concurrent callers share the same promise.
 */
function performUpdate(onProgress) {
  if (!activeUpdate) {
    activeUpdate = doPerformUpdate(onProgress).finally(() => { activeUpdate = null; });
  }
  return activeUpdate;
}

async function doPerformUpdate(onProgress) {
  const dir = getUserBinDir();
  fs.mkdirSync(dir, { recursive: true });
  const asset = assetName();
  const tag = await latestNightlyTag();
  if (!tag) throw new Error('Could not resolve the latest yt-dlp nightly');
  const downloadBase = `${NIGHTLY_DOWNLOAD_BASE}/${tag}`;
  const url = `${downloadBase}/${asset}`;
  const dest = path.join(dir, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
  const tmp = `${dest}.download-${process.pid}`;
  const sumsUrl = `${downloadBase}/SHA2-256SUMS`;

  onProgress?.({ stage: 'downloading', tag });
  await downloadFile(url, tmp);

  // SHA256 verification against the release sums file (follows 302s).
  // Fail closed: missing sums, missing entry, or mismatch aborts the update.
  const sums = await fetchTextWithRedirects(sumsUrl).catch((e) => {
    try { fs.unlinkSync(tmp); } catch (_) {}
    throw new Error(`Could not verify checksum (unverified): ${e.message}`);
  });
  const line = sums.split('\n').find((l) => l.trim().endsWith(asset));
  if (!line) {
    try { fs.unlinkSync(tmp); } catch (_) {}
    throw new Error('Could not verify checksum (unverified): entry missing from SHA2-256SUMS');
  }
  const expected = line.trim().split(/\s+/)[0].toLowerCase();
  const hash = crypto.createHash('sha256');
  await new Promise((resolve, reject) => {
    const s = fs.createReadStream(tmp);
    s.on('data', (d) => hash.update(d));
    s.on('end', resolve);
    s.on('error', reject);
  });
  const actual = hash.digest('hex').toLowerCase();
  if (actual !== expected) {
    try { fs.unlinkSync(tmp); } catch (_) {}
    throw new Error('Checksum mismatch — update aborted');
  }

  if (process.platform !== 'win32') fs.chmodSync(tmp, 0o755);

  // Rollback copy of the previous binary.
  try {
    if (fs.existsSync(dest)) fs.copyFileSync(dest, `${dest}.prev`);
  } catch (_) {}

  // Windows-safe replace: backup then replace, with rollback on failure
  // (rename over an in-use exe fails on Windows).
  if (process.platform === 'win32') {
    const backup = `${dest}.backup-${process.pid}`;
    try {
      if (fs.existsSync(dest)) fs.renameSync(dest, backup);
      try {
        fs.renameSync(tmp, dest);
      } catch (replaceErr) {
        if (!fs.existsSync(dest) && fs.existsSync(backup)) {
          try { fs.renameSync(backup, dest); } catch (_) {}
        }
        throw replaceErr;
      }
      try { if (fs.existsSync(backup)) fs.unlinkSync(backup); } catch (_) {}
    } catch (e) {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) {}
      throw e;
    }
  } else {
    try {
      fs.renameSync(tmp, dest);
    } catch (e) {
      try { fs.unlinkSync(tmp); } catch (_) {}
      throw e;
    }
  }

  // Verify the new binary actually runs and reports the version we installed.
  // Without this a broken update would leave the app with a yt-dlp that fails
  // every download (and, because the user copy merely exists, no fallback).
  const version = await currentVersion();
  if (!version || version !== tag) {
    try {
      if (fs.existsSync(`${dest}.prev`)) fs.copyFileSync(`${dest}.prev`, dest);
      else fs.unlinkSync(dest);
    } catch (_) {}
    throw new Error(`yt-dlp update failed verification (expected ${tag}, got ${version || 'unrunnable binary'})`);
  }
  onProgress?.({ stage: 'done', version });
  return { version, path: dest };
}

module.exports = {
  currentBinaryPath,
  currentVersion,
  checkForUpdate,
  performUpdate,
  getUserBinDir,
};
