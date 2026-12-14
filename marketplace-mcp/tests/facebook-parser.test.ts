import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseSearchResponse,
  parseListingDetailFromPage,
} from "../src/facebook/parser.js";

test("parseSearchResponse maps a full GraphQL feed response", () => {
  const data = {
    data: {
      marketplace_search: {
        feed_units: {
          edges: [
            {
              node: {
                listing: {
                  id: "12345",
                  marketplace_listing_title: "HP Laptop",
                  listing_price: { formatted_amount: "$135" },
                  location: {
                    reverse_geocode: {
                      city_page: { display_name: "Mt Vernon, NY" },
                    },
                  },
                  primary_listing_photo: {
                    image: { uri: "https://scontent.example/photo.jpg" },
                  },
                  marketplace_listing_seller: { name: "Jane Doe" },
                  creation_time: 1_700_000_000,
                  is_pending: false,
                },
              },
            },
          ],
          page_info: { has_next_page: true, end_cursor: "cursor-abc" },
        },
      },
    },
  };

  const result = parseSearchResponse(data);

  assert.equal(result.listings.length, 1);
  const listing = result.listings[0];
  assert.equal(listing.id, "12345");
  assert.equal(listing.title, "HP Laptop");
  assert.equal(listing.price, "$135");
  assert.equal(listing.location, "Mt Vernon, NY");
  assert.equal(listing.imageUrl, "https://scontent.example/photo.jpg");
  assert.equal(listing.sellerName, "Jane Doe");
  assert.equal(
    listing.postedDate,
    new Date(1_700_000_000 * 1000).toISOString()
  );
  assert.equal(
    listing.url,
    "https://www.facebook.com/marketplace/item/12345/"
  );
  assert.equal(listing.isPending, false);
  assert.equal(result.hasNextPage, true);
  assert.equal(result.endCursor, "cursor-abc");
});

test("parseSearchResponse returns empty result for missing feed_units", () => {
  const result = parseSearchResponse({ data: {} });
  assert.deepEqual(result, {
    listings: [],
    hasNextPage: false,
    endCursor: null,
  });
});

test("parseSearchResponse tolerates garbage input", () => {
  const result = parseSearchResponse(undefined);
  assert.deepEqual(result, {
    listings: [],
    hasNextPage: false,
    endCursor: null,
  });
});

test("parseSearchResponse falls back to listing_price.amount and city", () => {
  const data = {
    data: {
      marketplace_search: {
        feed_units: {
          edges: [
            {
              node: {
                listing: {
                  id: "1",
                  listing_price: { amount: "42" },
                  location: { reverse_geocode: { city: "Tampere" } },
                },
              },
            },
          ],
        },
      },
    },
  };
  const listing = parseSearchResponse(data).listings[0];
  assert.equal(listing.price, "42");
  assert.equal(listing.location, "Tampere");
  assert.equal(listing.title, "");
  assert.equal(listing.sellerName, "Unknown");
});

test("parseSearchResponse skips edges without a listing node", () => {
  const data = {
    data: {
      marketplace_search: {
        feed_units: {
          edges: [{ node: {} }, { node: { listing: { id: "2" } } }],
        },
      },
    },
  };
  const result = parseSearchResponse(data);
  assert.equal(result.listings.length, 1);
  assert.equal(result.listings[0].id, "2");
});

test("parseListingDetailFromPage extracts all fields from embedded JSON", () => {
  const html = `
    <html><head><title>Marketplace – Some Other Page</title></head><body>
    <script>
      {"redacted_description":{"text":"Works great, barely used."},
       "marketplace_listing_title":"HP Laptop 14-dq0052dx",
       "listing_price":{"formatted_amount_zeros_stripped":"$135"},
       "attribute_data":[{"attribute_name":"Condition","value":"x","label":"Used - Like New"}],
       "marketplace_listing_seller":{"name":"Jane Doe"},
       "location_text":{"text":"Mt Vernon, NY"},
       "creation_time":1700000000,
       "listing_photos":[
         {"image":{"uri":"https://scontent.example/a.jpg?ctp=s40x40"}},
         {"image":{"uri":"https://scontent.example/a.jpg?ctp=s640x480"}},
         {"image":{"uri":"https://scontent.example/b.jpg"}}
       ]}
    </script></body></html>`;

  const detail = parseListingDetailFromPage(html, "999");

  assert.equal(detail.id, "999");
  assert.equal(detail.title, "HP Laptop 14-dq0052dx");
  assert.equal(detail.description, "Works great, barely used.");
  assert.equal(detail.price, "$135");
  assert.equal(detail.condition, "Used - Like New");
  assert.equal(detail.sellerName, "Jane Doe");
  assert.equal(detail.seller.name, "Jane Doe");
  assert.equal(detail.location, "Mt Vernon, NY");
  assert.equal(
    detail.postedDate,
    new Date(1_700_000_000 * 1000).toISOString()
  );
  // Same photo path at two sizes must dedupe to one entry
  assert.deepEqual(detail.images, [
    "https://scontent.example/a.jpg?ctp=s40x40",
    "https://scontent.example/b.jpg",
  ]);
  assert.equal(detail.imageUrl, "https://scontent.example/a.jpg?ctp=s40x40");
});

test("parseListingDetailFromPage falls back to <title> for the title", () => {
  const html = `<html><head><title>Marketplace – HP Laptop &amp; More</title></head><body></body></html>`;
  const detail = parseListingDetailFromPage(html, "1");
  assert.equal(detail.title, "HP Laptop & More");
});

test("parseListingDetailFromPage decodes escaped JSON strings", () => {
  const html = `{"redacted_description":{"text":"line1\\nline2"},"marketplace_listing_title":"Café \\"Latte\\""}`;
  const detail = parseListingDetailFromPage(html, "1");
  assert.equal(detail.title, 'Café "Latte"');
  assert.equal(detail.description, "line1\nline2");
});
