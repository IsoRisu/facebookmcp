import { chromium } from "playwright";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ userAgent: UA, locale: "fi-FI", viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
await page.goto("https://www.vinted.fi/catalog?search_text=laptop", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);

for (const testid of ["catalog--catalog-filter--trigger", "catalog--status-filter--trigger"]) {
  await page.locator(`[data-testid="${testid}"]`).click();
  await page.waitForTimeout(1200);
  // dump option elements with their values/attrs
  const opts = await page.locator("[role=option]:visible, [data-testid*='option' i]:visible, label:visible").evaluateAll((els) =>
    els.map((e) => ({
      text: e.textContent?.trim().slice(0, 40),
      testid: e.dataset.testid,
      value: e.value,
      attrs: Object.fromEntries([...e.attributes].filter((a) => /value|data-/.test(a.name)).map((a) => [a.name, a.value])),
    })).slice(0, 14)
  );
  console.log(`=== ${testid} ===`);
  console.log(JSON.stringify(opts, null, 1));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
}
await browser.close();