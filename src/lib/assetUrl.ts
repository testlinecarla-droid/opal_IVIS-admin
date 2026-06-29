import { ENV_CONFIG } from '@/constants/config';

/**
 * Resolve a backend-stored asset path (e.g. "/uploads/xyz.jpg") to a full URL.
 * Static assets are served at the backend origin root (outside the API prefix),
 * so we take the origin of API_BASE_URL and prepend it. External http(s) URLs and
 * data URLs are returned unchanged.
 */
function apiOrigin(): string {
  try {
    return new URL(ENV_CONFIG.API_BASE_URL).origin;
  } catch {
    return '';
  }
}

export function resolveAssetUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  const value = path.trim();
  if (!value) return undefined;
  if (/^(https?:|data:|blob:)/i.test(value)) return value;

  const origin = apiOrigin();
  return `${origin}${value.startsWith('/') ? '' : '/'}${value}`;
}
