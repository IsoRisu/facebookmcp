#!/usr/bin/env tsx

/**
 * Probe tori.fi and vinted.fi WITHOUT cookies to see if they work anonymously.
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

async function get(url: string, label: string) {
  console.log(`\n--- ${label}: ${url} ---`);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
      },
      redirect: "follow",
    });
    console.log(`status: ${res.status}`);
    const text = await res.text();
    console.log(`length: ${text.length}`);

    const title = text.match(/<title[^>]*>([^<]+)<\/title>/);
    if (title) console.log(`title: ${title[1].trim()}`);

    const nextData = text.match(
      /<script id="__NEXT_DATA__" type="application\/json"[^>]*>([\s\S]*?)<\/script>/
    );
    if (nextData) {
      console.log(`__NEXT_DATA__ found (${nextData[1].length} chars)`);
      try {
        const data = JSON.parse(nextData[1]);
        console.log(`  top keys: ${Object.keys(data).join(", ")}`);
        if (data.props?.pageProps) {
          console.log(`  pageProps keys: ${Object.keys(data.props.pageProps).join(", ")}`);
        }
      } catch {
        console.log("  (json parse failed)");
      }
    }

    const jsonScripts = text.match(/<script[^>]*type="application\/json"[^>]*>/g);
    if (jsonScripts) console.log(`  application/json scripts: ${jsonScripts.length}`);

    // Nuxt data?
    const nuxtData = text.match(/window\.__NUXT__\s*=/);
    if (nuxtData) console.log("  __NUXT__ found");

    // Sveltekit?
    if (text.includes("__sveltekit")) console.log("  sveltekit markers found");

    // API hints
    const apiHints = text.match(/https?:\/\/[a-z0-9.-]*(?:api|graphql)[a-z0-9./_-]*/gi);
    if (apiHints) {
      const unique = [...new Set(apiHints)].slice(0, 10);
      console.log(`  API URLs:\n    ${unique.join("\n    ")}`);
    }

    return text;
  } catch (e) {
    console.log(`fetch failed: ${(e as Error).message}`);
    return "";
  }
}

// Tori.fi
await get("https://www.tori.fi/", "tori.fi home");
await get("https://www.tori.fi/search?q=laptop", "tori.fi search");

// Vinted.fi
await get("https://www.vinted.fi/", "vinted.fi home");
await get(
  "https://www.vinted.fi/api/v2/items?search_text=laptop&page=1&per_page=5",
  "vinted.fi API items"
);