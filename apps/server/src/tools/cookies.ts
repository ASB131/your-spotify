import { Request } from "express";

import { get, getWithDefault } from "./env";

const DURATION_UNITS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

export function parseCookieValidityMs(): number {
  const raw = getWithDefault("COOKIE_VALIDITY_MS", "1h");
  const asNumber = Number(raw);
  if (!Number.isNaN(asNumber)) {
    return asNumber;
  }
  const match = /^(\d+(?:\.\d+)?)(ms|s|m|h|d)?$/i.exec(raw.trim());
  if (!match) {
    return 3_600_000;
  }
  const value = Number(match[1]);
  const unit = (match[2] ?? "ms").toLowerCase();
  return value * (DURATION_UNITS[unit] ?? 3_600_000);
}

export function isSecureRequest(request: Request): boolean {
  if (request.secure) {
    return true;
  }
  try {
    return new URL(get("API_ENDPOINT")).protocol === "https:";
  } catch {
    return false;
  }
}

/** Same-site subdomains need lax; fully cross-site needs none + secure. */
export function authCookieSameSite(): "strict" | "lax" | "none" {
  try {
    const client = new URL(get("CLIENT_ENDPOINT"));
    const api = new URL(get("API_ENDPOINT"));
    if (client.origin === api.origin) {
      return "strict";
    }
    const clientHost = client.hostname;
    const apiHost = api.hostname;
    const clientBase =
      clientHost.split(".").length > 2
        ? clientHost.split(".").slice(-2).join(".")
        : clientHost;
    const apiBase =
      apiHost.split(".").length > 2
        ? apiHost.split(".").slice(-2).join(".")
        : apiHost;
    if (clientBase === apiBase) {
      return "lax";
    }
    return "none";
  } catch {
    return "lax";
  }
}

export function sessionCookieOptions(request: Request) {
  const secure = isSecureRequest(request);
  const sameSite = authCookieSameSite();
  return {
    httpOnly: true,
    secure: sameSite === "none" ? true : secure,
    sameSite,
    maxAge: parseCookieValidityMs(),
  } as const;
}