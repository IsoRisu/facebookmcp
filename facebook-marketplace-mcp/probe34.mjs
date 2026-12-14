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

// --- Vinted item: description + seller ---
const v = await get("https://www.vinted.fi/items/11050652443-laptop");
const vt = v.text;
const kIdx = vt.indexOf("Kuvaus");
console.log("=== vinted around 'Kuvaus' ===");
console.log(strip(vt.slice(kIdx - 200, kIdx + 800)).slice(0, 600));
const memIdx = vt.indexOf("/member/308038845");
console.log("\n=== vinted around member link ===");
console.log(vt.slice(memIdx - 300, memIdx + 300).replace(/\s+/g, " ").slice(0, 500));

// --- Tori item: seller profile link ---
const t = await get("https://www.tori.fi/recommerce/forsale/item/50914031");
const tt = t.text;
const kpIdx = tt.indexOf("Käyttäjäprofiili");
console.log("\n=== tori around Käyttäjäprofiili ===");
console.log(tt.slice(kpIdx - 400, kpIdx + 200).replace(/\s+/g, " ").slice(0, 500));