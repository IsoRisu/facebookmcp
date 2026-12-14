const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url, headers = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8", ...headers },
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

// --- Tori location formats ---
console.log("=== tori location formats ===");
for (const qs of [
  "q=pyörä&location=110091",
  "q=pyörä&location=helsinki",
  "q=pyörä&polylocation=60.17,24.94&radius=10",
]) {
  const r = await get("https://www.tori.fi/recommerce/forsale/search?" + qs);
  const docs = toriDocs(r.text);
  console.log(`${qs} -> docs=${docs?.length ?? "null"} first=${docs?.[0]?.location ?? "-"}`);
}

// --- Vinted vas-search API guesses ---
console.log("\n=== vinted api guesses ===");
for (const url of [
  "https://api.edge.vinted.fi/vas-search/items?search_text=laptop&per_page=3",
  "https://api.edge.vinted.fi/vas-search/catalog?search_text=laptop&per_page=3",
  "https://api.edge.vinted.fi/vas-search/search?search_text=laptop",
]) {
  const r = await get(url, { Accept: "application/json" });
  const isJson = r.res.headers.get("content-type")?.includes("json");
  console.log(`${r.res.status} json=${isJson} ${url.slice(28, 90)} len=${r.text.length}`);
  if (isJson && r.res.status === 200) console.log("  body:", r.text.slice(0, 250));
}
