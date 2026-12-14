#!/usr/bin/env tsx

/**
 * Probe script: discovers what APIs tori.fi and vinted.fi expose,
 * so we can decide how to implement their MCP clients.
 */

import { extractChromeCookies, cookiesToHeader } from "../src/facebook/auth.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

async function probe(domain: string, urls: string[]) {
  console.log(`\n========== ${domain} ==========`);
  let cookies;
  try {
    cookies = extractChromeCookies(domain, "Default");
    console.log(`cookies: ${cookies.length}`);
    const names = cookies.map((c) => c.name).join(", ");
    console.log(`cookie names: ${names.slice(0, 300)}`);
  } catch (e) {
    console.log(`cookie extraction failed: ${(e as Error).message}`);
    return;
  }

  const header = cookiesToHeader(cookies);

  for (const url of urls) {
    console.log(`\n--- GET ${url} ---`);
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": UA,
          Cookie: header,
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
        },
        redirect: "follow",
      });
      console.log(`status: ${res.status} ${res.statusText}`);
      const text = await res.text();
      console.log(`length: ${text.length}`);

      // Look for embedded JSON blobs
      const nextData = text.match(
        /<script id="__NEXT_DATA__" type="application\/json"[^>]*>([\s\S]*?)<\/script>/
      );
      if (nextData) {
        console.log(`__NEXT_DATA__ found, length ${nextData[1].length}`);
        try {
          const data = JSON.parse(nextData[1]);
          console.log(`__NEXT_DATA__ keys: ${Object.keys(data).join(", ")}`);
          if (data.props?.pageProps) {
            console.log(
              `pageProps keys: ${Object.keys(data.props.pageProps).join(", ")}`
            );
          }
        } catch {
          console.log("(parse failed)");
        }
      }

      // Look for other JSON script tags
      const jsonScripts = text.match(
        /<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g
      );
      if (jsonScripts) {
        console.log(`application/json script tags: ${jsonScripts.length}`);
      }

      // Look for API hints
      const apiHints = text.match(/https?:\/\/[a-z0-9.-]*(api|graphql)[a-z0-9./-]*/gi);
      if (apiHints) {
        const unique = [...new Set(apiHints)].slice(0, 15);
        console.log(`API-like URLs in HTML:\n  ${unique.join("\n  ")}`);
      }

      // Title
      const title = text.match(/<title[^>]*>([^<]+)<\/title>/);
      if (title) console.log(`title: ${title[1]}`);
    } catch (e) {
      console.log(`fetch failed: ${(e as Error).message}`);
    }
  }
}

async function probeApi(domain: string, urls: string[]) {
  console.log(`\n========== API probes ${domain} ==========`);
  let cookies;
  try {
    cookies = extractChromeCookies(domain, "Default");
  } catch {
    console.log("no cookies");
    return;
  }
  const header = cookiesToHeader(cookies);

  for (const url of urls) {
    console.log(`\n--- GET ${url} ---`);
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": UA,
          Cookie: header,
          Accept: "application/json",
        },
        redirect: "follow",
      });
      console.log(`status: ${res.status}`);
      const text = await res.text();
      console.log(`length: ${text.length}`);
      console.log(`preview: ${text.slice(0, 600)}`);
    } catch (e) {
      console.log(`fetch failed: ${(e as Error).message}`);
    }
  }
}

await probe("tori.fi", [
  "https://www.tori.fi/",
  "https://www.tori.fi/search?q=laptop",
]);

await probe("vinted.fi", [
  "https://www.vinted.fi/",
  "https://www.vinted.fi/catalog/2?search_text=laptop",
]);

await probeApi("vinted.fi", [
  "https://www.vinted.fi/api/v2/items?search_text=laptop&page=1&per_page=5",
  "https://www.vinted.fi/api/v2/catalog/categories",
]);

await probeApi("tori.fi", [
  "https://www.tori.fi/api/search?q=laptop",
  "https://api.tori.fi/api/v1/search?q=laptop",
]);