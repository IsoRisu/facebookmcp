#!/usr/bin/env tsx

/**
 * Query Capture Script
 *
 * Launches a browser, navigates Facebook Marketplace, and intercepts
 * GraphQL requests to discover current doc_id values.
 *
 * Prerequisites:
 *   npm install -D playwright
 *   npx playwright install chromium
 *
 * Usage:
 *   npm run capture-queries
 *
 * This will:
 * 1. Open Chromium with your Chrome profile (so you're logged in)
 * 2. Navigate to Facebook Marketplace
 * 3. Perform a sample search
 * 4. Log all GraphQL doc_ids it finds
 * 5. Save them to src/facebook/queries.ts
 */

import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
import { getBrowserUserDataDirs } from "../src/facebook/auth.js";

const CHROME_USER_DATA =
  getBrowserUserDataDirs().find((d) => fs.existsSync(d)) ??
  getBrowserUserDataDirs()[0];

interface CapturedQuery {
  docId: string;
  operationName: string;
  variables: string;
  responsePreview: string;
  timestamp: number;
}

async function main() {
  console.log("🔍 Launching browser to capture GraphQL queries...\n");

  const captured: CapturedQuery[] = [];

  const contextOptions = {
    headless: false,
    args: ["--disable-blink-features=AutomationControlled"],
  };
  let browser;
  try {
    browser = await chromium.launchPersistentContext(CHROME_USER_DATA, {
      ...contextOptions,
      channel: "chrome",
    });
  } catch {
    // Chrome not installed (e.g. Edge-only Windows machines)
    browser = await chromium.launchPersistentContext(CHROME_USER_DATA, {
      ...contextOptions,
      channel: "msedge",
    });
  }

  const page = browser.pages()[0] ?? (await browser.newPage());

  // Intercept GraphQL requests (and their responses, so we can see the
  // exact selection-set shape Facebook returns for each doc_id).
  page.on("request", async (req) => {
    const url = req.url();
    if (!url.includes("/api/graphql")) return;
    const postData = req.postData() ?? "";
    const params = new URLSearchParams(postData);
    const docId = params.get("doc_id") ?? "";
    if (!docId) return;
    const variables = params.get("variables") ?? "{}";

    let responsePreview = "";
    try {
      const res = await req.response();
      if (res) {
        const body = await res.text();
        responsePreview = body.slice(0, 1500);
      }
    } catch {
      // response may not be available yet
    }

    // Try to guess operation name from variables / response
    let opName = "unknown";
    try {
      const vars = JSON.parse(variables);
      if (vars.params?.bqf?.callsite === "COMMERCE_MKTPLACE_WWW") {
        opName = "marketplace_search";
      } else if (vars.params?.caller === "MARKETPLACE") {
        opName = "city_street_search";
      } else if (vars.targetId) {
        opName = "listing_detail";
      }
    } catch {
      // ignore parse errors
    }
    if (opName === "unknown" && responsePreview.includes("marketplace_search")) {
      opName = "marketplace_search";
    }

    captured.push({
      docId,
      operationName: opName,
      variables: variables.slice(0, 500),
      responsePreview,
      timestamp: Date.now(),
    });

    console.log(`📡 Captured: doc_id=${docId} op=${opName}`);
  });

  console.log("Navigating to Facebook Marketplace...");
  try {
    await page.goto("https://www.facebook.com/marketplace/", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
  } catch {
    // Facebook may keep the network busy; domcontentloaded is enough.
    console.log("(goto timed out waiting for network — continuing anyway)");
  }
  await page.waitForTimeout(5000);

  // Navigate directly to a search page — more reliable than guessing the
  // search-box locator; the search query fires on page load.
  console.log("\nNavigating to a search page (/marketplace/search?query=laptop)...");
  try {
    await page.goto("https://www.facebook.com/marketplace/search?query=laptop", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
  } catch {
    console.log("(search goto timed out — continuing anyway)");
  }
  await page.waitForTimeout(8000);

  // Find a listing link on the search results page and open it, so the
  // listing-detail query is captured too.
  try {
    const link = page.locator('a[href*="/marketplace/item/"]').first();
    if (await link.isVisible({ timeout: 5000 })) {
      const href = await link.getAttribute("href");
      console.log(`\nOpening listing: ${href}`);
      await page.goto(href!.startsWith("http") ? href! : `https://www.facebook.com${href}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      await page.waitForTimeout(8000);
    } else {
      console.log("\nNo listing link found on search page — skipping detail capture.");
    }
  } catch {
    console.log("\nCould not open a listing (continuing).");
  }

  console.log("\n⏳ Waiting 15 seconds for any remaining queries...\n");
  await page.waitForTimeout(15000);

  await browser.close();

  // Deduplicate and display results
  const unique = new Map<string, CapturedQuery>();
  for (const q of captured) {
    const key = `${q.docId}-${q.operationName}`;
    if (!unique.has(key)) {
      unique.set(key, q);
    }
  }

  console.log("\n\n=== Captured GraphQL Queries ===\n");
  for (const q of unique.values()) {
    console.log(`doc_id: ${q.docId}`);
    console.log(`  operation: ${q.operationName}`);
    console.log(`  variables: ${q.variables}`);
    console.log(`  response: ${q.responsePreview.slice(0, 400)}`);
    console.log();
  }

  // Save to a JSON file for reference
  const outputPath = path.join(
    import.meta.dirname ?? ".",
    "..",
    "captured-queries.json"
  );
  fs.writeFileSync(
    outputPath,
    JSON.stringify([...unique.values()], null, 2)
  );
  console.log(`\nSaved to ${outputPath}`);
  console.log(
    "\nUpdate src/facebook/queries.ts with the new doc_id values if they changed."
  );
}

main().catch(console.error);
