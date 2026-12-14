import type {
  ToriSearchParams,
  ToriSearchResult,
  ToriListing,
  ToriListingDetail,
  ToriLocation,
} from "./types.js";
import { extractChromeCookies, cookiesToHeader } from "../facebook/auth.js";
import { RateLimiter } from "../utils/rate-limit.js";

const SEARCH_URL = "https://www.tori.fi/recommerce/forsale/search";
const ITEM_URL = "https://www.tori.fi/recommerce/forsale/item";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const CONDITION_LABELS: Record<string, string> = {
  NewCondition: "Uusi / New",
  RefurbishedCondition: "Uusiottu / Refurbished",
  UsedCondition: "Käytetty / Used",
  DamagedCondition: "Vaurioitettu / Damaged",
};

interface ToriDoc {
  id?: string;
  heading?: string;
  location?: string;
  image?: { url?: string };
  image_urls?: string[];
  timestamp?: number;
  canonical_url?: string;
  price?: { amount?: number; currency_code?: string; price_unit?: string };
  flags?: string[];
  labels?: Array<{ text?: string }>;
}

interface ToriFilterItem {
  display_name?: string;
  value?: string;
  hits?: number;
  filter_items?: ToriFilterItem[];
}

interface ToriStateQuery {
  queryKey?: Array<{ scope?: string; searchParams?: Record<string, string[]> }>;
  state?: {
    data?: {
      docs?: ToriDoc[];
      metadata?: {
        num_results?: number;
        paging?: { current?: number; last?: number };
      };
      filters?: Array<{ name?: string; filter_items?: ToriFilterItem[] }>;
    };
  };
}

export class ToriClient {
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
      const cookies = extractChromeCookies("tori.fi", this.chromeProfile);
      this.cookieHeader = cookies.length > 0 ? cookiesToHeader(cookies) : null;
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
      throw new Error(`Tori.fi request failed: ${res.status} ${res.statusText}`);
    }
    return res.text();
  }

  /** Decode Tori's base64 React Query dehydrated state island. */
  private parseState(html: string): ToriStateQuery | null {
    for (const m of html.matchAll(
      /<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g
    )) {
      const b = m[1].trim();
      // Base64 of {"mutations":...} — the dehydrated state island
      if (b.startsWith("eyJtdXRhdGlvbnMi")) {
        try {
          const st = JSON.parse(Buffer.from(b, "base64").toString("utf8"));
          return (
            st?.queries?.find(
              (q: ToriStateQuery) => q.queryKey?.[0]?.scope === "search"
            ) ?? null
          );
        } catch {
          // try next island
        }
      }
    }
    return null;
  }

  private docToListing(doc: ToriDoc): ToriListing {
    const price = doc.price;
    return {
      id: doc.id ?? "",
      title: doc.heading ?? "(no title)",
      price:
        price && typeof price.amount === "number"
          ? `${price.amount} ${price.price_unit ?? "€"}`
          : "—",
      location: doc.location ?? "",
      imageUrl: doc.image?.url ?? "",
      imageUrls: doc.image_urls ?? [],
      postedDate: doc.timestamp
        ? new Date(doc.timestamp).toISOString().slice(0, 10)
        : "",
      url: doc.canonical_url ?? "",
      flags: doc.flags ?? [],
      labels: (doc.labels ?? [])
        .map((l) => l.text)
        .filter((t): t is string => !!t),
    };
  }

  async searchListings(params: ToriSearchParams): Promise<ToriSearchResult> {
    const qs = new URLSearchParams({ q: params.query });
    if (params.location) qs.set("location", params.location);
    if (params.minPrice !== undefined) qs.set("price_from", String(params.minPrice));
    if (params.maxPrice !== undefined) qs.set("price_to", String(params.maxPrice));
    if (params.sort) qs.set("sort", params.sort);
    if (params.category) qs.set("category", params.category);
    if (params.page && params.page > 1) qs.set("page", String(params.page));

    const html = await this.fetchHtml(`${SEARCH_URL}?${qs.toString()}`);
    const q = this.parseState(html);
    const data = q?.state?.data;
    const docs = data?.docs ?? [];

    return {
      listings: docs.slice(0, params.limit).map((d) => this.docToListing(d)),
      numResults: data?.metadata?.num_results ?? docs.length,
      currentPage: data?.metadata?.paging?.current ?? 1,
      lastPage: data?.metadata?.paging?.last ?? 1,
    };
  }

  async getListingDetail(listingId: string): Promise<ToriListingDetail> {
    const html = await this.fetchHtml(`${ITEM_URL}/${listingId}`);

    // JSON-LD Product block: name, description, image, price, condition, category
    const ldMatch = html.match(
      /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/
    );
    let ld: Record<string, any> = {};
    if (ldMatch) {
      try {
        ld = JSON.parse(ldMatch[1]);
      } catch {
        // fall through with empty ld
      }
    }

    const addrMatch = html.match(
      /data-testid="object-address"[^>]*>([^<]+)</
    );
    const sellerMatch = html.match(
      /href="(\/recommerce\/seller\/\d+)[^"]*"[^>]*>([^<]+)<\/a>/
    );

    // Gallery images: the page repeats each photo at several widths
    // (960w/1280w/1600w...). Keep only the largest variant per photo UUID.
    const imgRe = new RegExp(
      `https://img\\.tori\\.net/dynamic/([^"'\\s]+)/item/${listingId}/([^"'\\s]+)`,
      "g"
    );
    const bestByUuid = new Map<string, { url: string; width: number }>();
    for (const m of html.matchAll(imgRe)) {
      const width = parseInt(m[1], 10) || 0;
      const prev = bestByUuid.get(m[2]);
      if (!prev || width > prev.width) {
        bestByUuid.set(m[2], { url: m[0], width });
      }
    }
    const imageUrls = [...bestByUuid.values()].map((v) => v.url);

    const offers = ld.offers ?? {};
    const conditionRaw = ld.itemCondition ?? "";
    const categoryProp = (ld.additionalProperty ?? []).find(
      (p: { name?: string }) => p.name === "category"
    );

    return {
      id: listingId,
      title: ld.name ?? "(no title)",
      price:
        offers.price !== undefined
          ? `${offers.price} ${offers.priceCurrency === "EUR" ? "€" : offers.priceCurrency ?? ""}`.trim()
          : "—",
      location: addrMatch?.[1]?.trim() ?? "",
      imageUrl: imageUrls[0] ?? ld.image ?? "",
      imageUrls,
      postedDate: "",
      url: ld.url ?? `${ITEM_URL}/${listingId}`,
      flags: [],
      labels: [],
      description: ld.description ?? "",
      condition: CONDITION_LABELS[conditionRaw] ?? conditionRaw,
      category: categoryProp?.value ?? "",
      seller: {
        name: sellerMatch?.[2]?.trim() ?? "",
        profileUrl: sellerMatch
          ? `https://www.tori.fi${sellerMatch[1]}`
          : "",
      },
    };
  }

  /** Look up Tori region/city location codes from the search filter tree. */
  async searchLocation(query: string): Promise<ToriLocation[]> {
    const html = await this.fetchHtml(`${SEARCH_URL}?q=${encodeURIComponent(query)}`);
    const q = this.parseState(html);
    const locFilter = q?.state?.data?.filters?.find(
      (f) => f.name === "location"
    );

    const flat: ToriLocation[] = [];
    const walk = (items: ToriFilterItem[] | undefined) => {
      for (const it of items ?? []) {
        if (it.display_name && it.value) {
          flat.push({
            name: it.display_name,
            value: it.value,
            hits: it.hits ?? 0,
          });
        }
        walk(it.filter_items);
      }
    };
    walk(locFilter?.filter_items);

    const lq = query.toLowerCase();
    return flat.filter(
      (l) =>
        l.name.toLowerCase().includes(lq) ||
        l.value.toLowerCase().includes(lq)
    );
  }
}