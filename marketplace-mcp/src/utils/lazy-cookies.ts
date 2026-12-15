import { extractChromeCookies, cookiesToHeader } from "../auth.js";
import type { BrowserCookie } from "../auth.js";

/**
 * Lazily builds a browser cookie header once per client.
 * Returns null when no cookies exist or extraction fails — the SSR sites
 * (Tori.fi, Vinted.fi) render fine without login, so null is not an error.
 */
export function createLazyCookieLoader(
  domain: string,
  profile: string,
  filter?: (cookie: BrowserCookie) => boolean
): () => string | null {
  let header: string | null = null;
  let loaded = false;
  return () => {
    if (loaded) return header;
    loaded = true;
    try {
      const cookies = extractChromeCookies(domain, profile);
      const safe = filter ? cookies.filter(filter) : cookies;
      header = safe.length > 0 ? cookiesToHeader(safe) : null;
    } catch {
      header = null;
    }
    return header;
  };
}
