#!/usr/bin/env node

import { createRequire } from "node:module";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { FacebookClient } from "./facebook/client.js";
import { ToriClient } from "./tori/client.js";
import { VintedClient } from "./vinted/client.js";
import { searchListingsSchema, createSearchHandler } from "./tools/search.js";
import { getListingSchema, createListingHandler } from "./tools/listing.js";
import {
  searchLocationSchema,
  createLocationHandler,
} from "./tools/location.js";
import {
  toriSearchSchema,
  createToriSearchHandler,
  toriListingSchema,
  createToriListingHandler,
  toriLocationSchema,
  createToriLocationHandler,
} from "./tools/tori.js";
import {
  vintedSearchSchema,
  createVintedSearchHandler,
  vintedListingSchema,
  createVintedListingHandler,
} from "./tools/vinted.js";
import {
  monitorSearchSchema,
  checkMonitorsSchema,
  deleteMonitorSchema,
  listMonitorsSchema,
  createMonitorSearchHandler,
  createCheckMonitorsHandler,
  createDeleteMonitorHandler,
  createListMonitorsHandler,
} from "./tools/monitor.js";

// Single source of truth for the version: package.json. Works from both
// dist/index.js and src/index.ts (same directory depth).
const pkgRequire = createRequire(import.meta.url);
const { version } = pkgRequire("../package.json") as { version: string };

const clientOptions = {
  maxRequestsPerMinute: 3,
  chromeProfile: process.env.CHROME_PROFILE ?? "Default",
};

const client = new FacebookClient(clientOptions);
const toriClient = new ToriClient(clientOptions);
const vintedClient = new VintedClient(clientOptions);

const server = new McpServer({
  name: "marketplace",
  version,
});

// --- Facebook Marketplace tools ---

server.tool(
  "search_listings",
  "Search Facebook Marketplace listings by query, location, and filters",
  searchListingsSchema,
  createSearchHandler(client)
);

server.tool(
  "get_listing",
  "Get full details for a specific Facebook Marketplace listing",
  getListingSchema,
  createListingHandler(client)
);

server.tool(
  "search_location",
  "Look up a city/town name to get coordinates for use with search_listings",
  searchLocationSchema,
  createLocationHandler(client)
);

// --- Tori.fi tools ---

server.tool(
  "tori_search_listings",
  "Search Tori.fi listings by query, location, and filters",
  toriSearchSchema,
  createToriSearchHandler(toriClient)
);

server.tool(
  "tori_get_listing",
  "Get full details for a specific Tori.fi listing",
  toriListingSchema,
  createToriListingHandler(toriClient)
);

server.tool(
  "tori_search_location",
  "Look up a Finnish region/city to get a Tori.fi location code for use with tori_search_listings",
  toriLocationSchema,
  createToriLocationHandler(toriClient)
);

// --- Vinted.fi tools ---

server.tool(
  "vinted_search_listings",
  "Search Vinted.fi listings by query, price, and sort order",
  vintedSearchSchema,
  createVintedSearchHandler(vintedClient)
);

server.tool(
  "vinted_get_listing",
  "Get full details for a specific Vinted.fi listing",
  vintedListingSchema,
  createVintedListingHandler(vintedClient)
);

// --- Monitors (shared across sites) ---

server.tool(
  "monitor_search",
  "Save a search query as a monitor to track new listings over time (facebook, tori, or vinted)",
  monitorSearchSchema,
  createMonitorSearchHandler()
);

server.tool(
  "check_monitors",
  "Check saved monitors for new listings since last check",
  checkMonitorsSchema,
  createCheckMonitorsHandler({
    facebook: client,
    tori: toriClient,
    vinted: vintedClient,
  })
);

server.tool(
  "delete_monitor",
  "Delete a saved search monitor",
  deleteMonitorSchema,
  createDeleteMonitorHandler()
);

server.tool(
  "list_monitors",
  "List all saved search monitors",
  listMonitorsSchema,
  createListMonitorsHandler()
);

// Start the server
const transport = new StdioServerTransport();
await server.connect(transport);