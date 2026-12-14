import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({
  command: "node",
  args: ["dist/index.js"],
});

const client = new Client({ name: "smoke-test", version: "1.0.0" });
await client.connect(transport);

const { tools } = await client.listTools();
console.log("TOOLS:", tools.map((t) => t.name).join(", "));

async function call(name, args) {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content?.[0]?.text ?? "(no content)";
  console.log(`\n=== ${name} ${JSON.stringify(args)} ===`);
  console.log(text.slice(0, 700));
  return res;
}

const toriRes = await call("tori_search_listings", { query: "pyörä", limit: 3 });
const toriId = toriRes.content[0].text.match(/item\/(\d+)/)?.[1];
if (toriId) await call("tori_get_listing", { listing_id: toriId });

const vintedRes = await call("vinted_search_listings", { query: "laptop", limit: 3 });
const vintedId = vintedRes.content[0].text.match(/items\/(\d+)/)?.[1];
if (vintedId) await call("vinted_get_listing", { listing_id: vintedId });

await call("tori_search_location", { query: "Uusimaa" });
await call("search_listings", { query: "bike", latitude: 60.17, longitude: 24.94, limit: 2 });

await call("monitor_search", { name: "smoke-tori", site: "tori", query: "pyörä" });
await call("monitor_search", { name: "smoke-vinted", site: "vinted", query: "laptop" });
await call("check_monitors", {});
await call("list_monitors", {});
await call("delete_monitor", { name: "smoke-tori" });
await call("delete_monitor", { name: "smoke-vinted" });

await client.close();
console.log("\nSMOKE TEST DONE");