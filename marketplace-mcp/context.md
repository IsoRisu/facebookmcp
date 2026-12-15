# Marketplace MCP Server — Context

## Architecture
Three marketplaces in one MCP server (no browser at runtime):
- **Facebook** — direct GraphQL API replay (`/api/graphql/` with `doc_id` + session cookies from Chrome/Edge)
- **Tori.fi** — SSR HTML parsing: search results come from a base64-encoded React Query dehydrated-state island (`<script type="application/json">` starting `eyJtdXRhdGlvbnMi`); item details from JSON-LD + `data-testid="object-address"` + seller-link regex
- **Vinted.fi** — SSR HTML parsing: item grid via stable `data-testid` attributes (`product-item-id-{id}--image--img` / `--overlay-link`); item alt text carries title/brand/condition/price

All three share `src/auth.ts` cookie extraction (domain-parameterized), `src/utils/rate-limit.ts`, and `src/utils/user-agent.ts` (platform-aware browser UA). Tori and Vinted additionally share `src/utils/fetch-html.ts` (identical browser headers + fetch/error pattern) and `src/utils/lazy-cookies.ts` (load-once cookie header, null on failure — SSR sites render without login).

## Key Files
- `src/index.ts` — MCP server entry point (stdio transport), registers all tools
- `src/facebook/client.ts` — GraphQL HTTP client, session management, token extraction
- `src/auth.ts` — Chrome/Edge cookie extraction shared by all three clients (SQLite + platform key decrypt: Keychain on macOS, DPAPI on Windows)
- `src/facebook/queries.ts` — Known `doc_id` values for Marketplace GraphQL operations
- `src/facebook/parser.ts` — Response normalization for search results and listing details
- `src/tori/client.ts` — Tori.fi fetch/parse client (search, listing detail, location codes)
- `src/vinted/client.ts` — Vinted.fi fetch/parse client (search, listing detail)
- `src/tools/` — MCP tool handlers (search, listing, location, tori, vinted, monitor)
- `src/storage/monitors.ts` — JSON file persistence for saved search monitors (`~/.marketplace-mcp/`, overridable with `MONITORS_DIR`; falls back to the legacy `~/.fb-marketplace/`); monitors carry a `site` field ("facebook" | "tori" | "vinted"), old monitors migrate to facebook
- `scripts/capture-queries.ts` — Playwright-based script to discover new GraphQL doc_ids
- `tests/` — Node test-runner suite (`npm test`): parsers, auth, rate limiter, monitor storage, and fetch-stubbed client integration tests for all three sites

## Fragility Points
- `doc_id` values change when Facebook deploys (use capture-queries script to update)
- `fb_dtsg` token rotates per session (auto-refreshed on auth errors)
- Facebook DOM structure changes affect listing detail parsing
- Rate limiting: 3 req/min default to avoid detection
- **Vinted cookie trap**: sending the logged-in auth cookies (`access_token_web`/`refresh_token_web`) makes Vinted serve a client-side `session-refresh` loader page instead of the SSR catalog — `VintedClient.loadCookies` filters those two out
- **Vinted locale labels**: item alt text and detail-page labels are localized (Finnish `tuotemerkki:`/`kunto:`/`Ladattu` vs English `brand:`/`condition:`/`Uploaded`) — parsers accept both
- **Tori state island**: search results live in a base64 React Query dehydrated state inside `<script type="application/json">`; if Tori changes the island format, `parseState` breaks
- **Facebook ignores `count`**: the GraphQL `count` variable doesn't reliably cap results — `searchListings` slices client-side to enforce the documented `limit`
- **Tori image variants**: each gallery photo appears at multiple widths (960w/1280w/1600w); detail parsing keeps only the largest variant per photo UUID

## Dependencies
- `@modelcontextprotocol/sdk` — MCP server framework
- `better-sqlite3` — Chrome cookie DB access
- `zod` — Tool schema validation

## Cookie Encryption (macOS Chrome)
- AES-128-CBC, PBKDF2 with SHA-1, salt="saltysalt", 1003 iterations
- Key from Keychain: `security find-generic-password -w -s "Chrome Safe Storage" -a "Chrome"`
- IV: 16 space characters, encrypted values prefixed with "v10"

## Cookie Encryption (Windows Chrome/Edge)
- AES key lives in `Local State` → `os_crypt.encrypted_key` (base64 of "DPAPI" + CryptProtectData blob)
- Decrypted via PowerShell `ProtectedData::Unprotect` → 32-byte key
- Cookie values: "v10" prefix + 12-byte nonce + AES-256-GCM ciphertext + 16-byte tag
- Legacy Chrome encrypted each value with DPAPI directly ("DPAPI" prefix) — batch-decrypted via PowerShell
- User-data dirs searched in order: `Google\Chrome\User Data`, `Google\Chrome for Testing\User Data`, `Microsoft\Edge\User Data` (override with `CHROME_USER_DATA`)
