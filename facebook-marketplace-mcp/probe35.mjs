const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}
const strip = (s) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

// --- Tori: seller section after Käyttäjäprofiili h2 ---
const t = await get("https://www.tori.fi/recommerce/forsale/item/50914031");
const kpIdx = t.text.indexOf('<h2 class="sr-only">Käyttäjäprofiili</h2>');
console.log("=== tori seller section (raw 1200) ===");
console.log(t.text.slice(kpIdx, kpIdx + 1200).replace(/\s+/g, " ").slice(0, 1100));

// --- Vinted: description paragraph search ---
const v = await get("https://www.vinted.fi/items/11050652443-laptop");
const vt = v.text;
// find the longest text paragraph between h1 and "Toimitus"
const h1Idx = vt.indexOf("<h1");
const toimitusIdx = vt.indexOf(">Toimitus<");
console.log("\n=== vinted h1..Toimitus region, stripped ===");
console.log(strip(vt.slice(h1Idx, toimitusIdx > 0 ? toimitusIdx : h1Idx + 8000)).slice(0, 1500));