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
function toriSearch(html) {
  const st = toriState(html);
  const q = st?.queries?.find((x) => x.queryKey?.[0]?.scope === "search");
  return { docs: q?.state?.data?.docs ?? [], queryKey: q?.queryKey };
}

// Does location actually filter? Compare first doc locations.
for (const loc of ["0.100001", "0.100018", "0.100011"]) {
  const r = await get(`https://www.tori.fi/recommerce/forsale/search?q=pyörä&location=${loc}`);
  const { docs, queryKey } = toriSearch(r.text);
  console.log(`location=${loc} -> docs=${docs.length} first=${docs[0]?.location ?? "-"} qk=${JSON.stringify(queryKey?.[0]?.searchParams)}`);
}
// no location
const r0 = await get("https://www.tori.fi/recommerce/forsale/search?q=pyörä");
const s0 = toriSearch(r0.text);
console.log(`no location -> docs=${s0.docs.length} first=${s0.docs[0]?.location ?? "-"}`);
