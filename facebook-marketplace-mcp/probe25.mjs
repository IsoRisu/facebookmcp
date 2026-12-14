import { chromium } from "playwright";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI", viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);

// category popover
await page.locator('[data-testid="catalog--catalog-filter--trigger"]').click();
await page.waitForTimeout(1200);
let pop = await page.locator("[role=dialog]:visible, [data-testid*='popover' i]:visible, [class*='popover' i]:visible").first();
if ((await pop.count()) > 0) {
  const html = await pop.innerHTML();
  console.log("=== category popover (first 1200) ===");
  console.log(html.replace(/\s+/g, " ").slice(0, 1200));
} else {
  // dump any newly visible links
  const links = await page.locator("a:visible").evaluateAll((els) =>
    els.map((e) => ({ text: e.textContent?.trim().slice(0, 30), href: e.getAttribute("href") })).slice(0, 25)
  );
  console.log("=== visible links after category click ===");
  console.log(JSON.stringify(links, null, 1));
}
await page.keyboard.press("Escape");
await page.waitForTimeout(500);

// condition popover
await page.locator('[data-testid="catalog--status-filter--trigger"]').click();
await page.waitForTimeout(1200);
pop = await page.locator("[role=dialog]:visible, [data-testid*='popover' i]:visible, [class*='popover' i]:visible").first();
if ((await pop.count()) > 0) {
  const html = await pop.innerHTML();
  console.log("\n=== condition popover (first 1200) ===");
  console.log(html.replace(/\s+/g, " ").slice(0, 1200));
} else {
  const labels = await page.locator("label:visible").evaluateAll((els) =>
    els.map((e) => ({ text: e.textContent?.trim().slice(0, 40), for: e.htmlFor, input: e.querySelector("input")?.value })).slice(0, 15)
  );
  console.log("\n=== visible labels after condition click ===");
  console.log(JSON.stringify(labels, null, 1));
}
await browser.close();
