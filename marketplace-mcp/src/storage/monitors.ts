import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";

export type MonitorSite = "facebook" | "tori" | "vinted";

export interface SavedMonitor {
  id: string;
  name: string;
  site: MonitorSite;
  params: Record<string, unknown>;
  seenIds: string[];
  createdAt: string;
  lastChecked: string | null;
}

const STORAGE_DIR =
  process.env.MONITORS_DIR ?? path.join(os.homedir(), ".marketplace-mcp");
const MONITORS_FILE = path.join(STORAGE_DIR, "monitors.json");
// Monitors saved before the project rename live in ~/.fb-marketplace.
const LEGACY_MONITORS_FILE = path.join(
  os.homedir(),
  ".fb-marketplace",
  "monitors.json"
);

function resolveMonitorsFile(): string | null {
  if (fs.existsSync(MONITORS_FILE)) return MONITORS_FILE;
  if (!process.env.MONITORS_DIR && fs.existsSync(LEGACY_MONITORS_FILE)) {
    return LEGACY_MONITORS_FILE;
  }
  return null;
}

function ensureStorageDir() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

export function loadMonitors(): SavedMonitor[] {
  ensureStorageDir();
  const file = resolveMonitorsFile();
  if (!file) {
    return [];
  }
  try {
    const data = fs.readFileSync(file, "utf-8");
    const monitors: SavedMonitor[] = JSON.parse(data);
    // Monitors saved before site support default to facebook
    for (const m of monitors) {
      if (!m.site) m.site = "facebook";
    }
    return monitors;
  } catch {
    return [];
  }
}

export function saveMonitors(monitors: SavedMonitor[]) {
  ensureStorageDir();
  fs.writeFileSync(MONITORS_FILE, JSON.stringify(monitors, null, 2));
}

export function addMonitor(
  name: string,
  site: MonitorSite,
  params: Record<string, unknown>
): SavedMonitor {
  const monitors = loadMonitors();

  // Check for duplicate name
  const existing = monitors.find((m) => m.name === name);
  if (existing) {
    throw new Error(`Monitor "${name}" already exists. Choose a different name.`);
  }

  const monitor: SavedMonitor = {
    id: crypto.randomUUID(),
    name,
    site,
    params,
    seenIds: [],
    createdAt: new Date().toISOString(),
    lastChecked: null,
  };

  monitors.push(monitor);
  saveMonitors(monitors);
  return monitor;
}

export function getMonitor(name: string): SavedMonitor | undefined {
  return loadMonitors().find((m) => m.name === name);
}

export function updateMonitorSeenIds(
  name: string,
  newIds: string[]
): void {
  const monitors = loadMonitors();
  const monitor = monitors.find((m) => m.name === name);
  if (!monitor) return;

  // Keep last 500 seen IDs to prevent unbounded growth
  const combined = [...new Set([...monitor.seenIds, ...newIds])];
  monitor.seenIds = combined.slice(-500);
  monitor.lastChecked = new Date().toISOString();
  saveMonitors(monitors);
}

export function deleteMonitor(name: string): boolean {
  const monitors = loadMonitors();
  const idx = monitors.findIndex((m) => m.name === name);
  if (idx === -1) return false;
  monitors.splice(idx, 1);
  saveMonitors(monitors);
  return true;
}
