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
const countBoxes = (html) =>
  [...new Set([...html.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1]))].length;
const firstBox = (html) =>
  [...html.matchAll(/data-testid="product-item-id-(\d+)"/g)].map((m) => m[1])[0];

// --- price_from/price_to test ---
console.log("=== vinted price filter ===");
const base = await get("https://www.vinted.fi/catalog?search_text=laptop");
console.log("baseline:", countBoxes(base.text), "first:", firstBox(base.text));
const cheap = await get("https://www.vinted.fi/catalog?search_text=laptop&price_from=5&price_to=20");
console.log("price 5-20:", countBoxes(cheap.text), "first:", firstBox(cheap.text));
const cheap2 = await get("https://www.vinted.fi/catalog?search_text=laptop&price_to=3");
console.log("price <=3:", countBoxes(cheap2.text), "first:", firstBox(cheap2.text));

// --- filter popovers: category, condition, sort ---
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI", viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);

for (const testid of ["catalog--catalog-filter--trigger", "catalog--status-filter--trigger", "catalog--sort-filter--trigger"]) {
  await page.locator(`[data-testid="${testid}"]`).click();
  await page.waitForTimeout(1200);
  const opts = await page.locator("[role=option]:visible, label:visible, [data-testid*='option' i]:visible").evaluateAll((els) =>
    els.map((e) => ({ text: e.textContent?.trim().slice(0, 30), testid: e.dataset.testid, val: e.value })).slice(0, 12)
  );
  console.log(`\n=== ${testid} ===`);
  console.log(JSON.stringify(opts));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
}
await browser.close();
