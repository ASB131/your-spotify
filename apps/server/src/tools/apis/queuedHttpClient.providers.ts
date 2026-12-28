import { QueuedHttpClientFactory } from "./queueHttpClient";

/** Spotify Web API — isolated from OAuth token requests so imports cannot block login. */
export const spotifyHttpClientFactory = new QueuedHttpClientFactory({
  baseURL: "https://api.spotify.com/v1",
  headers: { "Content-Type": "application/json" },
  sharedSpotifyWebApiRateLimit: true,
});

/** Spotify Accounts API (authorize + token); separate queue from Web API traffic. */
export const spotifyOAuthHttpClientFactory = new QueuedHttpClientFactory({
  baseURL: "https://accounts.spotify.com",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
});

export const githubHttpClientFactory = new QueuedHttpClientFactory({
  baseURL: "https://api.github.com",
  headers: { "Content-Type": "application/json" },
});
