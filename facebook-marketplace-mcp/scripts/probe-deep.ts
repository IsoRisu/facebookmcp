#!/usr/bin/env tsx

/**
 * Deep probe: find search URL formats and API endpoints for tori.fi / vinted.fi.
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

async function getText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
    },
    redirect: "follow",
  });
  return res.text();
}

// ---- Tori.fi ----
console.log("========== TORI.FI ==========");
const toriHome = await getText("https://www.tori.fi/");

// What are the 4 application/json scripts?
const scriptRe = /<script([^>]*)type="application\/json"([^>]*)>([\s\S]*?)<\/script>/g;
let m;
let i = 0;
while ((m = scriptRe.exec(toriHome)) !== null && i < 6) {
  i++;
  const attrs = (m[1] + m[2]).trim();
  const content = m[3];
  console.log(`\nJSON script #${i} attrs="${attrs.slice(0, 120)}" len=${content.length}`);
  console.log(`  preview: ${content.slice(0, 300).replace(/\s+/g, " ")}`);
}

// Search form / links
const formRe = /<form[^>]*action="([^"]*)"[^>]*>/g;
while ((m = formRe.exec(toriHome)) !== null) {
  console.log(`form action: ${m[1]}`);
}
const searchLinks = toriHome.match(/href="[^"]*(?:search|haku|searchresult)[^"]*"/gi);
if (searchLinks) {
  console.log(`\nsearch-ish links: ${[...new Set(searchLinks)].slice(0, 10).join(", ")}`);
}

// Framework detection
if (toriHome.includes("__NEXT_DATA__")) console.log("\nFramework: Next.js (__NEXT_DATA__)");
if (toriHome.includes("data-sveltekit")) console.log("Framework: SvelteKit");
if (toriHome.includes("__NUXT__")) console.log("Framework: Nuxt");

// Look for script src bundles to identify framework
const bundleHints = toriHome.match(/<script[^>]*src="([^"]*)"/g);
if (bundleHints) {
  console.log(`\nscript srcs (${bundleHints.length}):`);
  console.log(bundleHints.slice(0, 8).join("\n"));
}

// ---- Vinted.fi ----
console.log("\n\n========== VINTED.FI ==========");
const vintedHome = await getText("https://www.vinted.fi/");

if (vintedHome.includes("__NEXT_DATA__")) console.log("Framework: Next.js");
if (vintedHome.includes("data-sveltekit")) console.log("Framework: SvelteKit");
if (vintedHome.includes("__NUXT__")) console.log("Framework: Nuxt");

// Find API base URL references
const apiRefs = vintedHome.match(/["'](https?:\/\/[^"']*api[^"']*)["']/gi);
if (apiRefs) {
  console.log(`\nAPI URL refs: ${[...new Set(apiRefs)].slice(0, 15).join("\n  ")}`);
}

// Look for embedded state (vinted uses a big JSON blob?)
const stateMatch = vintedHome.match(/window\.[_A-Z]+\s*=\s*\{/);
if (stateMatch) console.log(`\nwindow state: ${stateMatch[0]}`);

// Check for /api/v2 patterns in HTML
const apiV2 = vintedHome.match(/\/api\/v\d+\/[a-z_/]+/g);
if (apiV2) {
  console.log(`\n/api/vN paths: ${[...new Set(apiV2)].slice(0, 20).join(", ")}`);
}

// Try vinted API variants
console.log("\n--- vinted API variants ---");
const variants = [
  "https://www.vinted.fi/api/v2/items/search?search_text=laptop",
  "https://api.vinted.fi/api/v2/items?search_text=laptop",
  "https://www.vinted.fi/api/v2/catalog/items?search_text=laptop",
];
for (const url of variants) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
    });
    const text = await res.text();
    console.log(`${url} -> ${res.status} (${text.length} chars) ${text.slice(0, 150).replace(/\s+/g, " ")}`);
  } catch (e) {
    console.log(`${url} -> FAIL ${(e as Error).message}`);
  }
}