const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8", Accept: "application/json" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

const facets = await get("https://api.vinted.fi/svc-filters/filters/facets?search_text=laptop");
console.log("=== vinted facets ===", facets.res.status);
try {
  const j = JSON.parse(facets.text);
  console.log(JSON.stringify(j, null, 1).slice(0, 1600));
} catch {
  console.log(facets.text.slice(0, 300));
}

async function firstBoxes(qs) {
  const r = await get("https://www.vinted.fi/catalog?" + qs);
  const ids = [...new Set([...r.text.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1]))];
  const alts = [...r.text.matchAll(/alt="([^"]*)"[^>]*data-testid="product-item-id-\d+--image--img"/g)].map((m) => m[1]);
  return { count: ids.length, first: ids[0], alt: alts[0]?.slice(0, 80) };
}
console.log("\n=== vinted param effects ===");
for (const qs of [
  "search_text=laptop",
  "search_text=laptop&status_id=1",
  "search_text=laptop&status_id=2",
  "search_text=laptop&catalog_id=2",
  "search_text=laptop&catalog_id=1904",
]) {
  console.log(qs.slice(14), "->", JSON.stringify(await firstBoxes(qs)));
}