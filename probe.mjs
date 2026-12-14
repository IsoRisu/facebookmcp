const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

async function probe(label, url, opts = {}) {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
        ...opts.headers,
      },
      redirect: "follow",
    });
    const text = await res.text();
    console.log(`\n=== ${label} ===`);
    console.log(`Status: ${res.status} | Final URL: ${res.url}`);
    console.log(`Content-Type: ${res.headers.get("content-type")}`);
    console.log(`Body length: ${text.length}`);
    return { res, text };
  } catch (e) {
    console.log(`\n=== ${label} ===\nERROR: ${e.message}`);
    return null;
  }
}

// --- Tori.fi ---
const toriHome = await probe("tori.fi homepage", "https://tori.fi/");
if (toriHome) {
  const t = toriHome.text;
  console.log("__NEXT_DATA__:", t.includes("__NEXT_DATA__"));
  console.log("__NUXT__:", t.includes("__NUXT__"));
  const links = [...t.matchAll(/href="([^"]*haku[^"]*)"/g)].map((m) => m[1]);
  console.log("search links:", [...new Set(links)].slice(0, 8));
  const apis = [...t.matchAll(/https?:\/\/[a-z0-9.-]*(?:api|graphql)[a-z0-9.-]*\.[a-z]{2,}/g)].map((m) => m[0]);
  console.log("api hints:", [...new Set(apis)].slice(0, 8));
}

await probe("tori /haku/?q=", "https://tori.fi/haku/?q=rechner");
await probe("tori /haku/q", "https://tori.fi/haku/rechner");

// --- Vinted.fi ---
const vintedHome = await probe("vinted.fi homepage", "https://www.vinted.fi/");
if (vintedHome) {
  const t = vintedHome.text;
  console.log("__PRELOADED_STATE__:", t.includes("__PRELOADED_STATE__"));
  console.log("__INITIAL_STATE__:", t.includes("__INITIAL_STATE__"));
  const apis = [...t.matchAll(/\/api\/v\d+\/[a-z_\/]+/g)].map((m) => m[0]);
  console.log("api paths:", [...new Set(apis)].slice(0, 10));
}

// Vinted internal API guess
await probe(
  "vinted catalog API",
  "https://www.vinted.fi/api/v2/catalog/items?search_text=laptop&page=1&per_page=3",
  { headers: { Accept: "application/json" } }
);
