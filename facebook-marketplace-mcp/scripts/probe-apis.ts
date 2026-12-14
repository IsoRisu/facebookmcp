#!/usr/bin/env tsx

/**
 * Probe #2: find the exact search/API endpoints for tori.fi and vinted.fi.
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

async function get(url: string, accept = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8") {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: accept,
      "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
    },
    redirect: "follow",
  });
  return { status: res.status, text: await res.text() };
}

// ---------- TORI ----------
console.log("========== TORI.FI ==========");

// Decode the base64 data-props from the homepage
const home = await get("https://www.tori.fi/");
const b64Match = home.text.match(/<script[^>]*data-props[^>]*>([A-Za-z0-9+/=]+)<\/script>/);
if (b64Match) {
  try {
    const decoded = Buffer.from(b64Match[1], "base64").toString("utf-8");
    console.log("data-props decoded:", decoded.slice(0, 800));
  } catch {
    console.log("(decode failed)");
  }
}

// Try the recommerce search URL format
for (const url of [
  "https://www.tori.fi/recommerce/forsale/search?q=laptop",
  "https://www.tori.fi/recommerce/forsale/search?search_text=laptop",
  "https://www.tori.fi/recommerce/forsale/search?q=laptop&category=0",
]) {
  const r = await get(url);
  console.log(`\n${url} -> ${r.status} (${r.text.length} chars)`);
  const title = r.text.match(/<title[^>]*>([^<]+)<\/title>/);
  if (title) console.log("  title:", title[1].trim());
  // Does it embed JSON?
  const jsonScripts = [...r.text.matchAll(/<script[^>]*type="application\/json"[^>]*id="([^"]*)"[^>]*>/g)];
  if (jsonScripts.length) console.log("  json script ids:", jsonScripts.map((m) => m[1]).join(", "));
  // Look for ad cards
  const adLinks = [...r.text.matchAll(/href="(\/recommerce\/forsale\/item\/[^"]+)"/g)];
  console.log("  item links found:", adLinks.length, adLinks.slice(0, 3).map((m) => m[1]).join(" | "));
}

// Try the global-search podium API
const gsRes = await get(
  "https://www.tori.fi/frontpage-layout-v2/podium-resource/global-search/api?q=laptop",
  "application/json"
);
console.log(`\nglobal-search api -> ${gsRes.status} (${gsRes.text.length} chars)`);
console.log("  preview:", gsRes.text.slice(0, 400).replace(/\s+/g, " "));

// ---------- VINTED ----------
console.log("\n\n========== VINTED.FI ==========");
for (const url of [
  "https://api.vinted.fi/api/v2/catalog/items?search_text=laptop&page=1&per_page=5",
  "https://api.vinted.fi/api/v2/items/1",
  "https://api.vinted.fi/api/v2/users/me",
  "https://www.vinted.fi/api/v2/catalog/items?search_text=laptop&page=1&per_page=5",
]) {
  const r = await get(url, "application/json");
  console.log(`\n${url} -> ${r.status} (${r.text.length} chars)`);
  console.log("  preview:", r.text.slice(0, 300).replace(/\s+/g, " "));
}
