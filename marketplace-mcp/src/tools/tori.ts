import { z } from "zod";
import type { ToriClient } from "../tori/client.js";

export const toriSearchSchema = {
  query: z.string().describe("Search query in Finnish (e.g. 'laskin', 'pyörä')"),
  location: z
    .string()
    .optional()
    .describe(
      "Region code from tori_search_location (e.g. '0.100018' for Uusimaa)"
    ),
  min_price: z.number().optional().describe("Minimum price in euros"),
  max_price: z.number().optional().describe("Maximum price in euros"),
  sort: z
    .string()
    .optional()
    .describe("Sort order: 'PRICE_ASC', 'PRICE_DESC', or omit for relevance"),
  category: z
    .string()
    .optional()
    .describe(
      "Category code from tori_search_location output (e.g. '0.93' for Elektroniikka)"
    ),
  limit: z.number().default(20).describe("Max number of results (default: 20)"),
};

export function createToriSearchHandler(client: ToriClient) {
  return async (args: {
    query: string;
    location?: string;
    min_price?: number;
    max_price?: number;
    sort?: string;
    category?: string;
    limit: number;
  }) => {
    try {
      const result = await client.searchListings({
        query: args.query,
        location: args.location,
        minPrice: args.min_price,
        maxPrice: args.max_price,
        sort: args.sort,
        category: args.category,
        limit: args.limit,
      });

      if (result.listings.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: `No Tori.fi listings found for "${args.query}".`,
            },
          ],
        };
      }

      // One compact line per listing: title, price, location, date, labels, URL.
      const summary = result.listings
        .map(
          (l, i) =>
            `${i + 1}. ${l.title} — ${l.price} | ${l.location} | ${l.postedDate}${l.labels.length ? " | " + l.labels.join(", ") : ""} | ${l.url}`
        )
        .join("\n");

      const text = `Found ${result.numResults} Tori.fi listings for "${args.query}" (showing ${result.listings.length}, page ${result.currentPage}/${result.lastPage}):\n${summary}`;

      return { content: [{ type: "text" as const, text }] };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error searching Tori.fi: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  };
}

export const toriListingSchema = {
  listing_id: z.string().describe("Tori.fi listing ID (the number in the item URL)"),
};

export function createToriListingHandler(client: ToriClient) {
  return async (args: { listing_id: string }) => {
    try {
      const listing = await client.getListingDetail(args.listing_id);

      const parts = [
        `# ${listing.title}`,
        "",
        `**Price:** ${listing.price}`,
        listing.condition ? `**Condition:** ${listing.condition}` : null,
        listing.category ? `**Category:** ${listing.category}` : null,
        `**Location:** ${listing.location}`,
        "",
        listing.description ? `## Description\n${listing.description}` : null,
        "",
        listing.seller.name
          ? `**Seller:** ${listing.seller.name}${listing.seller.profileUrl ? ` (${listing.seller.profileUrl})` : ""}`
          : null,
        "",
        listing.imageUrls.length > 0
          ? `**Images:** ${listing.imageUrls.length} photo(s)\n${listing.imageUrls.slice(0, 3).map((u, i) => `  ${i + 1}. ${u}`).join("\n")}${listing.imageUrls.length > 3 ? `\n  +${listing.imageUrls.length - 3} more` : ""}`
          : null,
        "",
        `🔗 ${listing.url}`,
      ]
        .filter(Boolean)
        .join("\n");

      return { content: [{ type: "text" as const, text: parts }] };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error fetching Tori.fi listing: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  };
}

export const toriLocationSchema = {
  query: z.string().describe("Region or city name (e.g. 'Uusimaa', 'Helsinki')"),
};

export function createToriLocationHandler(client: ToriClient) {
  return async (args: { query: string }) => {
    try {
      const results = await client.searchLocation(args.query);

      if (results.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: `No Tori.fi locations found for "${args.query}".`,
            },
          ],
        };
      }

      const lines = results
        .slice(0, 25)
        .map((r) => `- **${r.name}** — code: \`${r.value}\``);

      return {
        content: [
          {
            type: "text" as const,
            text: `Tori.fi locations matching "${args.query}":\n\n${lines.join("\n")}\n\nUse a code with tori_search_listings (location parameter).`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error searching Tori.fi locations: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  };
}