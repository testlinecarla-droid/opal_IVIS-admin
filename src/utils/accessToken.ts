import { getAccessExpiresAt, getToken } from './storage';

const EXPIRY_SKEW_MS = 30_000;

type JwtPayload = {
  exp?: number;
};

function decodeJwtPayload(token: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = globalThis.atob(padded);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export function getAccessTokenExpiryMs(token: string): number | null {
  const payload = decodeJwtPayload(token);
  if (payload?.exp) {
    return payload.exp * 1000;
  }
  return null;
}

function resolveExpiryMs(token: string): number | null {
  const jwtExpiry = getAccessTokenExpiryMs(token);
  if (jwtExpiry !== null) return jwtExpiry;

  const stored = getAccessExpiresAt();
  if (!stored) return null;
  const parsed = Date.parse(stored);
  return Number.isNaN(parsed) ? null : parsed;
}

export function isAccessTokenExpired(token: string | null = getToken()): boolean {
  if (!token) return true;
  const expiresAtMs = resolveExpiryMs(token);
  if (expiresAtMs === null) return false;
  return Date.now() >= expiresAtMs - EXPIRY_SKEW_MS;
}

export function shouldRefreshAccessToken(): boolean {
  const token = getToken();
  return !token || isAccessTokenExpired(token);
}
