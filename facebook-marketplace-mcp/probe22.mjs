import { chromium } from "playwright";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI", viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
const reqs = [];
page.on("request", (r) => {
  const u = r.url();
  if (/api\.edge|core\.vinted|vas-search/.test(u)) reqs.push(r.method() + " " + u.slice(0, 200));
});
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);

// open price filter popover
await page.locator('[data-testid="catalog--price-filter--trigger"]').click();
await page.waitForTimeout(1500);
const popInputs = await page.locator("input:visible").evaluateAll((els) =>
  els.map((e) => ({ name: e.name, ph: e.placeholder, testid: e.dataset.testid, type: e.type, val: e.value })).slice(0, 15)
);
console.log("=== popover inputs ===");
console.log(JSON.stringify(popInputs, null, 1));

// fill min/max price inputs if present
const minInput = page.locator('input[placeholder*="in" i]:visible, input[data-testid*="min" i]:visible').first();
const maxInput = page.locator('input[placeholder*="ax" i]:visible, input[data-testid*="max" i]:visible').first();
console.log("min input:", await minInput.count(), "max input:", await maxInput.count());
// dump all visible inputs with their testids to find price fields
const allVisible = await page.locator("input:visible").evaluateAll((els) =>
  els.map((e) => e.dataset.testid || e.name || e.placeholder || e.type)
);
console.log("all visible input ids:", allVisible.slice(0, 20));

// find buttons in popover (apply/show results)
const popBtns = await page.locator("button:visible").evaluateAll((els) =>
  els.map((e) => ({ text: e.textContent?.trim().slice(0, 30), testid: e.dataset.testid })).slice(0, 20)
);
console.log("\n=== visible buttons ===");
for (const b of popBtns) console.log(JSON.stringify(b));

await browser.close();
