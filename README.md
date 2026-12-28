![Nightly build CI](https://github.com/ASB131/your-spotify/actions/workflows/nightly.yml/badge.svg)
![Release CI](https://github.com/ASB131/your-spotify/actions/workflows/release.yml/badge.svg)

<p align='center'>
  <img width="100%" src="https://user-images.githubusercontent.com/17204739/154752226-c2215a51-e20e-4ade-ac63-42c5abb25240.png">
</p>

# Your Spotify

**YourSpotify** is a self-hosted app that tracks what you listen to on Spotify and gives you a dashboard of stats and history. A server polls the Spotify API on a schedule; the web UI reads your listening data from MongoDB.

This repository is a **fork** of [Yooooomi/your_spotify](https://github.com/Yooooomi/your_spotify). It keeps the upstream feature set and adds a few quality-of-life improvements for self-hosting (see [Fork changes](#fork-changes)).

# Table of contents

- [Fork changes](#fork-changes)
- [Quick deploy (GHCR)](#quick-deploy-ghcr)
- [Building images](#building-images)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
  - [Using docker-compose](#using-docker-compose)
  - [Installing locally](#installing-locally-not-recommended)
  - [Environment](#environment)
  - [Advanced CORS settings](#advanced-cors-settings)
- [Creating the Spotify application](#creating-the-spotify-application)
- [Importing past history](#importing-past-history)
- [FAQ](#faq)
- [Upstream & contributing](#upstream--contributing)

# Fork changes

Compared to the default upstream images, this fork includes:

- **Home — now playing** — Shows what is currently playing in Spotify (light polling while Home is visible). After upgrading, use **Settings → Relog to Spotify** once so the extra OAuth scope is granted.
- **Spotify rate limits** — On HTTP 429, the server honors Spotify’s `Retry-After`, pauses background sync, and avoids hammering the API (reduces long lockouts). Now playing backs off automatically.
- **Home — sync status** — Indicates how recently the background collector last ran, with a warning if sync looks stale.
- **Pre-built Docker images on GHCR** — `ghcr.io/asb131/your-spotify-server` and `ghcr.io/asb131/your-spotify-client`, built on every push to `master` (see [Building images](#building-images)).
- **Deploy helpers** — [`deploy/docker-compose.yml`](deploy/docker-compose.yml), [`.env.example`](deploy/.env.example), and [`deploy/DEPLOY.md`](deploy/DEPLOY.md) for pull-only installs behind a reverse proxy.

If you only need stock YourSpotify without these additions, use the [upstream images](https://hub.docker.com/r/yooooomi/your_spotify_server) and documentation.

# Quick deploy (GHCR)

For a server that only **pulls** images (no local build), use the files under [`deploy/`](deploy/):

```bash
curl -fsSL -o docker-compose.yml \
  https://raw.githubusercontent.com/ASB131/your-spotify/master/deploy/docker-compose.yml
curl -fsSL -o .env.example \
  https://raw.githubusercontent.com/ASB131/your-spotify/master/deploy/.env.example
cp .env.example .env
# Edit .env: SPOTIFY_PUBLIC, SPOTIFY_SECRET, CLIENT_ENDPOINT, API_ENDPOINT, MONGO_DATA
docker compose pull && docker compose up -d
```

**Spotify redirect URI** must be exactly:

`${API_ENDPOINT}/oauth/spotify/callback`

Split **web** and **API** hostnames (e.g. `spotify.example.com` and `spotify-api.example.com`) are the usual setup when using HTTPS and a reverse proxy. Step-by-step notes: [`deploy/DEPLOY.md`](deploy/DEPLOY.md).

# Building images

Images are built by GitHub Actions ([`.github/workflows/nightly.yml`](.github/workflows/nightly.yml)) on push to `master` and on manual **workflow_dispatch**. Tags include:

| Image | Tags (examples) |
| ----- | ----------------- |
| Client | `ghcr.io/asb131/your-spotify-client:latest`, `:nightly`, `:<git-sha>` |
| Server | `ghcr.io/asb131/your-spotify-server:latest`, `:nightly`, `:<git-sha>` |

Platforms: `linux/amd64`, `linux/arm64`.

To rebuild without a code change, run the workflow from the **Actions** tab on GitHub. Pushing README-only changes does not trigger a image build (workflow path filters).

**Note:** Building production images on **Windows** without Git’s `core.autocrlf` discipline can bake CRLF into shell entrypoints and break Alpine containers. Prefer **GitHub Actions** or **Linux** for image builds.

# Prerequisites

1. A Spotify application created in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard/applications).
2. **Server** env: `SPOTIFY_PUBLIC` and `SPOTIFY_SECRET`.
3. A **redirect URI** on that app matching your public API URL (see below).

# Installation

## Using `docker-compose`

**This fork (GHCR):** see [Quick deploy](#quick-deploy-ghcr) or [`deploy/docker-compose.yml`](deploy/docker-compose.yml).

**Upstream images** (Docker Hub): follow [`docker-compose-example.yml`](docker-compose-example.yml):

```yml
services:
  server:
    image: yooooomi/your_spotify_server
    restart: always
    ports:
      - "8080:8080"
    depends_on:
      - mongo
    environment:
      API_ENDPOINT: http://127.0.0.1:8080
      CLIENT_ENDPOINT: http://127.0.0.1:3000
      SPOTIFY_PUBLIC: __your_spotify_client_id__
      SPOTIFY_SECRET: __your_spotify_secret__

  web:
    image: yooooomi/your_spotify_client
    restart: always
    ports:
      - "3000:3000"
    environment:
      API_ENDPOINT: http://127.0.0.1:8080

  mongo:
    image: mongo:8
    volumes:
      - ./your_spotify_db:/data/db
```

Local loopback redirect URI: `http://127.0.0.1:8080/oauth/spotify/callback`.

## Installing locally (not recommended)

See [LOCAL_INSTALL.md](LOCAL_INSTALL.md). You still need Spotify app credentials and matching endpoints.

## Environment

| Key | Default value (if any) | Description |
| :--- | :--- | :--- |
| CLIENT_ENDPOINT | REQUIRED | Public URL of the web UI |
| API_ENDPOINT | REQUIRED | Public URL of the server (OAuth + API) |
| SPOTIFY_PUBLIC | REQUIRED | Spotify app client ID |
| SPOTIFY_SECRET | REQUIRED | Spotify app client secret |
| TIMEZONE | Europe/Paris | Timezone for stat display (stored data uses UTC) |
| MONGO_ENDPOINT | mongodb://mongo:27017/your_spotify | MongoDB connection string |
| PROMETHEUS_USERNAME | _not defined_ | Prometheus basic auth username |
| PROMETHEUS_PASSWORD | _not defined_ | Prometheus basic auth password |
| LOG_LEVEL | info | Log level (`debug` for troubleshooting) |
| CORS | _not defined_ | Comma-separated allowed origins (defaults to `CLIENT_ENDPOINT`) |
| COOKIE_VALIDITY_MS | 1h | Auth cookie lifetime ([`ms` format](https://github.com/vercel/ms)) |
| MAX_IMPORT_CACHE_SIZE | Infinite | Import cache size (limits Spotify requests during import) |
| MONGO_NO_ADMIN_RIGHTS | false | Do not request admin rights on MongoDB |
| PORT | 8080 | Server port inside the container |
| FRAME_ANCESTORS | _not defined_ | `frame-ancestors` CSP allowlist |

## Advanced CORS settings

**Most installs do not need manual CORS.** Set `CORS` only if multiple front-end origins call the same API (e.g. `https://a.example,https://b.example`).

# Creating the Spotify application

1. [Create an app](https://developer.spotify.com/dashboard/applications) in the Spotify Developer Dashboard.
2. Set **Redirect URI** to your **server** URL plus `/oauth/spotify/callback`  
   (LinuxServer image: `/api/oauth/spotify/callback`).
3. Enable **Web API**, accept the terms, save.
4. Copy **Client ID** → `SPOTIFY_PUBLIC`, **Client secret** → `SPOTIFY_SECRET`.
5. For apps in **Development** mode, add users under **User Management** (the owner is allowed automatically). Request **extension** if you need more than the dev user cap.

# Importing past history

By default, only roughly the last **24 hours** syncs after signup. Import older listening data from Spotify privacy exports (Settings in the UI).

| Method | Wait time | History |
| ------ | --------- | ------- |
| Account data (`StreamingHistory*.json`) | Up to ~5 days | ~1 year |
| Extended streaming history (`Streaming_History_Audio_*.json`) | Up to ~30 days | Full account history (recommended) |

Request exports at [Spotify Privacy](https://www.spotify.com/account/privacy/). Imports use a cache (tunable via `MAX_IMPORT_CACHE_SIZE`). Failed imports can be retried or cleared from Settings. Import soon after account creation when possible to reduce duplicates.

# FAQ

**Block new registrations?**  
Admin → **Settings** → **Disable new registrations**.

**Sync stopped / missing recent plays?**  
You may have revoked access in Spotify. **Settings → Relog to Spotify**.

**Now playing never appears?**  
Relog once after upgrading this fork (extra scope). Nothing shows if Spotify is idle or the request fails.

**“Cannot retrieve global preferences”?**  
The browser cannot reach `API_ENDPOINT`. Check DNS, reverse proxy, and firewall from the client device.

**Per-user timezone?**  
Users set timezone in **Settings**; stats respect it. Other UI times may use the browser locale.

# Upstream & contributing

- Upstream project: [Yooooomi/your_spotify](https://github.com/Yooooomi/your_spotify)
- Issues and pull requests for **this fork**: [ASB131/your-spotify](https://github.com/ASB131/your-spotify/issues)

Upstream sponsorship (original author): [![Donate](https://img.shields.io/badge/Donate-PayPal-green.svg)](https://www.paypal.com/donate/?hosted_button_id=BLAPT49PK9A8G)