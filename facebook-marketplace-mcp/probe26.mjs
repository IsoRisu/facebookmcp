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

// --- Tori search: full first doc + metadata ---
const search = await get("https://www.tori.fi/recommerce/forsale/search?q=laskin");
const st = toriState(search.text);
const sq = st?.queries?.find((x) => x.queryKey?.[0]?.scope === "search");
console.log("=== tori metadata ===");
console.log(JSON.stringify(sq?.state?.data?.metadata, null, 1)?.slice(0, 400));
console.log("=== tori first doc (full) ===");
console.log(JSON.stringify(sq?.state?.data?.docs?.[0], null, 1)?.slice(0, 2000));

// --- Tori item page: seller/location beyond JSON-LD ---
const item = await get("https://www.tori.fi/recommerce/forsale/item/50914031");
const it = item.text;
const sellerM = it.match(/data-testid="[^"]*seller[^"]*"[^>]*>([^<]{2,60})</i);
console.log("\n=== tori item seller testid ===", sellerM ? sellerM[1] : "(none)");
for (const t of ["seller", "location", "posted", "date"]) {
  const re = new RegExp(`data-testid="([^"]*${t}[^"]*)"`, "gi");
  const ids = [...new Set([...it.matchAll(re)].map((m) => m[1]))];
  console.log(`testids containing "${t}":`, ids.slice(0, 6));
}

// --- Vinted catalog: first item box structure ---
const cat = await get("https://www.vinted.fi/catalog?search_text=laptop");
const boxIdx = cat.text.indexOf('data-testid="product-item-id-');
console.log("\n=== vinted first item box (1600 chars) ===");
console.log(cat.text.slice(boxIdx - 200, boxIdx + 1400).replace(/\s+/g, " "));

// --- Vinted item page: title/price/seller/description markers ---
const vItem = await get("https://www.vinted.fi/items/11050652443-laptop");
const vt = vItem.text;
console.log("\n=== vinted item status ===", vItem.res.status, "len:", vt.length);
const h1 = vt.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
console.log("h1:", h1 ? h1[1].replace(/<[^>]+>/g, "").trim().slice(0, 120) : "(none)");
for (const t of ["price", "seller", "description", "condition", "size"]) {
  const re = new RegExp(`data-testid="([^"]*${t}[^"]*)"`, "gi");
  const ids = [...new Set([...vt.matchAll(re)].map((m) => m[1]))];
  console.log(`testids containing "${t}":`, ids.slice(0, 6));
}