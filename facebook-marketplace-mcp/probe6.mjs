import { extractChromeCookies } from "./dist/facebook/auth.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

async function get(url, headers = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8", ...headers },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Tori: enumerate dehydrated query keys ---
const tori = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const islands = [...tori.text.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
const i4 = JSON.parse(Buffer.from(islands[4][1].trim(), "base64").toString("utf8"));
console.log("=== tori query keys ===");
for (const q of i4.queries) {
  console.log("-", JSON.stringify(q.queryKey), "| status:", q.state?.status, "| dataLen:", JSON.stringify(q.state?.data)?.length);
}

// --- Tori API probes ---
console.log("\n=== tori search/api probes ===");
const apiBase = "https://www.tori.fi/recommerce/forsale/search/api";
for (const url of [
  `${apiBase}?q=rechner`,
  `${apiBase}/search?q=rechner`,
]) {
  const r = await get(url, { Accept: "application/json" });
  const ct = r.res.headers.get("content-type");
  console.log(`${r.res.status} ct=${ct} ${url} len=${r.text.length}`);
  if (ct?.includes("json")) console.log("  body:", r.text.slice(0, 300));
}

// --- Vinted with Chrome cookies ---
console.log("\n=== vinted with chrome cookies ===");
try {
  const cookies = extractChromeCookies("vinted.fi", "Default");
  console.log("vinted.fi cookies:", cookies.length, cookies.map((c) => c.name).slice(0, 12));
  const header = cookies.map((c) => `${c.name}=${c.value.replace(/[^\x00-\xFF]/g, "")}`).join("; ");
  const r = await get("https://www.vinted.fi/api/v2/catalog/items/search?search_text=laptop", {
    Accept: "application/json",
    Cookie: header,
    Referer: "https://www.vinted.fi/catalog?search_text=laptop",
    "X-Requested-With": "XMLHttpRequest",
  });
  console.log("status:", r.res.status, "ct:", r.res.headers.get("content-type"), "len:", r.text.length);
  if (r.text.startsWith("{") || r.text.startsWith("[")) console.log("  body:", r.text.slice(0, 400));
} catch (e) {
  console.log("cookie error:", e.message);
}

// --- Tori with Chrome cookies (does login change anything?) ---
console.log("\n=== tori with chrome cookies ===");
try {
  const cookies = extractChromeCookies("tori.fi", "Default");
  console.log("tori.fi cookies:", cookies.length, cookies.map((c) => c.name).slice(0, 12));
} catch (e) {
  console.log("cookie error:", e.message);
}
