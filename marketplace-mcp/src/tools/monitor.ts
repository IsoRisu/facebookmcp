import { z } from "zod";
import type { FacebookClient } from "../facebook/client.js";
import type { ToriClient } from "../tori/client.js";
import type { VintedClient } from "../vinted/client.js";
import type { SearchParams } from "../facebook/types.js";
import type { ToriSearchParams } from "../tori/types.js";
import type { VintedSearchParams } from "../vinted/types.js";
import type { MonitorSite } from "../storage/monitors.js";
import {
  addMonitor,
  loadMonitors,
  getMonitor,
  updateMonitorSeenIds,
  deleteMonitor,
} from "../storage/monitors.js";

export const monitorSearchSchema = {
  name: z.string().describe("Name for this saved search monitor"),
  site: z
    .enum(["facebook", "tori", "vinted"])
    .default("facebook")
    .describe("Which marketplace to monitor"),
  query: z.string().describe("Search query"),
  latitude: z.number().optional().describe("Facebook: latitude of search center"),
  longitude: z.number().optional().describe("Facebook: longitude of search center"),
  radius_km: z.number().default(50).describe("Facebook: search radius in km"),
  min_price: z.number().optional().describe("Min price filter"),
  max_price: z.number().optional().describe("Max price filter"),
  category: z.string().optional().describe("Category ID (facebook) or code (tori)"),
  location: z
    .string()
    .optional()
    .describe("Tori: region code from tori_search_location"),
  sort: z.string().optional().describe("Tori: PRICE_ASC or PRICE_DESC"),
  order: z
    .string()
    .optional()
    .describe("Vinted: relevance, price_low_to_high, price_high_to_low, newest_first"),
};

export const checkMonitorsSchema = {
  monitor_name: z
    .string()
    .optional()
    .describe("Check a specific monitor by name, or omit to check all"),
};

export const deleteMonitorSchema = {
  name: z.string().describe("Name of the monitor to delete"),
};

export const listMonitorsSchema = {};

export function createMonitorSearchHandler() {
  return async (args: {
    name: string;
    site: MonitorSite;
    query: string;
    latitude?: number;
    longitude?: number;
    radius_km: number;
    min_price?: number;
    max_price?: number;
    category?: string;
    location?: string;
    sort?: string;
    order?: string;
  }) => {
    try {
      let params: Record<string, unknown>;
      if (args.site === "facebook") {
        if (args.latitude === undefined || args.longitude === undefined) {
          throw new Error(
            "Facebook monitors require latitude and longitude. Use search_location to find them."
          );
        }
        params = {
          query: args.query,
          latitude: args.latitude,
          longitude: args.longitude,
          radiusKm: args.radius_km,
          minPrice: args.min_price,
          maxPrice: args.max_price,
          category: args.category,
          limit: 24,
        };
      } else if (args.site === "tori") {
        params = {
          query: args.query,
          location: args.location,
          minPrice: args.min_price,
          maxPrice: args.max_price,
          sort: args.sort,
          category: args.category,
          limit: 24,
        };
      } else {
        params = {
          query: args.query,
          minPrice: args.min_price,
          maxPrice: args.max_price,
          order: args.order,
          limit: 24,
        };
      }

      const monitor = addMonitor(args.name, args.site, params);

      return {
        content: [
          {
            type: "text" as const,
            text: `Monitor "${monitor.name}" saved (${args.site}).\nID: ${monitor.id}\nQuery: "${args.query}"\nUse check_monitors to check for new listings.`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  };
}

export function createCheckMonitorsHandler(clients: {
  facebook: FacebookClient;
  tori: ToriClient;
  vinted: VintedClient;
}) {
  return async (args: { monitor_name?: string }) => {
    try {
      const monitors = args.monitor_name
        ? [getMonitor(args.monitor_name)].filter(Boolean)
        : loadMonitors();

      if (monitors.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: args.monitor_name
                ? `Monitor "${args.monitor_name}" not found.`
                : "No monitors saved. Use monitor_search to create one.",
            },
          ],
        };
      }

      const results: string[] = [];

      for (const monitor of monitors) {
        if (!monitor) continue;

        const searchResult =
          monitor.site === "tori"
            ? await clients.tori.searchListings(
                monitor.params as unknown as ToriSearchParams
              )
            : monitor.site === "vinted"
              ? await clients.vinted.searchListings(
                  monitor.params as unknown as VintedSearchParams
                )
              : await clients.facebook.searchListings(
                  monitor.params as unknown as SearchParams
                );
        const seen = new Set(monitor.seenIds);
        const newListings = searchResult.listings.filter(
          (l) => !seen.has(l.id)
        );

        if (newListings.length > 0) {
          updateMonitorSeenIds(
            monitor.name,
            newListings.map((l) => l.id)
          );

          // One compact line per listing: title, price, location, URL.
          const listingSummary = newListings
            .map((l, i) => {
              const loc = "location" in l ? (l.location as string) : "";
              return `  ${i + 1}. ${l.title} — ${l.price}${loc ? ` | ${loc}` : ""} | ${l.url}`;
            })
            .join("\n");

          results.push(
            `### ${monitor.name} — ${newListings.length} new listing(s)\n${listingSummary}`
          );
        } else {
          updateMonitorSeenIds(monitor.name, []);
          results.push(`### ${monitor.name} — no new listings`);
        }
      }

      return {
        content: [{ type: "text" as const, text: results.join("\n\n---\n\n") }],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error checking monitors: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  };
}

export function createDeleteMonitorHandler() {
  return async (args: { name: string }) => {
    const deleted = deleteMonitor(args.name);
    return {
      content: [
        {
          type: "text" as const,
          text: deleted
            ? `Monitor "${args.name}" deleted.`
            : `Monitor "${args.name}" not found.`,
        },
      ],
    };
  };
}

export function createListMonitorsHandler() {
  return async () => {
    const monitors = loadMonitors();
    if (monitors.length === 0) {
      return {
        content: [
          {
            type: "text" as const,
            text: "No monitors saved. Use monitor_search to create one.",
          },
        ],
      };
    }

    const list = monitors
      .map(
        (m) =>
          `- **${m.name}** — "${m.params.query}" (${m.site})\n  Created: ${m.createdAt}${m.lastChecked ? ` | Last checked: ${m.lastChecked}` : ""}\n  Seen: ${m.seenIds.length} listings`
      )
      .join("\n\n");

    return {
      content: [{ type: "text" as const, text: `## Saved Monitors\n\n${list}` }],
    };
  };
}
