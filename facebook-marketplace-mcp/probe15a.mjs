const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}
const countBoxes = (html) =>
  [...new Set([...html.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1]))].length;

console.log("=== vinted ===");
const base = await get("https://www.vinted.fi/catalog?search_text=laptop");
console.log("baseline boxes:", countBoxes(base.text));
for (const qs of [
  "search_text=laptop&price_max=2",
  "search_text=laptop&page=2",
  "search_text=laptop&catalog_id=5",
]) {
  const r = await get("https://www.vinted.fi/catalog?" + qs);
  console.log(`${qs} -> ${r.res.status} boxes=${countBoxes(r.text)}`);
}
console.log("has location_id:", base.text.includes("location_id"));
const vLocLinks = [...new Set([...base.text.matchAll(/href="\/catalog\?([^"]*location[^"]*)"/g)].map((m) => m[1]))];
console.log("location links:", vLocLinks.slice(0, 5));
