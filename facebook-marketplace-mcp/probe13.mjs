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
  const islands = [...html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
  for (const m of islands) {
    const b = m[1].trim();
    if (b.startsWith("eyJtdXRhdGlvbnMi")) {
      try {
        return JSON.parse(Buffer.from(b, "base64").toString("utf8"));
      } catch {}
    }
  }
  return null;
}

// --- Tori filters ---
const search = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const st = toriState(search.text);
const sq = st?.queries?.find((q) => q.queryKey?.[0]?.scope === "search");
const filters = sq?.state?.data?.filters;
console.log("=== tori filters ===", Array.isArray(filters) ? filters.length : typeof filters);
if (Array.isArray(filters)) {
  for (const f of filters.slice(0, 12)) {
    console.log(`- name=${f.name} display=${f.display_name} items=${f.filter_items?.length ?? "?"}`);
  }
}

// --- Tori param tests ---
console.log("\n=== tori param tests ===");
for (const qs of ["q=rechner&category=0.78", "q=laskin", "q=rechner&sort=PRICE_ASC"]) {
  const r = await get("https://www.tori.fi/recommerce/forsale/search?" + qs);
  const s = toriState(r.text);
  const q = s?.queries?.find((x) => x.queryKey?.[0]?.scope === "search");
  console.log(`${qs} -> status=${r.res.status} num=${q?.state?.data?.metadata?.num_results} docs=${q?.state?.data?.docs?.length}`);
}

// --- Vinted price + seller ---
const item = await get("https://www.vinted.fi/items/11050652443-laptop");
const it = item.text;
console.log("\n=== vinted price search ===");
const pIdx = it.indexOf("6.00");
if (pIdx > 0) console.log(it.slice(pIdx - 400, pIdx + 150).replace(/\s+/g, " ").slice(0, 520));
console.log("\n=== vinted seller/users links ===");
const userLinks = [...new Set([...it.matchAll(/href="(\/users\/[^"]+|\/member\/[^"]+)"/g)].map((m) => m[1]))];
console.log(userLinks.slice(0, 5));
