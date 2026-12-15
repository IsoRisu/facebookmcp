import { z } from "zod";
import type { VintedClient } from "../vinted/client.js";

export const vintedSearchSchema = {
  query: z.string().describe("Search query (e.g. 'laptop', 'lenovo ThinkPad')"),
  min_price: z.number().optional().describe("Minimum price in euros"),
  max_price: z.number().optional().describe("Maximum price in euros"),
  order: z
    .string()
    .optional()
    .describe(
      "Sort order: 'relevance', 'price_low_to_high', 'price_high_to_low', or 'newest_first'"
    ),
  limit: z.number().default(20).describe("Max number of results (default: 20)"),
  page: z.number().optional().describe("Page number for pagination (default: 1)"),
};

export function createVintedSearchHandler(client: VintedClient) {
  return async (args: {
    query: string;
    min_price?: number;
    max_price?: number;
    order?: string;
    limit: number;
    page?: number;
  }) => {
    try {
      const result = await client.searchListings({
        query: args.query,
        minPrice: args.min_price,
        maxPrice: args.max_price,
        order: args.order,
        limit: args.limit,
        page: args.page,
      });

      if (result.listings.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: `No Vinted.fi listings found for "${args.query}".`,
            },
          ],
        };
      }

      // One compact line per listing: title, price, brand, condition, URL.
      const summary = result.listings
        .map(
          (l, i) =>
            `${i + 1}. ${l.title} — ${l.price}${l.brand ? ` | ${l.brand}` : ""}${l.condition ? ` | ${l.condition}` : ""} | ${l.url}`
        )
        .join("\n");

      const text = `Found ${result.totalOnPage} Vinted.fi listings for "${args.query}" (showing ${result.listings.length}${args.page ? `, page ${args.page}` : ""}):\n${summary}`;

      return { content: [{ type: "text" as const, text }] };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error searching Vinted.fi: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  };
}

export const vintedListingSchema = {
  listing_id: z.string().describe("Vinted.fi item ID (the number in the item URL)"),
};

export function createVintedListingHandler(client: VintedClient) {
  return async (args: { listing_id: string }) => {
    try {
      const listing = await client.getListingDetail(args.listing_id);

      const parts = [
        `# ${listing.title}`,
        "",
        `**Price:** ${listing.price}`,
        listing.condition ? `**Condition:** ${listing.condition}` : null,
        listing.brand ? `**Brand:** ${listing.brand}` : null,
        listing.postedDate ? `**Posted:** ${listing.postedDate}` : null,
        "",
        listing.description ? `## Description\n${listing.description}` : null,
        "",
        listing.seller.name
          ? `**Seller:** ${listing.seller.name}${listing.seller.profileUrl ? ` (${listing.seller.profileUrl})` : ""}`
          : null,
        listing.imageUrl ? `\n**Image:** ${listing.imageUrl}` : null,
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
            text: `Error fetching Vinted.fi listing: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  };
}