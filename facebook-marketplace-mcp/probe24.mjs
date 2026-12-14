const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}
const firstBox = (html) =>
  [...html.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1])[0];

const base = await get("https://www.vinted.fi/catalog?search_text=laptop");
const baseFirst = firstBox(base.text);
console.log("baseline first:", baseFirst);

for (const qs of [
  "search_text=laptop&order=price_low_to_high",
  "search_text=laptop&order=newest_first",
  "search_text=laptop&catalog_id=1904",
  "search_text=laptop&status_id=6",
  "search_text=laptop&status_id=1",
]) {
  const r = await get("https://www.vinted.fi/catalog?" + qs);
  const f = firstBox(r.text);
  console.log(`${qs.slice(14)} -> first=${f} changed=${f !== baseFirst}`);
}
