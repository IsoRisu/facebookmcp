import { test } from "node:test";
import assert from "node:assert/strict";
import { ToriClient } from "../src/tori/client.js";

function stateIsland(obj: unknown): string {
  const b64 = Buffer.from(JSON.stringify(obj)).toString("base64");
  return `<html><body><script type="application/json">${b64}</script></body></html>`;
}

function searchState(docs: unknown[], extra: Record<string, unknown> = {}) {
  return {
    mutations: [],
    queries: [
      {
        queryKey: [{ scope: "search" }],
        state: { data: { docs, metadata: { num_results: docs.length }, ...extra } },
      },
    ],
  };
}

function stubFetch(html: string, seen: string[]) {
  (globalThis as any).fetch = async (url: string) => {
    seen.push(url);
    return { ok: true, status: 200, statusText: "OK", text: async () => html };
  };
}

test("searchListings parses the dehydrated state island and maps docs", async () => {
  const doc = {
    id: "abc",
    heading: "Pyörä",
    location: "Helsinki",
    image: { url: "https://img.tori.net/x.jpg" },
    image_urls: ["https://img.tori.net/x.jpg"],
    timestamp: 1_735_689_600_000,
    canonical_url: "https://www.tori.fi/item/abc",
    price: { amount: 50, price_unit: "€" },
    flags: ["verified"],
    labels: [{ text: "Huomistoimi" }, {}],
  };
  const seen: string[] = [];
  stubFetch(stateIsland(searchState([doc])), seen);

  const client = new ToriClient();
  const result = await client.searchListings({ query: "pyörä", limit: 20 });

  assert.equal(result.listings.length, 1);
  const listing = result.listings[0];
  assert.equal(listing.id, "abc");
  assert.equal(listing.title, "Pyörä");
  assert.equal(listing.price, "50 €");
  assert.equal(listing.location, "Helsinki");
  assert.equal(listing.postedDate, "2025-01-01");
  assert.equal(listing.url, "https://www.tori.fi/item/abc");
  assert.deepEqual(listing.flags, ["verified"]);
  assert.deepEqual(listing.labels, ["Huomistoimi"]); // empty label text dropped
  assert.equal(result.numResults, 1);
  const url = new URL(seen[0]);
  assert.equal(url.origin + url.pathname, "https://www.tori.fi/recommerce/forsale/search");
  assert.equal(url.searchParams.get("q"), "pyörä");
});

test("searchListings builds query params and honors limit", async () => {
  const docs = Array.from({ length: 5 }, (_, i) => ({ id: String(i), heading: `t${i}` }));
  const seen: string[] = [];
  stubFetch(stateIsland(searchState(docs)), seen);

  const client = new ToriClient();
  const result = await client.searchListings({
    query: "kenkä",
    location: "0.100018",
    minPrice: 5,
    maxPrice: 100,
    sort: "PRICE_ASC",
    page: 2,
    limit: 2,
  });

  assert.equal(result.listings.length, 2); // limit slices docs
  const url = new URL(seen[0]);
  assert.equal(url.searchParams.get("q"), "kenkä");
  assert.equal(url.searchParams.get("location"), "0.100018");
  assert.equal(url.searchParams.get("price_from"), "5");
  assert.equal(url.searchParams.get("price_to"), "100");
  assert.equal(url.searchParams.get("sort"), "PRICE_ASC");
  assert.equal(url.searchParams.get("page"), "2");
});

test("searchListings handles a page with no state island", async () => {
  stubFetch("<html><body>nothing here</body></html>", []);
  const client = new ToriClient();
  const result = await client.searchListings({ query: "x", limit: 20 });
  assert.deepEqual(result.listings, []);
  assert.equal(result.currentPage, 1);
});

test("searchLocation flattens nested filters and matches the query", async () => {
  const state = searchState([], {
    filters: [
      {
        name: "location",
        filter_items: [
          {
            display_name: "Uusimaa",
            value: "0.100001",
            hits: 5,
            filter_items: [
              { display_name: "Helsinki", value: "0.9990", hits: 2 },
            ],
          },
        ],
      },
      { name: "condition", filter_items: [{ display_name: "Uusi", value: "new" }] },
    ],
  });
  stubFetch(stateIsland(state), []);

  const client = new ToriClient();
  const uusimaa = await client.searchLocation("uu");
  assert.equal(uusimaa.length, 1);
  assert.equal(uusimaa[0].name, "Uusimaa");
  assert.equal(uusimaa[0].value, "0.100001");
  assert.equal(uusimaa[0].hits, 5);

  const helsinki = await client.searchLocation("helsinki");
  assert.equal(helsinki.length, 1);
  assert.equal(helsinki[0].name, "Helsinki");
});

test("parseState returns null when no island matches the mutations prefix", () => {
  const client = new ToriClient();
  assert.equal((client as any).parseState("<script type=\"application/json\">aGk=</script>"), null);
  assert.equal((client as any).parseState("<html></html>"), null);
});
