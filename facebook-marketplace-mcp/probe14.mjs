const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}
function toriState(html) {
  for (const m of html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const b = m[1].trim();
    if (b.startsWith("eyJtdXRhdGlvbnMi")) {
      try { return JSON.parse(Buffer.from(b, "base64").toString("utf8")); } catch {}
    }
  }
  return null;
}

const search = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const st = toriState(search.text);
const sq = st.queries.find((q) => q.queryKey?.[0]?.scope === "search");
const filters = sq.state.data.filters;
for (const name of ["location", "price", "condition", "category", "trade_type"]) {
  const f = filters.find((x) => x.name === name);
  console.log(`\n=== tori filter: ${name} ===`);
  console.log(JSON.stringify(f?.filter_items?.slice(0, 4), null, 1)?.slice(0, 500));
}

// --- Vinted: h1 context (price/seller/condition) ---
const item = await get("https://www.vinted.fi/items/11050652443-laptop");
const h1Idx = item.text.indexOf("<h1");
console.log("\n=== vinted h1 context ===");
console.log(item.text.slice(h1Idx, h1Idx + 1500).replace(/\s+/g, " ").slice(0, 1400));

// --- Vinted catalog params test ---
console.log("\n=== vinted catalog param tests ===");
for (const qs of [
  "search_text=laptop&price_min=5&price_max=50",
  "search_text=laptop&catalog_id=1904",
]) {
  const r = await get("https://www.vinted.fi/catalog?" + qs);
  const boxes = [...r.text.matchAll(/data-testid="product-item-id-(\d+)"/g)].length;
  console.log(`${qs} -> ${r.res.status}, item boxes: ${boxes}`);
}
