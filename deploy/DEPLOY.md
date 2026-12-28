# Deploying Your Spotify (self-hosted)

## Local PC (loopback)

```bash
cp env.example .env   # from repo root
# API_ENDPOINT=http://127.0.0.1:8080
# CLIENT_ENDPOINT=http://127.0.0.1:3000
docker compose pull && docker compose up -d
```

Spotify redirect URI: `http://127.0.0.1:8080/oauth/spotify/callback`

## Home server (domain + reverse proxy)

YourSpotify needs **two public URLs**:

| Role | Example |
|------|---------|
| Web UI | `https://spotify.asb-servers.com` |
| API + OAuth callback | `https://spotify-api.asb-servers.com` |

The API cannot share only a path on the web hostname without custom proxy rewrites.

### 1. Directories

```bash
sudo mkdir -p /mnt/ssd1_system/docker/your_spotify
sudo mkdir -p /mnt/ssd2_cache/databases/your_spotify
sudo mkdir -p /mnt/ssd2_cache/caches/your_spotify
sudo chown -R "$USER:$USER" /mnt/ssd1_system/docker/your_spotify \
  /mnt/ssd2_cache/databases/your_spotify \
  /mnt/ssd2_cache/caches/your_spotify
cd /mnt/ssd1_system/docker/your_spotify
```

### 2. Compose + env

```bash
curl -fsSL -o docker-compose.yml \
  https://raw.githubusercontent.com/ASB131/your-spotify/master/deploy/docker-compose.yml
curl -fsSL -o .env.example \
  https://raw.githubusercontent.com/ASB131/your-spotify/master/deploy/.env.example
cp .env.example .env
# Edit .env: SPOTIFY_PUBLIC, SPOTIFY_SECRET, paths, ports
docker compose pull && docker compose up -d
```

### 3. Spotify Developer Dashboard

- Redirect URI: `https://spotify-api.asb-servers.com/oauth/spotify/callback`  
  (must match `API_ENDPOINT` exactly)
- App name must not start with `Spot`

### 4. Nginx Proxy Manager (or similar)

| Proxy host | Forward to |
|------------|------------|
| `spotify.asb-servers.com` | `http://<server-ip>:13001` (or your `WEB_HOST_PORT`) |
| `spotify-api.asb-servers.com` | `http://<server-ip>:18180` (or your `SERVER_HOST_PORT`) |

Enable SSL (Let’s Encrypt / Cloudflare). Websockets not required.

### 5. Updates

```bash
cd /mnt/ssd1_system/docker/your_spotify
docker compose pull && docker compose up -d
```