const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Vinted item markup ---
const v = await get("https://www.vinted.fi/catalog?search_text=laptop");
const vt = v.text;
const ib = vt.indexOf("item-box");
console.log("=== vinted item-box ===", "idx:", ib);
if (ib > 0) console.log(vt.slice(ib - 300, ib + 900).replace(/\s+/g, " ").slice(0, 1100));

// embedded window state?
const winState = [...vt.matchAll(/window\.(__[A-Z_]+__)\s*=/g)].map((m) => m[1]);
console.log("\nwindow state vars:", [...new Set(winState)]);
// data-* attributes on item boxes
const dataAttrs = [...new Set([...vt.matchAll(/data-([a-z-]+)=/g)].map((m) => m[1]))];
console.log("data attrs:", dataAttrs.slice(0, 25));

// --- Tori item detail ---
const t = await get("https://www.tori.fi/recommerce/forsale/item/50914031");
console.log("\n=== tori item detail ===", t.res.status, "len:", t.text.length);
const tIslands = [...t.text.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
console.log("islands:", tIslands.length);
for (const [i, m] of tIslands.entries()) {
  const body = m[1].trim();
  let info = "";
  try {
    const j = JSON.parse(body);
    info = Array.isArray(j) ? "array:" + j.length : Object.keys(j).join(",");
  } catch {
    try {
      const j = JSON.parse(Buffer.from(body, "base64").toString("utf8"));
      info = "b64:" + (Array.isArray(j) ? "array:" + j.length : Object.keys(j).join(","));
    } catch {
      info = "raw:" + body.slice(0, 60);
    }
  }
  console.log(`island[${i}] len=${body.length} ${info.slice(0, 130)}`);
}
