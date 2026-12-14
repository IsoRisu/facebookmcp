const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

async function get(url, opts = {}) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
      ...opts.headers,
    },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Tori: find search form / link structure ---
const tori = await get("https://www.tori.fi/");
const t = tori.text;
// forms
const forms = [...t.matchAll(/<form[^>]*action="([^"]*)"[^>]*/g)].map((m) => m[1]);
console.log("FORM actions:", [...new Set(forms)].slice(0, 10));
// inputs named q/search
const inputs = [...t.matchAll(/<input[^>]*name="([^"]*)"[^>]*>/g)].map((m) => m[1]);
console.log("INPUT names:", [...new Set(inputs)].slice(0, 15));
// any href containing 'haku' or 'search'
const hrefs = [...t.matchAll(/href="([^"]*(?:haku|search)[^"]*)"/g)].map((m) => m[1]);
console.log("haku/search hrefs:", [...new Set(hrefs)].slice(0, 10));
// script srcs (look for JS bundles that may contain API endpoints)
const scripts = [...t.matchAll(/<script[^>]*src="([^"]*)"/g)].map((m) => m[1]);
console.log("SCRIPTS:", scripts.slice(0, 10));
// look for graphql/api in inline scripts
const inline = [...t.matchAll(/<script[^>]*>([\s\S]{0,200}?)<\/script>/g)].map((m) => m[1]);
const apiMentions = t.match(/["'](https?:\/\/[^"']*(?:api|graphql)[^"']*)["']/g);
console.log("inline api mentions:", [...new Set(apiMentions ?? [])].slice(0, 10));

// --- Vinted: inspect the JSON 404 body ---
const v = await get(
  "https://www.vinted.fi/api/v2/catalog/items?search_text=laptop&page=1&per_page=3",
  { headers: { Accept: "application/json" } }
);
console.log("\nVINTED API status:", v.res.status);
console.log("VINTED API body (first 800):", v.text.slice(0, 800));

// Try without per_page
const v2 = await get("https://www.vinted.fi/api/v2/catalog/items?search_text=laptop", {
  headers: { Accept: "application/json" },
});
console.log("\nVINTED API (no per_page) status:", v2.res.status);
console.log("VINTED API body (first 400):", v2.text.slice(0, 400));
