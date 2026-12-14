const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Tori: inspect JSON islands + item links ---
const tori = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const ts = tori.text;
const islands = [...ts.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
console.log("=== tori islands:", islands.length);
for (const [i, m] of islands.entries()) {
  const body = m[1].trim();
  let keys = "";
  try {
    const j = JSON.parse(body);
    keys = Array.isArray(j) ? "array:" + j.length : Object.keys(j).join(",");
  } catch {
    keys = "(unparseable) " + body.slice(0, 80);
  }
  console.log(`island[${i}] len=${body.length} keys=${keys.slice(0, 150)}`);
}
// item link patterns
const itemLinks = [...new Set([...ts.matchAll(/href="([^"]*(?:item|ilmoitus|\/tuote)[^"]*)"/g)].map((m) => m[1]))];
console.log("item links:", itemLinks.slice(0, 8));
// look for numeric-id hrefs
const numLinks = [...new Set([...ts.matchAll(/href="(\/[a-z-]+\/\d{5,}[^"]*)"/g)].map((m) => m[1]))];
console.log("numeric links:", numLinks.slice(0, 8));

// --- Vinted catalog search ---
const v = await get("https://www.vinted.fi/catalog?search_text=laptop");
console.log("\n=== vinted /catalog?search_text= ===", v.res.status, v.res.url, "len:", v.text.length);
const vt = v.text;
console.log("has 'catalog/items':", vt.includes("catalog/items"));
console.log("has 'search_text':", vt.includes("search_text"));
// any embedded JSON state?
const vIslands = [...vt.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
console.log("vinted json islands:", vIslands.length);
// check for item markup
console.log("has 'item-box' or 'feed':", vt.includes("item-box") || vt.includes("feed-item"));
