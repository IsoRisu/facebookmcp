import { chromium } from "playwright";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI" });

// --- Vinted network capture ---
const page = await ctx.newPage();
const reqs = [];
page.on("request", (r) => {
  const u = r.url();
  if (/\/api\/|graphql|catalog|items/.test(u) && !u.includes(".js") && !u.includes(".css")) {
    reqs.push({ m: r.method(), u: u.slice(0, 160), p: r.postData()?.slice(0, 120) });
  }
});
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(6000);
console.log("=== vinted network requests ===");
for (const r of reqs.slice(0, 25)) console.log(`${r.m} ${r.u}${r.p ? " | body: " + r.p : ""}`);

// --- Tori item island[2] dump ---
const page2 = await ctx.newPage();
const toriReqs = [];
page2.on("request", (r) => {
  const u = r.url();
  if (/\/api|graphql|search/.test(u) && !u.includes(".js") && !u.includes(".css")) {
    toriReqs.push({ m: r.method(), u: u.slice(0, 160) });
  }
});
await page2.goto("https://www.tori.fi/recommerce/forsale/item/50914031", { waitUntil: "domcontentloaded" });
await page2.waitForTimeout(4000);
console.log("\n=== tori item network ===");
for (const r of toriReqs.slice(0, 15)) console.log(`${r.m} ${r.u}`);

const html = await page2.content();
const islands = [...html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
for (const [i, m] of islands.entries()) {
  const body = m[1].trim();
  if (body.startsWith("{") && body.includes("adId")) {
    console.log(`\n=== tori item island[${i}] ===`);
    console.log(body.slice(0, 600));
  }
}

await browser.close();
