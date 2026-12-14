const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}
function toriDocs(html) {
  for (const m of html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const b = m[1].trim();
    if (b.startsWith("eyJtdXRhdGlvbnMi")) {
      try {
        const st = JSON.parse(Buffer.from(b, "base64").toString("utf8"));
        const q = st.queries.find((x) => x.queryKey?.[0]?.scope === "search");
        return q?.state?.data?.docs ?? [];
      } catch {}
    }
  }
  return null;
}

console.log("=== tori ===");
const base = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const baseDocs = toriDocs(base.text);
console.log("baseline docs:", baseDocs?.length);
for (const qs of [
  "q=rechner&price_min=10&price_max=20",
  "q=rechner&page=2",
  "q=rechner&condition=1",
  "q=rechner&location=0.100015",
]) {
  const r = await get("https://www.tori.fi/recommerce/forsale/search?" + qs);
  const docs = toriDocs(r.text);
  console.log(`${qs} -> ${r.res.status} docs=${docs?.length ?? "null"}`);
}
