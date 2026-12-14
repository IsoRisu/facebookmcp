import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "monitors-test-"));

// --- Main storage dir (MONITORS_DIR override) ---
const mainDir = path.join(tmpRoot, "main");
process.env.MONITORS_DIR = mainDir;
const mod = await import("../src/storage/monitors.js?main");

test("addMonitor persists a new monitor with defaults", () => {
  const monitor = mod.addMonitor("bikes", "tori", { query: "pyörä" });
  assert.ok(monitor.id);
  assert.equal(monitor.name, "bikes");
  assert.equal(monitor.site, "tori");
  assert.deepEqual(monitor.params, { query: "pyörä" });
  assert.deepEqual(monitor.seenIds, []);
  assert.equal(monitor.lastChecked, null);
  assert.ok(fs.existsSync(path.join(mainDir, "monitors.json")));
});

test("addMonitor rejects duplicate names", () => {
  mod.addMonitor("dup-test", "vinted", {});
  assert.throws(() => mod.addMonitor("dup-test", "facebook", {}), /already exists/);
});

test("getMonitor finds saved monitors by name", () => {
  const found = mod.getMonitor("bikes");
  assert.ok(found);
  assert.equal(found.site, "tori");
  assert.equal(mod.getMonitor("nope"), undefined);
});

test("updateMonitorSeenIds merges, dedupes, and caps at 500", () => {
  mod.addMonitor("cap-test", "facebook", { query: "q" });
  const many = Array.from({ length: 600 }, (_, i) => `id-${i}`);
  mod.updateMonitorSeenIds("cap-test", many);
  let monitor = mod.getMonitor("cap-test");
  assert.ok(monitor);
  assert.equal(monitor.seenIds.length, 500);
  assert.equal(monitor.seenIds[0], "id-100"); // oldest trimmed
  assert.equal(monitor.seenIds[499], "id-599");
  assert.ok(monitor.lastChecked);

  // Second update merges without duplicates; cap still holds at 500
  mod.updateMonitorSeenIds("cap-test", ["id-599", "id-new"]);
  monitor = mod.getMonitor("cap-test");
  assert.equal(monitor.seenIds.length, 500);
  assert.ok(monitor.seenIds.includes("id-new"));
  assert.equal(monitor.seenIds.filter((id) => id === "id-599").length, 1);
});

test("updateMonitorSeenIds on unknown monitor is a no-op", () => {
  mod.updateMonitorSeenIds("ghost", ["a"]); // must not throw
});

test("deleteMonitor removes and reports existence", () => {
  mod.addMonitor("temp-delete", "vinted", {});
  assert.equal(mod.deleteMonitor("temp-delete"), true);
  assert.equal(mod.getMonitor("temp-delete"), undefined);
  assert.equal(mod.deleteMonitor("temp-delete"), false);
});

// --- Legacy fallback (~/.fb-marketplace, pre-rename location) ---
const legacyHome = path.join(tmpRoot, "legacy-home");
const legacyFile = path.join(legacyHome, ".fb-marketplace", "monitors.json");
fs.mkdirSync(path.dirname(legacyFile), { recursive: true });
fs.writeFileSync(
  legacyFile,
  JSON.stringify([{ id: "old-1", name: "old", params: {}, seenIds: [], createdAt: "x", lastChecked: null }])
);
process.env.USERPROFILE = legacyHome;
process.env.HOME = legacyHome;
delete process.env.MONITORS_DIR;
const legacy = await import("../src/storage/monitors.js?legacy");

test("loadMonitors falls back to the legacy ~/.fb-marketplace file", () => {
  const monitors = legacy.loadMonitors();
  assert.equal(monitors.length, 1);
  assert.equal(monitors[0].name, "old");
});

test("monitors saved before site support migrate to facebook", () => {
  const monitors = legacy.loadMonitors();
  assert.equal(monitors[0].site, "facebook");
});
