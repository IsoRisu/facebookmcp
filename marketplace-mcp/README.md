# Marketplace MCP Server (Facebook + Tori.fi + Vinted.fi)

[![CI](https://github.com/IsoRisu/facebookmcp/actions/workflows/ci.yml/badge.svg)](https://github.com/IsoRisu/facebookmcp/actions/workflows/ci.yml)

An MCP server that provides access to three Finnish-market marketplaces: Facebook Marketplace (direct GraphQL API), Tori.fi, and Vinted.fi (SSR HTML parsing). No browser automation at runtime — cookies are read from Chrome and requests are made directly.

## How It Works

Facebook's web client makes all Marketplace requests as `POST /api/graphql/` with a `doc_id` (query hash) and `variables`. This server replays those requests using your existing Facebook session cookies from Chrome.

**Think of it like [pypush](https://github.com/JJTech0130/pypush) for iMessage — direct protocol, no browser.**

## Prerequisites

- **macOS, Windows, or Linux** (cookie extraction uses the platform key store: Keychain on macOS, DPAPI on Windows)
- **Google Chrome** — or **Edge** on Windows — with active logins for facebook.com, tori.fi, and vinted.fi (cookies are read from the browser's cookie DB; Tori/Vinted work without a login too)
- **Node.js** 20+

## Installation

```bash
git clone <this-repo>
cd marketplace-mcp
npm install
npm run build
npm test
```

## Setup with your MCP client (Claude Code, Qwen Code, …)

```bash
claude mcp add marketplace -- node /path/to/marketplace-mcp/dist/index.js
```

Or add to your client config manually:

```json
{
  "mcpServers": {
    "marketplace": {
      "command": "node",
      "args": ["/path/to/marketplace-mcp/dist/index.js"],
      "env": {
        "CHROME_PROFILE": "Default"
      }
    }
  }
}
```

## Tools

### `search_listings`
Search Marketplace by query, location, and filters.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | yes | Search term |
| `latitude` | number | yes | Latitude of search center |
| `longitude` | number | yes | Longitude of search center |
| `radius_km` | number | no | Search radius (default: 50) |
| `min_price` | number | no | Min price (local currency) |
| `max_price` | number | no | Max price (local currency) |
| `category` | string | no | Category ID |
| `limit` | number | no | Max results (default: 20) |

### `get_listing`
Get full details for a specific listing.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `listing_id` | string | yes | Marketplace listing ID |

### `search_location`
Look up a city/town name to get coordinates for use with `search_listings`.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | yes | Location query (e.g. `Dedham MA`, `Boston`) |

### Tori.fi tools

Tori.fi is a Finnish general marketplace. Searches parse the server-rendered React Query state island from the search page HTML.

#### `tori_search_listings`
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | yes | Search term (Finnish) |
| `location` | string | no | Region code from `tori_search_location` (e.g. `0.100018`) |
| `min_price` / `max_price` | number | no | Price filters in euros |
| `sort` | string | no | `PRICE_ASC`, `PRICE_DESC`, or omit for relevance |
| `category` | string | no | Category code |
| `limit` | number | no | Max results (default: 20) |

#### `tori_get_listing`
Get full details (description, condition, seller, all gallery photos) for a listing ID.

#### `tori_search_location`
Look up a Finnish region/city name to get its Tori location code.

### Vinted.fi tools

Vinted.fi is a secondhand clothing/goods marketplace. Searches parse the SSR item grid (`data-testid` attributes).

#### `vinted_search_listings`
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | yes | Search term |
| `min_price` / `max_price` | number | no | Price filters in euros |
| `order` | string | no | `relevance`, `price_low_to_high`, `price_high_to_low`, `newest_first` |
| `limit` | number | no | Max results (default: 20) |
| `page` | number | no | Page number (default: 1) |

#### `vinted_get_listing`
Get full details (description, brand, condition, seller) for an item ID.

### `monitor_search`
Save a search as a monitor to track new listings over time. Works across all three sites.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `name` | string | yes | Monitor name |
| `site` | string | no | `facebook` (default), `tori`, or `vinted` |
| `query` | string | yes | Search term |
| `latitude` / `longitude` | number | facebook only | Search center |
| `radius_km` | number | no | Facebook radius (default: 50) |
| `location` | string | no | Tori region code |
| `sort` | string | no | Tori sort order |
| `order` | string | no | Vinted sort order |
| `min_price` / `max_price` | number | no | Price filters |

### `check_monitors`
Check monitors for new listings since last check.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `monitor_name` | string | no | Check specific monitor, or omit for all |

### `list_monitors`
List all saved monitors.

### `delete_monitor`
Delete a saved monitor.

## Configuration

| Env Variable | Default | Description |
|-------------|---------|-------------|
| `CHROME_PROFILE` | `Default` | Browser profile directory name |
| `CHROME_USER_DATA` | auto-detected | Browser user-data directory; skips the auto-detection order (Chrome → Chrome for Testing → Edge on Windows) |
| `MONITORS_DIR` | `~/.marketplace-mcp` | Where saved monitors are persisted (`monitors.json`). Monitors from before the project rename are still read from the legacy `~/.fb-marketplace/` location |

## Tests

```bash
npm test
```

Runs the suite in `tests/` with Node's built-in test runner (`node --test` + tsx):
parser unit tests, cookie extraction against a fake Chrome user-data dir,
rate limiter timing, monitor storage lifecycle (including the legacy fallback),
and fetch-stubbed integration tests for all three marketplace clients.

For a live end-to-end check against the real sites (needs `npm run build` first):

```bash
npm run smoke
```

## Updating GraphQL Queries

Facebook rotates their `doc_id` values on deploys. If searches stop working:

```bash
npx playwright install chromium   # one-time browser download
npm run capture-queries
```

This opens a browser, navigates Marketplace, and captures current query IDs. Update `src/facebook/queries.ts` with the new values.

## Rate Limiting

The server self-rate-limits to 3 requests/minute with random jitter to avoid detection. This means searches take a few seconds.

## Limitations

- **macOS, Windows, or Linux** for automatic cookie extraction (Windows uses DPAPI via PowerShell; Edge is supported as a fallback browser)
- **Requires Chrome or Edge** with an active Facebook session
- **Facebook ToS** — automating Facebook violates their Terms of Service
- **Fragile** — `doc_id` values change on Facebook deploys
- **Rate limited** — aggressive use may trigger CAPTCHAs or account flags
- **No write operations** — search/read only, no messaging or listing creation
