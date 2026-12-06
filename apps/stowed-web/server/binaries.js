const path = require('path');
const fs = require('fs');

/**
 * Locate yt-dlp / ffmpeg / ffprobe.
 *
 * In the Docker image these are installed system-wide (ffmpeg via apt,
 * yt-dlp installed by pip), and no bin/ folder is shipped, so PATH is used.
 * For local development the per-platform bin/ folder (bin/<platform>/,
 * filled by `npm run setup-binaries:web`) is checked FIRST: a stale
 * system-wide yt-dlp on PATH must not shadow the freshly updated one.
 */

function platform() {
  if (process.platform === 'win32') return 'win32';
  if (process.platform === 'darwin') return 'darwin';
  return 'linux';
}

function findOnPath(name) {
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const candidate = path.join(dir, name);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch (_) {
      // keep looking
    }
  }
  return null;
}

function resolveTool(name) {
  const suffixed = process.platform === 'win32' ? `${name}.exe` : name;

  const local = path.join(__dirname, '..', 'bin', platform(), suffixed);
  if (fs.existsSync(local)) return local;

  const fromPath = findOnPath(suffixed);
  if (fromPath) return fromPath;

  throw new Error(
    `${name} not found on PATH or in bin/${platform()}/${suffixed}. ` +
      'In Docker it is installed by the image; locally run "npm run setup-binaries".'
  );
}

function getYtDlpPath() {
  return resolveTool('yt-dlp');
}

function getFfmpegPath() {
  return resolveTool('ffmpeg');
}

function getFfprobePath() {
  return resolveTool('ffprobe');
}

function getDenoPath() {
  // Deno ships in the same bin/<platform>/ folder when setup-binaries ran;
  // in Docker, Node is already on PATH so yt-dlp can use --js-runtimes node.
  try {
    const local = path.join(__dirname, '..', 'bin', platform(), process.platform === 'win32' ? 'deno.exe' : 'deno');
    if (fs.existsSync(local)) return local;
  } catch (_) {}
  return findOnPath(process.platform === 'win32' ? 'deno.exe' : 'deno');
}

function getJsRuntime() {
  if (getDenoPath()) return 'deno';
  return 'node';
}

module.exports = { getYtDlpPath, getFfmpegPath, getFfprobePath, getDenoPath, getJsRuntime };
