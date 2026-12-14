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
function toriDocs(html) {
  const st = toriState(html);
  const q = st?.queries?.find((x) => x.queryKey?.[0]?.scope === "search");
  return q?.state?.data?.docs ?? [];
}

// --- Tori location filter ---
console.log("=== tori location ===");
for (const qs of [
  "q=pyörä&location=1.100018.110091",
  "q=pyörä",
  "q=pyörä&location=0.100018",
]) {
  const r = await get("https://www.tori.fi/recommerce/forsale/search?" + qs);
  const docs = toriDocs(r.text);
  console.log(`${qs} -> docs=${docs?.length ?? "null"} first=${docs?.[0]?.location ?? "-"}`);
}

// --- Vinted price filter ---
console.log("\n=== vinted price ===");
const base = await get("https://www.vinted.fi/catalog?search_text=laptop");
const idsBase = [...base.text.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1]);
const cheap = await get("https://www.vinted.fi/catalog?search_text=laptop&price_max=2");
const idsCheap = [...cheap.text.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1]);
console.log("base first:", idsBase[0], "cheap first:", idsCheap[0], "same:", idsBase[0] === idsCheap[0]);
console.log("base count:", idsBase.length, "cheap count:", idsCheap.length);
// grep vinted catalog for filter input names
const inputs = [...new Set([...base.text.matchAll(/<input[^>]*name="([^"]+)"/g)].map((m) => m[1]))];
console.log("vinted input names:", inputs.slice(0, 15));
const selectNames = [...new Set([...base.text.matchAll(/<select[^>]*name="([^"]+)"/g)].map((m) => m[1]))];
console.log("vinted select names:", selectNames.slice(0, 10));
