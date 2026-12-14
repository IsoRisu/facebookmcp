const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

const tori = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const islands = [...tori.text.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
const i4 = JSON.parse(Buffer.from(islands[4][1].trim(), "base64").toString("utf8"));
const searchQ = i4.queries.find((q) => q.queryKey?.[0]?.scope === "search");
const data = searchQ.state.data;
console.log("=== tori search data === type:", Array.isArray(data) ? "array" : typeof data);
if (!Array.isArray(data)) {
  for (const [k, v] of Object.entries(data)) {
    const s = JSON.stringify(v);
    console.log(`- ${k}: ${s?.length}c | ${s?.slice(0, 120)}`);
  }
  const adsKey = Object.keys(data).find(
    (k) => Array.isArray(data[k]) && data[k].length && typeof data[k][0] === "object"
  );
  if (adsKey) {
    console.log(`\nfirst ${adsKey}[0]:`);
    console.log(JSON.stringify(data[adsKey][0], null, 1).slice(0, 1200));
  }
}

const v = await get("https://www.vinted.fi/catalog?search_text=laptop");
const vt = v.text;
console.log("\n=== vinted ===", v.res.status, "len:", vt.length);
const fi = vt.indexOf("feed-item");
console.log("feed-item idx:", fi);
if (fi > 0) console.log("sample:", vt.slice(fi - 150, fi + 600).replace(/\s+/g, " ").slice(0, 700));
