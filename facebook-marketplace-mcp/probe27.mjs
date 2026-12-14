const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Vinted item box: all testids inside first box ---
const cat = await get("https://www.vinted.fi/catalog?search_text=laptop");
const start = cat.text.indexOf('data-testid="product-item-id-');
const box = cat.text.slice(start, start + 6000);
const testids = [...new Set([...box.matchAll(/data-testid="([^"]+)"/g)].map((m) => m[1]))];
console.log("=== vinted box testids ===");
console.log(testids);
// show text content of title/price/location-ish elements
for (const frag of ["item-box__title", "item-box__price", "item-box__location", "feed-grid"]) {
  const i = box.indexOf(frag);
  if (i >= 0) console.log(`\n--- ${frag} ---\n` + box.slice(i - 100, i + 400).replace(/\s+/g, " "));
}

// --- Vinted item page: description + seller name + location ---
const vItem = await get("https://www.vinted.fi/items/11050652443-laptop");
const vt = vItem.text;
console.log("\n=== vinted item page markers ===");
for (const t of ["item-description", "description", "item-properties", "property", "user-card", "member", "location"]) {
  const re = new RegExp(`data-testid="([^"]*${t}[^"]*)"`, "gi");
  const ids = [...new Set([...vt.matchAll(re)].map((m) => m[1]))];
  console.log(`"${t}":`, ids.slice(0, 8));
}
const descIdx = vt.indexOf('data-testid="item-description"');
if (descIdx >= 0) console.log("\n--- item-description ---\n" + vt.slice(descIdx, descIdx + 500).replace(/\s+/g, " "));
const priceIdx = vt.indexOf('data-testid="item-price"');
if (priceIdx >= 0) console.log("\n--- item-price ---\n" + vt.slice(priceIdx, priceIdx + 300).replace(/\s+/g, " "));

// --- Tori item page: seller + location ---
const tori = await get("https://www.tori.fi/recommerce/forsale/item/50914031");
const tt = tori.text;
console.log("\n=== tori item markers ===");
for (const t of ["seller", "location", "address", "user", "profile"]) {
  const re = new RegExp(`data-testid="([^"]*${t}[^"]*)"`, "gi");
  const ids = [...new Set([...tt.matchAll(re)].map((m) => m[1]))];
  console.log(`"${t}":`, ids.slice(0, 8));
}
// JSON-LD full
const ld = [...tt.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
console.log("\n=== tori json-ld full ===");
console.log(ld[0]?.[1].slice(0, 2500));