import type {
  MarketplaceListing,
  MarketplaceListingDetail,
  SearchResult,
} from "./types.js";

export function parseSearchResponse(data: unknown): SearchResult {
  try {
    const root = data as any;
    const feedUnits =
      root?.data?.marketplace_search?.feed_units ??
      root?.data?.marketplace_search?.feed_units;

    if (!feedUnits) {
      return { listings: [], hasNextPage: false, endCursor: null };
    }

    const edges = feedUnits.edges ?? [];
    const pageInfo = feedUnits.page_info ?? {};

    const listings: MarketplaceListing[] = edges
      .map((edge: any) => {
        const listing = edge?.node?.listing;
        if (!listing) return null;

        return {
          id: listing.id ?? "",
          title: listing.marketplace_listing_title ?? "",
          price:
            listing.listing_price?.formatted_amount ??
            listing.listing_price?.amount ??
            "N/A",
          location:
            listing.location?.reverse_geocode?.city_page?.display_name ??
            listing.location?.reverse_geocode?.city ??
            "Unknown",
          imageUrl: listing.primary_listing_photo?.image?.uri ?? "",
          sellerName: listing.marketplace_listing_seller?.name ?? "Unknown",
          postedDate: listing.creation_time
            ? new Date(listing.creation_time * 1000).toISOString()
            : "",
          url: `https://www.facebook.com/marketplace/item/${listing.id}/`,
          isPending: listing.is_pending ?? false,
        };
      })
      .filter(Boolean) as MarketplaceListing[];

    return {
      listings,
      hasNextPage: pageInfo.has_next_page ?? false,
      endCursor: pageInfo.end_cursor ?? null,
    };
  } catch {
    return { listings: [], hasNextPage: false, endCursor: null };
  }
}

export function parseListingDetailFromPage(
  html: string,
  listingId: string
): MarketplaceListingDetail {
  const detail: MarketplaceListingDetail = {
    id: listingId,
    title: "",
    description: "",
    price: "",
    location: "",
    imageUrl: "",
    images: [],
    sellerName: "",
    postedDate: "",
    url: `https://www.facebook.com/marketplace/item/${listingId}/`,
    isPending: false,
    condition: "",
    seller: { name: "", profileUrl: "" },
  };

  // Anchor: redacted_description is unique to the main listing object.
  // Search from that position forward to avoid matching related listings.
  const anchorIdx = html.indexOf('"redacted_description"');
  const region = anchorIdx >= 0 ? html.slice(anchorIdx) : html;

  // Title: embedded JSON field (og:title meta tag no longer present)
  const titleMatch = region.match(
    /"marketplace_listing_title"\s*:\s*"((?:[^"\\]|\\.)*)"/
  );
  if (titleMatch) detail.title = decodeJsonString(titleMatch[1]);

  // Fallback: <title> tag ("Marketplace – HP Laptop 14-dq0052dx")
  if (!detail.title) {
    const tagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/);
    if (tagMatch) {
      const raw = decodeHtmlEntities(tagMatch[1]);
      detail.title = raw.replace(/^Marketplace\s*[–-]\s*/, "");
    }
  }

  // Description: redacted_description.text
  const descMatch = region.match(
    /"redacted_description"\s*:\s*\{[^}]*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/
  );
  if (descMatch) detail.description = decodeJsonString(descMatch[1]);

  // Price: listing_price.formatted_amount_zeros_stripped (e.g. "$135")
  const priceMatch = region.match(
    /"listing_price"\s*:\s*\{[^}]*"formatted_amount_zeros_stripped"\s*:\s*"([^"]+)"/
  );
  if (priceMatch) {
    detail.price = priceMatch[1];
  } else {
    const amountMatch = region.match(
      /"listing_price"\s*:\s*\{[^}]*"amount"\s*:\s*"([^"]+)"/
    );
    if (amountMatch) detail.price = amountMatch[1];
  }

  // Condition: attribute_data[].label where attribute_name is "Condition"
  const condMatch = region.match(
    /"attribute_data"\s*:\s*\[\s*\{\s*"attribute_name"\s*:\s*"Condition"\s*,\s*"value"\s*:\s*"[^"]*"\s*,\s*"label"\s*:\s*"((?:[^"\\]|\\.)*)"/
  );
  if (condMatch) detail.condition = decodeJsonString(condMatch[1]);

  // Seller name
  const sellerMatch = region.match(
    /"marketplace_listing_seller"\s*:\s*\{[^}]*"name"\s*:\s*"((?:[^"\\]|\\.)*)"/
  );
  if (sellerMatch) {
    detail.sellerName = decodeJsonString(sellerMatch[1]);
    detail.seller.name = detail.sellerName;
  }

  // Location: location_text.text (e.g. "Mt Vernon, NY")
  const locMatch = region.match(
    /"location_text"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/
  );
  if (locMatch) detail.location = decodeJsonString(locMatch[1]);

  // Creation time → ISO date
  const timeMatch = region.match(/"creation_time"\s*:\s*(\d+)/);
  if (timeMatch) {
    detail.postedDate = new Date(parseInt(timeMatch[1], 10) * 1000).toISOString();
  }

  // Photos: scope to listing_photos near the main listing anchor.
  // Dedupe by URL path — the same photo appears at multiple sizes
  // (differing only in query params like ctp=s40x40).
  const photoStart = Math.max(0, anchorIdx - 500_000);
  const photoRegion = html.slice(photoStart);
  const uriRe = /"uri"\s*:\s*"([^"]*scontent[^"]*?\.jpg[^"]*)"/g;
  const seenPaths = new Set<string>();
  let m;
  while ((m = uriRe.exec(photoRegion)) !== null) {
    const url = m[1].replace(/\\\//g, "/");
    const key = url.split("?")[0];
    if (!seenPaths.has(key)) {
      seenPaths.add(key);
      detail.images.push(url);
    }
  }
  if (detail.images.length > 0) {
    detail.imageUrl = detail.images[0];
  }

  return detail;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'");
}

function decodeJsonString(str: string): string {
  return str
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\\//g, "/")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\");
}
