import { extractChromeCookies } from "./dist/facebook/auth.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url, headers = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8", ...headers },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Tori item WITH cookies: seller name visible? ---
const cookies = extractChromeCookies("tori.fi", "Default");
const cookieHeader = cookies.map((c) => `${c.name}=${c.value.replace(/[^\x00-\xFF]/g, "")}`).join("; ");
console.log("tori.fi cookies:", cookies.length);
const t = await get("https://www.tori.fi/recommerce/forsale/item/50914031", { Cookie: cookieHeader });
const kpIdx = t.text.indexOf('<h2 class="sr-only">Käyttäjäprofiili</h2>');
console.log("=== tori seller section WITH cookies ===");
console.log(t.text.slice(kpIdx, kpIdx + 900).replace(/\s+/g, " ").slice(0, 800));

// --- Vinted item: raw HTML around description ---
const v = await get("https://www.vinted.fi/items/11050652443-laptop");
const nbIdx = v.text.indexOf("No battery!");
console.log("\n=== vinted raw around description ===");
console.log(v.text.slice(nbIdx - 600, nbIdx + 300).replace(/\s+/g, " ").slice(0, 800));