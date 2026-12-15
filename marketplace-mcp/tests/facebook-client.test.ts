import { test } from "node:test";
import assert from "node:assert/strict";
import { FacebookClient } from "../src/facebook/client.js";
import { makeFakeUserDataDir, withUserDataDir } from "./helpers.js";

const MARKETPLACE_HTML = `
  <html><body>
    <script>"DTSGInitData",[],{"token":"dtsg-abc","ttstamp":"26571"}</script>
    <script>"LSD",[],{"token":"lsd-xyz"}</script>
    <input type="hidden" name="jazoest" value="12345">
    <script>var jazoestRef = "jazoest=12345";</script>
    <script>__spin_r: 987654</script>
  </body></html>`;

test("initSession extracts tokens and user id from cookies + page", async (t) => {
  withUserDataDir(
    t,
    makeFakeUserDataDir(
      [
        ["c_user", "42"],
        ["xs", "session-cookie"],
      ],
      ".facebook.com"
    )
  );
  (globalThis as any).fetch = async () => ({
    ok: true,
    status: 200,
    statusText: "OK",
    text: async () => MARKETPLACE_HTML,
  });

  const client = new FacebookClient();
  const session = await client.ensureSession();
  assert.equal(session.userId, "42");
  assert.equal(session.fbDtsg, "dtsg-abc");
  assert.equal(session.lsd, "lsd-xyz");
  assert.equal(session.jazoest, "12345");
  assert.equal(session.clientRevision, "987654");
  assert.match(session.cookieHeader, /c_user=42/);
});

test("initSession throws without a c_user cookie", async (t) => {
  withUserDataDir(t, makeFakeUserDataDir([["xs", "no-user"]], ".facebook.com"));
  const client = new FacebookClient();
  await assert.rejects(() => client.ensureSession(), /No c_user cookie/);
});

test("searchListings replays the GraphQL request and parses the response", async (t) => {
  withUserDataDir(t, makeFakeUserDataDir([["c_user", "42"]], ".facebook.com"));

  let graphqlBody = "";
  (globalThis as any).fetch = async (url: string, init: any) => {
    if (url === "https://www.facebook.com/marketplace/") {
      return { ok: true, status: 200, statusText: "OK", text: async () => MARKETPLACE_HTML };
    }
    graphqlBody = init.body;
    const payload = {
      data: {
        marketplace_search: {
          feed_units: {
            edges: [
              {
                node: {
                  listing: {
                    id: "555",
                    marketplace_listing_title: "Test Listing",
                    listing_price: { formatted_amount: "$10" },
                  },
                },
              },
            ],
            page_info: { has_next_page: false, end_cursor: null },
          },
        },
      },
    };
    // Facebook wraps JSON in an anti-JSONP prefix
    return {
      ok: true,
      status: 200,
      statusText: "OK",
      text: async () => `for (;;);${JSON.stringify(payload)}`,
    };
  };

  const client = new FacebookClient();
  const result = await client.searchListings({
    query: "test",
    latitude: 60.1,
    longitude: 24.9,
    radiusKm: 50,
    limit: 20,
  });

  assert.equal(result.listings.length, 1);
  assert.equal(result.listings[0].title, "Test Listing");
  const body = new URLSearchParams(graphqlBody);
  assert.equal(body.get("fb_dtsg"), "dtsg-abc");
  assert.ok(body.get("doc_id"));
  const variables = JSON.parse(body.get("variables") ?? "{}");
  assert.equal(variables.params.bqf.query, "test");
  assert.equal(variables.count, 20);
  assert.equal(
    variables.params.browse_request_params.filter_location_latitude,
    60.1
  );
});

test("searchListings enforces limit when Facebook returns more edges", async (t) => {
  withUserDataDir(t, makeFakeUserDataDir([["c_user", "42"]], ".facebook.com"));
  (globalThis as any).fetch = async (url: string) => {
    if (url === "https://www.facebook.com/marketplace/") {
      return { ok: true, status: 200, statusText: "OK", text: async () => MARKETPLACE_HTML };
    }
    const edges = Array.from({ length: 5 }, (_, i) => ({
      node: {
        listing: {
          id: `${i}`,
          marketplace_listing_title: `Listing ${i}`,
          listing_price: { formatted_amount: "$10" },
        },
      },
    }));
    const payload = {
      data: {
        marketplace_search: {
          feed_units: { edges, page_info: { has_next_page: false, end_cursor: null } },
        },
      },
    };
    return { ok: true, status: 200, statusText: "OK", text: async () => JSON.stringify(payload) };
  };

  const client = new FacebookClient({ maxRequestsPerMinute: 10 });
  const result = await client.searchListings({
    query: "test",
    latitude: 60.1,
    longitude: 24.9,
    radiusKm: 50,
    limit: 2,
  });

  assert.equal(result.listings.length, 2, "limit must be enforced client-side");
  assert.equal(result.hasNextPage, true, "sliced results should report more pages");
});

test("graphqlRequest rebuilds the session and retries once on 401", async (t) => {
  withUserDataDir(t, makeFakeUserDataDir([["c_user", "42"]], ".facebook.com"));

  let graphqlCalls = 0;
  (globalThis as any).fetch = async (url: string) => {
    if (url === "https://www.facebook.com/marketplace/") {
      return { ok: true, status: 200, statusText: "OK", text: async () => MARKETPLACE_HTML };
    }
    graphqlCalls++;
    if (graphqlCalls === 1) {
      return { ok: false, status: 401, statusText: "Unauthorized", text: async () => "" };
    }
    const payload = {
      data: {
        marketplace_search: {
          feed_units: { edges: [], page_info: { has_next_page: false, end_cursor: null } },
        },
      },
    };
    return { ok: true, status: 200, statusText: "OK", text: async () => JSON.stringify(payload) };
  };

  // High rate limit: the retry sequence makes 4 waits in one minute.
  const client = new FacebookClient({ maxRequestsPerMinute: 10 });
  const result = await client.searchListings({
    query: "test",
    latitude: 60.1,
    longitude: 24.9,
    radiusKm: 50,
    limit: 20,
  });

  assert.equal(graphqlCalls, 2, "expired session should be retried once");
  assert.equal(result.listings.length, 0);
});
