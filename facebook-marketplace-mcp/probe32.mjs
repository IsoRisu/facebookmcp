const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}
function toriQuery(html) {
  for (const m of html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const b = m[1].trim();
    if (b.startsWith("eyJtdXRhdGlvbnMi")) {
      try {
        const st = JSON.parse(Buffer.from(b, "base64").toString("utf8"));
        return st?.queries?.find((x) => x.queryKey?.[0]?.scope === "search");
      } catch {}
    }
  }
  return null;
}

// Tori condition param test
console.log("=== tori condition tests ===");
for (const qs of ["q=laskin&condition=1", "q=laskin&condition=3", "q=laskin&condition=5", "q=laskin&condition=99"]) {
  const r = await get("https://www.tori.fi/recommerce/forsale/search?" + qs);
  const q = toriQuery(r.text);
  const docs = q?.state?.data?.docs ?? [];
  console.log(`${qs} -> num=${q?.state?.data?.metadata?.num_results} docs=${docs.length} firstCond=${docs[0]?.labels?.map((l) => l.text).join("/") ?? "-"}`);
}

// Tori page param test
const p2 = await get("https://www.tori.fi/recommerce/forsale/search?q=laskin&page=2");
const q2 = toriQuery(p2.text);
console.log("\n=== tori page=2 ===");
console.log("first:", q2?.state?.data?.docs?.[0]?.id, "vs page1 first: 49898075 (PRICE_ASC) / 51242334 (default)");

// Tori shipping param?
const ship = await get("https://www.tori.fi/recommerce/forsale/search?q=laskin&shipping_types=shipping");
const qs2 = toriQuery(ship.text);
console.log("\n=== tori shipping_types=shipping ===", "num:", qs2?.state?.data?.metadata?.num_results);