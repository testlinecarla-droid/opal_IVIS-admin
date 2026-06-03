/** Resolve Next.js static import (string URL or { src: string }). */
export function staticAssetUrl(
  asset: string | { src?: string; default?: string },
): string {
  if (typeof asset === 'string') {
    return asset;
  }
  return asset.src ?? asset.default ?? '';
}
