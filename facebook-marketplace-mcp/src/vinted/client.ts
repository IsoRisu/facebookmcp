import type {
  VintedSearchParams,
  VintedSearchResult,
  VintedListing,
  VintedListingDetail,
} from "./types.js";
import { extractChromeCookies, cookiesToHeader } from "../facebook/auth.js";
import { RateLimiter } from "../utils/rate-limit.js";

const CATALOG_URL = "https://www.vinted.fi/catalog";
const ITEMS_URL = "https://www.vinted.fi/items";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const stripTags = (s: string) =>
  s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export class VintedClient {
  private cookieHeader: string | null = null;
  private cookiesLoaded = false;
  private rateLimiter: RateLimiter;
  private chromeProfile: string;

  constructor(
    options: { maxRequestsPerMinute?: number; chromeProfile?: string } = {}
  ) {
    this.rateLimiter = new RateLimiter(options.maxRequestsPerMinute ?? 10);
    this.chromeProfile = options.chromeProfile ?? "Default";
  }

  private loadCookies(): string | null {
    if (this.cookiesLoaded) return this.cookieHeader;
    this.cookiesLoaded = true;
    try {
      const cookies = extractChromeCookies("vinted.fi", this.chromeProfile);
      // Logged-in auth tokens make Vinted serve a client-side session-refresh
      // page instead of the SSR catalog, so send only the rest.
      const safe = cookies.filter(
        (c) => c.name !== "access_token_web" && c.name !== "refresh_token_web"
      );
      this.cookieHeader = safe.length > 0 ? cookiesToHeader(safe) : null;
    } catch {
      this.cookieHeader = null;
    }
    return this.cookieHeader;
  }

  private async fetchHtml(url: string): Promise<string> {
    await this.rateLimiter.wait();
    const cookie = this.loadCookies();
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      redirect: "follow",
    });
    if (!res.ok) {
      throw new Error(`Vinted.fi request failed: ${res.status} ${res.statusText}`);
    }
    return res.text();
  }

  /**
   * Parse item-box alt text: "TITLE, tuotemerkki: BRAND, kunto: CONDITION,
   * PRICE €". Labels are localized (English locale uses "brand:"/"condition:").
   */
  private parseAlt(alt: string): {
    title: string;
    brand: string;
    condition: string;
    price: string;
  } {
    const decoded = alt
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
    const m = decoded.match(
      /^(.*?), (?:tuotemerkki|brand): (.*?), (?:kunto|condition): (.*?), ([\d.,]+) €(?:, ([\d.,]+) €)?$/
    );
    if (!m) return { title: decoded, brand: "", condition: "", price: "" };
    return {
      title: m[1].trim(),
      brand: m[2].trim(),
      condition: m[3].trim(),
      price: `${m[4]} €`,
    };
  }

  async searchListings(params: VintedSearchParams): Promise<VintedSearchResult> {
    const qs = new URLSearchParams({ search_text: params.query });
    if (params.minPrice !== undefined) qs.set("price_from", String(params.minPrice));
    if (params.maxPrice !== undefined) qs.set("price_to", String(params.maxPrice));
    if (params.order) qs.set("order", params.order);
    if (params.page && params.page > 1) qs.set("page", String(params.page));

    const html = await this.fetchHtml(`${CATALOG_URL}?${qs.toString()}`);

    // Collect image src + alt per item id from <img> tags
    const images = new Map<string, { src: string; alt: string }>();
    for (const m of html.matchAll(/<img\b[^>]*>/g)) {
      const tag = m[0];
      const idM = tag.match(/data-testid="product-item-id-(\d+)--image--img"/);
      if (!idM) continue;
      const src = tag.match(/\bsrc="([^"]*)"/)?.[1] ?? "";
      const alt = tag.match(/\balt="([^"]*)"/)?.[1] ?? "";
      images.set(idM[1], { src, alt });
    }

    // Collect item URLs per id from overlay links
    const links = new Map<string, string>();
    for (const m of html.matchAll(/<a\b[^>]*>/g)) {
      const tag = m[0];
      const idM = tag.match(/data-testid="product-item-id-(\d+)--overlay-link"/);
      if (!idM) continue;
      const href = tag.match(/\bhref="([^"]*)"/)?.[1];
      if (href) links.set(idM[1], href.startsWith("http") ? href : `https://www.vinted.fi${href.split("?")[0]}`);
    }

    const listings: VintedListing[] = [];
    for (const [id, url] of links) {
      const img = images.get(id);
      const parsed = img?.alt ? this.parseAlt(img.alt) : null;
      listings.push({
        id,
        title: parsed?.title ?? "(no title)",
        price: parsed?.price ?? "—",
        brand: parsed?.brand ?? "",
        condition: parsed?.condition ?? "",
        imageUrl: img?.src ?? "",
        url,
      });
      if (listings.length >= params.limit) break;
    }

    return { listings, totalOnPage: links.size };
  }

  async getListingDetail(listingId: string): Promise<VintedListingDetail> {
    const html = await this.fetchHtml(`${ITEMS_URL}/${listingId}`);

    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    const title = h1Match ? stripTags(h1Match[1]) : "(no title)";

    const priceMatch = html.match(
      /data-testid="item-price"[^>]*>\s*<p[^>]*>([^<]+)<\/p>/
    );
    const price = priceMatch?.[1]?.trim() ?? "—";

    // Meta description is "TITLE - DESCRIPTION"
    const metaMatch = html.match(
      /<meta name="description" content="([^"]*)"/
    );
    let description = "";
    if (metaMatch) {
      const meta = metaMatch[1]
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
      const prefix = `${title} - `;
      description = meta.startsWith(prefix) ? meta.slice(prefix.length) : meta;
    }

    // Brand/condition/posted info lives in the text after the h1.
    // Labels are localized: Finnish (Tuotemerkki/Kunto/Ladattu) or English
    // (Brand/Condition/Uploaded) depending on the user's Vinted locale.
    const h1Idx = html.indexOf("<h1");
    const region = h1Idx >= 0 ? stripTags(html.slice(h1Idx, h1Idx + 8000)) : "";
    const brand = region.match(/(?:Tuotemerkki|Brand) ([A-Z0-9][^\s]*)/)?.[1] ?? "";
    const condition =
      region.match(
        /(?:Kunto|Condition) (.+?)(?: Ladattu | Uploaded | Tuotemerkki | Brand |$)/
      )?.[1]?.trim() ?? "";
    const postedDate =
      region.match(/(?:Ladattu|Uploaded) ([^·\n]+?)(?: €[\d]|$)/)?.[1]?.trim() ?? "";

    const sellerMatch = html.match(
      /<a[^>]*href="(\/member\/\d+)"[^>]*>([\s\S]*?)<\/a>/
    );
    const sellerName = sellerMatch ? stripTags(sellerMatch[2]) : "";

    const imgMatch = html.match(
      /<img\b[^>]*\bsrc="([^"]*)"[^>]*data-testid="item-show[^"]*image[^"]*"/
    );

    return {
      id: listingId,
      title,
      price,
      brand,
      condition,
      imageUrl: imgMatch?.[1] ?? "",
      url: `${ITEMS_URL}/${listingId}`,
      description,
      postedDate,
      seller: {
        name: sellerName.length > 0 && sellerName.length < 60 ? sellerName : "",
        profileUrl: sellerMatch
          ? `https://www.vinted.fi${sellerMatch[1]}`
          : "",
      },
    };
  }
}