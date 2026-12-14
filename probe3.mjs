const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";
async function get(url, opts = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8", ...opts.headers },
    redirect: "follow",
  });
  return { res, text: await res.text() };
}

const tori = await get("https://www.tori.fi/recommerce/forsale/search?q=rechner");
const ts = tori.text;
console.log("=== tori search ===", tori.res.status, tori.res.url, "len:", ts.length);
console.log("ad-card:", ts.includes("ad-card"), "| island json:", /type="application\/json"/.test(ts));
const links = [...ts.matchAll(/href="(\/[^"]{5,80})"/g)].map((m) => m[1]);
console.log("links sample:", [...new Set(links)].slice(0, 12));

const bap = await get("https://www.tori.fi/bap/forsale/search.html?q=rechner");
console.log("\n=== tori bap ===", bap.res.status, bap.res.url, "len:", bap.text.length);
console.log(bap.text.slice(0, 200));

const v = await get("https://www.vinted.fi/");
const vt = v.text;
const apis = [...new Set([...vt.matchAll(/["'](\/api\/[^"']{2,60})["']/g)].map((m) => m[1]))];
console.log("\n=== vinted /api/ strings ===", apis.slice(0, 15));
const forms = [...vt.matchAll(/<form[^>]*action="([^"]*)"/g)].map((m) => m[1]);
console.log("vinted forms:", [...new Set(forms)].slice(0, 5));
