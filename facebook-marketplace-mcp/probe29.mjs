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
function toriQuery(html) {
  const st = toriState(html);
  return st?.queries?.find((x) => x.queryKey?.[0]?.scope === "search");
}

// --- Tori sort values ---
console.log("=== tori sort tests ===");
for (const sort of ["PRICE_ASC", "PRICE_DESC", "DATE_DESC", "DATE_ASC", "NEWEST", "RELEVANCE", "BOGUS"]) {
  const r = await get(`https://www.tori.fi/recommerce/forsale/search?q=laskin&sort=${sort}`);
  const q = toriQuery(r.text);
  const first = q?.state?.data?.docs?.[0];
  console.log(`${sort} -> status=${r.res.status} docs=${q?.state?.data?.docs?.length ?? "null"} firstPrice=${first?.price?.amount ?? "-"} firstId=${first?.id ?? "-"}`);
}

// --- Tori condition filter values ---
const base = await get("https://www.tori.fi/recommerce/forsale/search?q=laskin");
const q0 = toriQuery(base.text);
const cond = q0?.state?.data?.filters?.find((f) => f.name === "condition");
console.log("\n=== tori condition filter items ===");
for (const it of cond?.filter_items ?? []) {
  console.log(`- ${it.display_name} = ${it.value} (hits:${it.hits})`);
}

// --- Tori category filter values ---
const catF = q0?.state?.data?.filters?.find((f) => f.name === "category");
console.log("\n=== tori category filter items ===");
for (const it of catF?.filter_items ?? []) {
  console.log(`- ${it.display_name} = ${it.value}`);
}