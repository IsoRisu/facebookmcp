import { test } from "node:test";
import assert from "node:assert/strict";
import { VintedClient } from "../src/vinted/client.js";
import { makeFakeUserDataDir, withUserDataDir } from "./helpers.js";

function stubFetch(html: string, seen: string[]) {
  (globalThis as any).fetch = async (url: string) => {
    seen.push(url);
    return { ok: true, status: 200, statusText: "OK", text: async () => html };
  };
}

test("searchListings parses the SSR item grid (Finnish labels)", async () => {
  const html = `
    <img src="https://images.vinted.net/a.jpg"
         alt="Näkkikeppi, tuotemerkki: Marimekko, kunto: Uusi, 12 €"
         data-testid="product-item-id-123--image--img">
    <a href="/item/123-nakkikeppi" data-testid="product-item-id-123--overlay-link">x</a>`;
  const seen: string[] = [];
  stubFetch(html, seen);

  const client = new VintedClient();
  const result = await client.searchListings({ query: "nakkikeppi", limit: 20 });

  assert.equal(result.listings.length, 1);
  const listing = result.listings[0];
  assert.equal(listing.id, "123");
  assert.equal(listing.title, "Näkkikeppi");
  assert.equal(listing.brand, "Marimekko");
  assert.equal(listing.condition, "Uusi");
  assert.equal(listing.price, "12 €");
  assert.equal(listing.imageUrl, "https://images.vinted.net/a.jpg");
  assert.equal(listing.url, "https://www.vinted.fi/item/123-nakkikeppi");
  assert.equal(result.totalOnPage, 1);

  const url = new URL(seen[0]);
  assert.equal(url.origin + url.pathname, "https://www.vinted.fi/catalog");
  assert.equal(url.searchParams.get("search_text"), "nakkikeppi");
});

test("searchListings accepts English locale labels", async () => {
  const html = `
    <img src="https://images.vinted.net/b.jpg"
         alt="Jacket, brand: Nike, condition: Good, 20 €"
         data-testid="product-item-id-456--image--img">
    <a href="https://www.vinted.fi/item/456-jacket" data-testid="product-item-id-456--overlay-link">x</a>`;
  stubFetch(html, []);

  const client = new VintedClient();
  const result = await client.searchListings({ query: "jacket", limit: 20 });
  const listing = result.listings[0];
  assert.equal(listing.title, "Jacket");
  assert.equal(listing.brand, "Nike");
  assert.equal(listing.condition, "Good");
  assert.equal(listing.price, "20 €");
  // Absolute hrefs are kept as-is
  assert.equal(listing.url, "https://www.vinted.fi/item/456-jacket");
});

test("searchListings honors limit and price/order params", async () => {
  const imgs = Array.from({ length: 5 }, (_, i) => `
    <img src="u${i}" alt="Item ${i}, tuotemerkki: B, kunto: Uusi, ${i} €"
         data-testid="product-item-id-${i}--image--img">
    <a href="/item/${i}" data-testid="product-item-id-${i}--overlay-link">x</a>`).join("");
  const seen: string[] = [];
  stubFetch(imgs, seen);

  const client = new VintedClient();
  const result = await client.searchListings({
    query: "q",
    minPrice: 1,
    maxPrice: 9,
    order: "price_low_to_high",
    limit: 2,
  });
  assert.equal(result.listings.length, 2);
  const url = new URL(seen[0]);
  assert.equal(url.searchParams.get("price_from"), "1");
  assert.equal(url.searchParams.get("price_to"), "9");
  assert.equal(url.searchParams.get("order"), "price_low_to_high");
});

test("parseAlt falls back to raw text when labels are missing", () => {
  const client = new VintedClient();
  const parsed = (client as any).parseAlt("Weird &quot;alt&quot; text without labels");
  assert.equal(parsed.title, 'Weird "alt" text without labels');
  assert.equal(parsed.brand, "");
  assert.equal(parsed.price, "");
});

test("loadCookies filters out the session-refresh auth tokens", (t) => {
  withUserDataDir(
    t,
    makeFakeUserDataDir(
      [
        ["access_token_web", "tok"],
        ["refresh_token_web", "rtok"],
        ["session_id", "keep-me"],
      ],
      ".vinted.fi"
    )
  );

  const client = new VintedClient();
  const header = (client as any).loadCookies();
  assert.ok(header);
  assert.match(header, /session_id=keep-me/);
  assert.doesNotMatch(header, /access_token_web/);
  assert.doesNotMatch(header, /refresh_token_web/);
});

test("getListingDetail parses title, price, description, and seller", async () => {
  const html = `
    <html><head>
      <meta name="description" content="Näkkikeppi - Hyvässä kunnossa, käytetty kerran.">
    </head><body>
      <h1>Näkkikeppi</h1>
      <a href="/member/12345">Jane Doe</a>
      <img src="https://images.vinted.net/main.jpg" data-testid="item-show-image">
      <div data-testid="item-price"><p>12 €</p></div>
      <p>Tuotemerkki Marimekko Kunto Hyvä Ladattu 1.6.2025</p>
    </body></html>`;
  stubFetch(html, []);

  const client = new VintedClient();
  const detail = await client.getListingDetail("777");

  assert.equal(detail.id, "777");
  assert.equal(detail.title, "Näkkikeppi");
  assert.equal(detail.price, "12 €");
  assert.equal(detail.description, "Hyvässä kunnossa, käytetty kerran.");
  assert.equal(detail.brand, "Marimekko");
  assert.equal(detail.condition, "Hyvä");
  assert.equal(detail.postedDate, "1.6.2025");
  assert.equal(detail.imageUrl, "https://images.vinted.net/main.jpg");
  assert.equal(detail.seller.name, "Jane Doe");
  assert.equal(detail.seller.profileUrl, "https://www.vinted.fi/member/12345");
  assert.equal(detail.url, "https://www.vinted.fi/items/777");
});
