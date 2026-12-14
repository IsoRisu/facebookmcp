/**
 * Shared HTML fetch for the SSR-scraping clients (Tori.fi, Vinted.fi).
 * FacebookClient keeps its own header set because it speaks GraphQL.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

export async function fetchHtmlPage(
  url: string,
  cookieHeader: string | null,
  siteName: string
): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(
      `${siteName} request failed: ${res.status} ${res.statusText}`
    );
  }
  return res.text();
}