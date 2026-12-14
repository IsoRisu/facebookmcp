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

const search = await get("https://www.tori.fi/recommerce/forsale/search?q=pyörä");
const st = toriState(search.text);
const sq = st.queries.find((x) => x.queryKey?.[0]?.scope === "search");
const locFilter = sq.state.data.filters.find((f) => f.name === "location");
console.log("=== tori regions ===");
for (const r of locFilter?.filter_items ?? []) {
  console.log(`${r.display_name} = ${r.value} (hits:${r.hits})`);
}

const regions = locFilter?.filter_items ?? [];
const testRegion =
  regions.find((r) => /lappi|pohjois/i.test(r.display_name)) ?? regions[regions.length - 1];
if (testRegion) {
  const r = await get(
    `https://www.tori.fi/recommerce/forsale/search?q=pyörä&location=${testRegion.value}`
  );
  const st2 = toriState(r.text);
  const q2 = st2?.queries?.find((x) => x.queryKey?.[0]?.scope === "search");
  console.log(`\nlocation=${testRegion.value} (${testRegion.display_name}) -> docs=${q2?.state?.data?.docs?.length}`);
}
