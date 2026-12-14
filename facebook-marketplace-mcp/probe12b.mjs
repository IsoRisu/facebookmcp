const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Tori JSON-LD ---
const tori = await get("https://www.tori.fi/recommerce/forsale/item/50914031");
const ld = [...tori.text.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
console.log("=== tori json-ld ===", ld.length);
if (ld.length) console.log(ld[0][1].slice(0, 1200));

// --- Tori search params (island[0]) ---
const search = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const islands = [...search.text.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
const i0 = JSON.parse(islands[0][1].trim());
console.log("\n=== tori island[0] searchParams ===");
console.log(JSON.stringify(i0.searchParams, null, 1)?.slice(0, 500));
console.log("=== tori island[0] config keys ===");
console.log(Object.keys(i0.config ?? {}).slice(0, 20));

// --- Tori search with location/price params ---
const withParams = await get(
  "https://www.tori.fi/recommerce/forsale/search?q=rechner&location=Helsinki&price_min=10&price_max=100"
);
const sIslands = [...withParams.text.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
const sI4 = sIslands.find((m) => m[1].trim().startsWith("eyJtdXRhdGlvbnMi"));
if (sI4) {
  const st = JSON.parse(Buffer.from(sI4[1].trim(), "base64").toString("utf8"));
  const sq = st.queries.find((q) => q.queryKey?.[0]?.scope === "search");
  console.log("\n=== tori search w/ params ===");
  console.log("num_results:", sq?.state?.data?.metadata?.num_results);
  console.log("first doc:", sq?.state?.data?.docs?.[0]?.heading, sq?.state?.data?.docs?.[0]?.location);
} else {
  console.log("\n=== tori search w/ params === (no state island found)", withParams.res.status);
}
