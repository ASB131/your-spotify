import { logger } from "../logger";

const MAX_BACKOFF_MS = 6 * 60 * 60 * 1000;

let rateLimitedUntil = 0;

export const noteSpotifyWebApiRateLimit = (retryAfterMs: number) => {
  const bounded = Math.min(Math.max(0, retryAfterMs), MAX_BACKOFF_MS);
  const until = Date.now() + bounded;
  if (until > rateLimitedUntil) {
    rateLimitedUntil = until;
    logger.warn(
      `Spotify Web API rate limited; backing off for ~${Math.ceil(bounded / 60_000)} minutes`,
    );
  }
};

export const isSpotifyWebApiRateLimited = () => Date.now() < rateLimitedUntil;

export const spotifyWebApiRateLimitRemainingMs = () =>
  Math.max(0, rateLimitedUntil - Date.now());