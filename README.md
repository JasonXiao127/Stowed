# Stowed

**Download YouTube audio as high-quality Opus files — the way YouTube actually sounds, not a lie.**

Monorepo for the Stow apps: a native desktop client and a self-hosted Docker web UI.
Both share the same download engine behavior and the same React UI components.

| App | Directory | What | Run |
|-----|-----------|------|-----|
| **Stow Client** (Electron) | `apps/stow-client` | Native desktop app (Windows/macOS/Linux) | `npm run dev:client` |
| **Stowed Web** (Docker) | `apps/stowed-web` | Self-hosted web UI for your home server / LAN | `docker compose up -d` then `http://<machine-ip>:5183` |

Shared code lives in `packages/`:

| Package | What |
|---------|------|
| `@stowed/shared-ui` | Shared React UI: `UrlInput`, `ThemeContext`, `QueuePanel` (hardened web variant), backend adapter contract (`backend.js`) |
| `@stowed/core` | Shared backend core: cover-art validators + FFmpeg tag sanitizer (web variants are canonical) |

## Quick start

### Web UI (Docker)

```bash
mkdir -p downloads config && sudo chown -R 1000:1000 downloads config
# If the GHCR package is private: docker login ghcr.io
docker compose pull && docker compose up -d
# open http://<machine-ip>:5183
```

The default `docker-compose.yml` is pull-only and runs the GHCR image. For a
local source build, use `docker-compose.build.yml` (see the web README).
Using Portainer, Dockge, or a Compose stack? Copy the ready-made Docker Stack
YAML from the [web README](apps/stowed-web/README.md#copy-paste-docker-stack-portainer--dockge--compose-stacks).

Details (permissions, API key, build-from-source, publishing to GitHub
Container Registry `ghcr.io/jasonxiao127/stowed`): see [`apps/stowed-web/README.md`](apps/stowed-web/README.md).

### Desktop client (Electron)

```bash
npm install
npm run setup-binaries:client   # download yt-dlp + ffmpeg into apps/stow-client/bin/
npm run update:binaries:client  # refresh yt-dlp only (latest nightly)
npm run dev:client              # or: npm run make:client
```

The installed desktop app updates its own yt-dlp on launch and every 24h;
`update:binaries:client` is for the local dev checkout. Use
`npm run update:binaries:web` for a local web build. The published Docker image
is refreshed weekly by the `yt-dlp refresh` workflow.

## Development

```bash
npm install            # install all workspaces (root)
npm test               # web + shared-core unit tests (node --test)
npm run build:web      # build the web renderer into apps/stowed-web/dist/
npm run start:web      # serve UI + API at http://localhost:5183
npm run dev:web        # Node server + Vite HMR together (open http://localhost:5183)
npm run dev:client     # Electron with hot reload (electron-forge start)
npm run make:client    # package installers (Squirrel/zip)
```

Per-app docs: [`apps/stow-client/README.md`](apps/stow-client/README.md),
[`apps/stowed-web/README.md`](apps/stowed-web/README.md).

## Why Stow?

Most "YouTube to MP3" sites and apps lie about quality. They claim 320 kbps MP3, but
behind the scenes they fetch a low-bitrate stream and re-encode it — a lossy-to-lossy
conversion that permanently degrades the audio while taking up more space.

YouTube stores audio as Opus. For 1080p videos that's usually around 160 kbps, a
bitrate where Opus is audibly transparent. Stow uses yt-dlp to grab the **real** Opus
stream straight from YouTube and repackages it with ffmpeg — no re-encoding, no lies.

## Releases & history

- This repo (`JasonXiao127/Stowed`) is the single home for both apps. The old
  standalone Electron repo (`JasonXiao127/Stow`) is archived read-only and points here.
- Full git history from both repos is preserved (subtree merge).
- Version the apps independently with tags: `stow-client-v*` and `stowed-web-v*`.
  Pushing a tag runs the Release workflow: a `stowed-web-v*` tag builds and
  pushes `ghcr.io/jasonxiao127/stowed:<version>` + `:latest` to GitHub Container
  Registry using the built-in `GITHUB_TOKEN` (no registry secrets needed) and
  creates a GitHub Release; a `stow-client-v*` tag builds installers on
  Linux/Windows/macOS and attaches them to a GitHub Release.
