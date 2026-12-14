import { chromium } from "playwright";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI" });
const page = await ctx.newPage();
const reqs = [];
page.on("request", (r) => {
  const u = r.url();
  if (/api\.edge|core\.vinted|vas-search/.test(u)) reqs.push(r.method() + " " + u.slice(0, 170));
});
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);

// find price filter inputs
const inputs = await page.locator("input").evaluateAll((els) =>
  els.map((e) => ({ name: e.name, ph: e.placeholder, testid: e.dataset.testid, type: e.type })).slice(0, 20)
);
console.log("=== vinted inputs ===");
console.log(JSON.stringify(inputs, null, 1));

// try typing into a price-ish input
const priceInput = page.locator('input[placeholder*="inta" i], input[name*="price" i], input[data-testid*="price" i]').first();
const count = await priceInput.count();
console.log("price input found:", count > 0);
if (count > 0) {
  await priceInput.fill("2");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(4000);
  const boxes = await page.locator('[data-testid^="product-item-id-"]').count();
  console.log("boxes after price filter:", boxes);
}
console.log("\n=== api calls ===");
console.log([...new Set(reqs)].slice(0, 12));
await browser.close();
