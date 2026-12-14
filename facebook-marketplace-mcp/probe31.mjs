import { chromium } from "playwright";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI", viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
const reqs = [];
page.on("request", (r) => {
  if (/catalog|search/.test(r.url()) && !/\.(js|css|png|webp|svg)/.test(r.url())) reqs.push(r.url().slice(0, 160));
});
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);

// status filter popover raw HTML
await page.locator('[data-testid="catalog--status-filter--trigger"]').click();
await page.waitForTimeout(1200);
const popHtml = await page.evaluate(() => {
  const pops = [...document.querySelectorAll("[data-testid*='popover' i], [role='dialog'], [class*='popover' i], [class*='Popover' i]")];
  return pops.map((p) => p.outerHTML.replace(/\s+/g, " ").slice(0, 1500)).join("\n---\n");
});
console.log("=== status popover raw ===");
console.log(popHtml || "(no popover matched)");
await page.keyboard.press("Escape");
await page.waitForTimeout(400);

// catalog filter popover raw HTML
await page.locator('[data-testid="catalog--catalog-filter--trigger"]').click();
await page.waitForTimeout(1200);
const popHtml2 = await page.evaluate(() => {
  const pops = [...document.querySelectorAll("[data-testid*='popover' i], [role='dialog'], [class*='popover' i], [class*='Popover' i]")];
  return pops.map((p) => p.outerHTML.replace(/\s+/g, " ").slice(0, 1500)).join("\n---\n");
});
console.log("\n=== catalog popover raw ===");
console.log(popHtml2 || "(no popover matched)");

console.log("\n=== requests ===");
console.log([...new Set(reqs)].slice(0, 8));
await browser.close();