const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

// --- Tori islands ---
const tori = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const islands = [...tori.text.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];

function b64json(s) {
  try {
    return JSON.parse(Buffer.from(s.trim(), "base64").toString("utf8"));
  } catch {
    return null;
  }
}

// island[1]: {api, url}
const i1 = islands[1][1].trim();
console.log("=== tori island[1] ===");
try {
  console.log(JSON.stringify(JSON.parse(i1), null, 1).slice(0, 400));
} catch {
  console.log(i1.slice(0, 200));
}

// island[3]: base64 {apiUrl:...}
const i3 = b64json(islands[3][1]);
console.log("\n=== tori island[3] ===");
console.log(JSON.stringify(i3, null, 1).slice(0, 500));

// island[4]: big dehydrated state
const i4 = b64json(islands[4][1]);
console.log("\n=== tori island[4] structure ===");
if (i4) {
  console.log("top keys:", Object.keys(i4));
  if (i4.queries?.length) {
    const q = i4.queries[0];
    console.log("query[0] keys:", Object.keys(q));
    console.log("query[0] queryKey:", JSON.stringify(q.queryKey)?.slice(0, 200));
    if (q.state) {
      console.log("state keys:", Object.keys(q.state));
      const dataStr = JSON.stringify(q.state.data);
      console.log("state.data length:", dataStr?.length);
      console.log("state.data preview:", dataStr?.slice(0, 600));
    }
  }
}

// --- Vinted API guesses ---
console.log("\n=== vinted api guesses ===");
for (const url of [
  "https://www.vinted.fi/api/v2/catalog/items/search?search_text=laptop",
  "https://www.vinted.fi/api/v1/catalog/items?search_text=laptop",
  "https://www.vinted.fi/api/v2/items?search_text=laptop",
]) {
  const r = await get(url);
  const isJson = r.res.headers.get("content-type")?.includes("json");
  console.log(`${r.res.status} json=${isJson} ${url} len=${r.text.length}`);
  if (isJson && r.res.status === 200) console.log("  body:", r.text.slice(0, 300));
}
