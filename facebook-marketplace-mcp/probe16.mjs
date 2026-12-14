const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Vinted: page 1 vs 2 ids + filter param links ---
const p1 = await get("https://www.vinted.fi/catalog?search_text=laptop");
const p2 = await get("https://www.vinted.fi/catalog?search_text=laptop&page=2");
const ids1 = [...p1.text.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1]);
const ids2 = [...p2.text.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1]);
console.log("=== vinted ===");
console.log("p1 first:", ids1[0], "p2 first:", ids2[0], "same:", ids1[0] === ids2[0]);
// filter links in catalog page
const filterHrefs = [...new Set([...p1.text.matchAll(/href="(\/catalog\?[^"]+)"/g)].map((m) => m[1]))];
console.log("catalog filter hrefs:", filterHrefs.slice(0, 12));

// --- Tori: price param guesses + Helsinki location ---
function toriState(html) {
  for (const m of html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const b = m[1].trim();
    if (b.startsWith("eyJtdXRhdGlvbnMi")) {
      try { return JSON.parse(Buffer.from(b, "base64").toString("utf8")); } catch {}
    }
  }
  return null;
}
function toriDocs(html) {
  const st = toriState(html);
  const q = st?.queries?.find((x) => x.queryKey?.[0]?.scope === "search");
  return q?.state?.data?.docs ?? [];
}
console.log("\n=== tori ===");
for (const qs of ["q=rechner&price=10-20", "q=rechner&price_from=10&price_to=20"]) {
  const r = await get("https://www.tori.fi/recommerce/forsale/search?" + qs);
  console.log(`${qs} -> docs=${toriDocs(r.text)?.length ?? "null"}`);
}
// find Helsinki in location filter tree
const base = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const st = toriState(base.text);
const sq = st.queries.find((x) => x.queryKey?.[0]?.scope === "search");
const locFilter = sq.state.data.filters.find((f) => f.name === "location");
function findLoc(items, depth = 0) {
  for (const it of items ?? []) {
    if (/helsinki|pääkaup|uusimaa/i.test(it.display_name)) {
      console.log(`${" ".repeat(depth)}${it.display_name} = ${it.value} (hits:${it.hits})`);
    }
    findLoc(it.filter_items, depth + 1);
  }
}
findLoc(locFilter?.filter_items);
