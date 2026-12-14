import { chromium } from "playwright";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI", viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
const reqs = [];
page.on("request", (r) => {
  const u = r.url();
  if (/api\.edge|core\.vinted|vas-search/.test(u)) reqs.push(r.method() + " " + u.slice(0, 180));
});
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);

// find filter buttons
const btns = await page.locator("button").evaluateAll((els) =>
  els
    .map((e) => ({ text: e.textContent?.trim().slice(0, 40), testid: e.dataset.testid, aria: e.getAttribute("aria-label") }))
    .filter((b) => b.text || b.testid || b.aria)
    .slice(0, 30)
);
console.log("=== buttons ===");
for (const b of btns) console.log(JSON.stringify(b));

// click anything filter-ish
const filterBtn = page
  .locator('button:has-text("Suodata"), button:has-text("Filter"), [data-testid*="filter" i] button, button[data-testid*="filter" i]')
  .first();
if ((await filterBtn.count()) > 0) {
  await filterBtn.click();
  await page.waitForTimeout(2500);
  const inputs = await page.locator("input:visible").evaluateAll((els) =>
    els.map((e) => ({ name: e.name, ph: e.placeholder, testid: e.dataset.testid, type: e.type })).slice(0, 20)
  );
  console.log("\n=== inputs after filter click ===");
  console.log(JSON.stringify(inputs, null, 1));
  console.log("\n=== url ===", page.url());
} else {
  console.log("\nno filter button found");
}
console.log("\n=== api calls ===");
console.log([...new Set(reqs)].slice(0, 12));
await browser.close();
