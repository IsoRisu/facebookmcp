const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}
const strip = (s) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

// --- Vinted box: title/subtitle/price contents ---
const cat = await get("https://www.vinted.fi/catalog?search_text=laptop");
for (const part of ["--description-title", "--description-subtitle", "--price-text", "--breakdown"]) {
  const i = cat.text.indexOf(`data-testid="product-item-id-11210593960${part}"`);
  if (i >= 0) console.log(`=== ${part} ===\n` + strip(cat.text.slice(i, i + 600)).slice(0, 300) + "\n");
}

// --- Vinted item page: find description section ---
const vItem = await get("https://www.vinted.fi/items/11050652443-laptop");
const vt = vItem.text;
console.log("=== vinted item: h2/h3 headings ===");
for (const m of [...vt.matchAll(/<h([23])[^>]*>([\s\S]*?)<\/h\1>/g)].slice(0, 10)) {
  console.log(`h${m[1]}:`, strip(m[2]).slice(0, 80));
}
// description usually follows "Kuvaus"/"Description"/"Tuotekuvaus"
for (const marker of ["Kuvaus", "Description", "item-show__description", "description__"]) {
  const i = vt.indexOf(marker);
  console.log(`marker "${marker}" idx:`, i);
}
// dump around first h2 that isn't a heading we know
const h1Idx = vt.indexOf("<h1");
console.log("\n=== vinted item after h1 (1500) ===");
console.log(strip(vt.slice(h1Idx, h1Idx + 3000)).slice(0, 1200));

// --- Tori item: object-address + seller links ---
const tori = await get("https://www.tori.fi/recommerce/forsale/item/50914031");
const tt = tori.text;
const addrIdx = tt.indexOf('data-testid="object-address"');
console.log("\n=== tori object-address ===");
console.log(addrIdx >= 0 ? strip(tt.slice(addrIdx, addrIdx + 400)).slice(0, 200) : "(none)");
const hrefs = [...new Set([...tt.matchAll(/href="(\/[^"]{2,60})"/g)].map((m) => m[1]))];
console.log("\n=== tori item internal hrefs ===");
console.log(hrefs.filter((h) => !/^\/(recommerce|tv|uudelliset|my|api|_)/.test(h)).slice(0, 20));