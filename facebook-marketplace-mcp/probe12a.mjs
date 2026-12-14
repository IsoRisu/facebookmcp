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

const cookies = extractChromeCookies("vinted.fi", "Default");
const cookieHeader = cookies.map((c) => `${c.name}=${c.value.replace(/[^\x00-\xFF]/g, "")}`).join("; ");

console.log("=== vinted api w/ cookies ===");
for (const url of [
  "https://www.vinted.fi/api/v2/catalog/items/search?search_text=laptop",
  "https://www.vinted.fi/api/v2/items/11050652443",
]) {
  const r = await get(url, { Accept: "application/json", Cookie: cookieHeader });
  console.log(`${r.res.status} ${url.slice(24, 80)} len=${r.text.length}`);
  if (r.res.status === 200) console.log("  body:", r.text.slice(0, 300));
}

const item = await get("https://www.vinted.fi/items/11050652443-laptop");
const it = item.text;
console.log("\n=== vinted item price ===");
const euroIdx = it.indexOf("€");
if (euroIdx > 0) console.log(it.slice(euroIdx - 300, euroIdx + 100).replace(/\s+/g, " ").slice(0, 380));
console.log("\n=== vinted user-card ===");
const userIdx = it.indexOf("user-card");
console.log("idx:", userIdx);
if (userIdx > 0) console.log(it.slice(userIdx - 100, userIdx + 400).replace(/\s+/g, " ").slice(0, 450));
