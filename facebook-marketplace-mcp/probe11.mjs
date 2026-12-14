import { chromium } from "playwright";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Vinted item page markup ---
const item = await get("https://www.vinted.fi/items/11050652443-laptop");
const it = item.text;
console.log("=== vinted item testids ===");
const testids = [...new Set([...it.matchAll(/data-testid="([^"]+)"/g)].map((m) => m[1]))];
console.log(testids.slice(0, 30));
// price
const priceM = it.match(/data-testid="product-price"[^>]*>([\s\S]{0,200}?)</);
console.log("price testid:", priceM ? priceM[1].replace(/<[^>]+>/g, "").trim().slice(0, 80) : "(none)");
// description section
const descIdx = it.indexOf("description");
console.log("\ndescription context:", it.slice(descIdx - 100, descIdx + 400).replace(/\s+/g, " ").slice(0, 450));

// --- Vinted scroll capture (pagination API) ---
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI" });
const page = await ctx.newPage();
const reqs = [];
page.on("request", (r) => {
  const u = r.url();
  if (/api\.edge|core\.vinted|\/api\//.test(u) && !u.includes(".js") && !u.includes(".css")) {
    reqs.push(r.method() + " " + u.slice(0, 150));
  }
});
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
await page.mouse.wheel(0, 8000);
await page.waitForTimeout(4000);
console.log("\n=== vinted scroll API calls ===");
console.log([...new Set(reqs)].slice(0, 15));
await browser.close();

// --- Tori item page markup ---
const tori = await get("https://www.tori.fi/recommerce/forsale/item/50914031");
const tt = tori.text;
console.log("\n=== tori item ===", tori.res.status, "len:", tt.length);
const tTestids = [...new Set([...tt.matchAll(/data-testid="([^"]+)"/g)].map((m) => m[1]))];
console.log("testids:", tTestids.slice(0, 25));
// price & description markers
for (const marker of ["item-price", "price", "description", "seller", "ad-description"]) {
  const idx = tt.indexOf(marker);
  if (idx > 0) console.log(`${marker} @${idx}:`, tt.slice(idx - 80, idx + 200).replace(/\s+/g, " ").slice(0, 250));
}
