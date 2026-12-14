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

// --- Vinted core API ---
console.log("=== core.vinted.fi catalog items ===");
for (const url of [
  "https://core.vinted.fi/api/v2/catalog/items?search_text=laptop&page=1&per_page=3",
  "https://core.vinted.fi/api/v2/catalog/items?search_text=laptop",
]) {
  const r = await get(url, { Accept: "application/json", Cookie: cookieHeader });
  const isJson = r.res.headers.get("content-type")?.includes("json");
  console.log(`${r.res.status} json=${isJson} len=${r.text.length} ${url.slice(30, 90)}`);
  if (isJson && r.res.status === 200) {
    const j = JSON.parse(r.text);
    console.log("keys:", Object.keys(j));
    if (j.items?.length) console.log("item[0]:", JSON.stringify(j.items[0], null, 1).slice(0, 900));
  }
}

// --- Vinted item page ---
console.log("\n=== vinted item page ===");
const item = await get("https://www.vinted.fi/items/11050652443-laptop");
console.log("status:", item.res.status, "len:", item.text.length);
const it = item.text;
// find title / price / description markers
for (const marker of ["item-show", "product-title", "data-testid", "description"]) {
  const idx = it.indexOf(marker);
  console.log(`${marker} idx:`, idx);
}
const titleM = it.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
console.log("h1:", titleM ? titleM[1].replace(/<[^>]+>/g, "").trim().slice(0, 120) : "(none)");
// JSON islands on item page?
const vIslands = [...it.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
console.log("vinted item json islands:", vIslands.length);
for (const [i, m] of vIslands.entries()) {
  console.log(`island[${i}] len=${m[1].trim().length}:`, m[1].trim().slice(0, 120));
}
