const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8" },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

const v = await get("https://www.vinted.fi/catalog?search_text=laptop");
const scripts = [...v.text.matchAll(/<script[^>]*src="([^"]+\.js[^"]*)"/g)].map((m) => m[1]);
console.log("=== vinted scripts ===", scripts.length);
console.log(scripts.slice(0, 8));

// grep a few bundles for API path patterns
const apiPaths = new Set();
for (const src of scripts.slice(0, 6)) {
  try {
    const r = await get(src.startsWith("http") ? src : "https://www.vinted.fi" + src);
    const paths = [...r.text.matchAll(/["'](\/?(?:vas-search|api\/v\d)\/[a-z_\/]+)["']/g)].map((m) => m[1]);
    paths.forEach((p) => apiPaths.add(p));
  } catch {}
}
console.log("\n=== api paths in bundles ===");
console.log([...apiPaths].slice(0, 30));
