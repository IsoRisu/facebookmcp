/**
 * Browser cookie extraction shared by all three marketplace clients.
 *
 * Reads the Chrome/Edge cookie SQLite DB directly (no browser at runtime)
 * and decrypts values with the platform key store: Keychain on macOS,
 * DPAPI via PowerShell on Windows, fixed "peanuts" password on Linux.
 */
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import Database from "better-sqlite3";

export interface BrowserCookie {
  host: string;
  name: string;
  value: string;
  path: string;
  expires: number;
  secure: boolean;
  httpOnly: boolean;
}

const CHROME_SALT = "saltysalt";
const CHROME_ITERATIONS = 1003;
const CHROME_KEY_LENGTH = 16;
const CHROME_IV = Buffer.alloc(16, " ");

/**
 * Browser user-data directories to search, in priority order.
 * The first one whose cookie DB exists wins; CHROME_USER_DATA overrides all.
 */
export function getBrowserUserDataDirs(): string[] {
  if (process.env.CHROME_USER_DATA) {
    return [process.env.CHROME_USER_DATA];
  }
  const local = process.env.LOCALAPPDATA ?? "";
  switch (process.platform) {
    case "win32":
      return [
        path.join(local, "Google", "Chrome", "User Data"),
        path.join(local, "Google", "Chrome for Testing", "User Data"),
        path.join(local, "Microsoft", "Edge", "User Data"),
      ];
    case "darwin":
      return [
        path.join(os.homedir(), "Library", "Application Support", "Google", "Chrome"),
      ];
    default:
      return [path.join(os.homedir(), ".config", "google-chrome")];
  }
}

function getCookieDbPath(userDataDir: string, profile = "Default"): string {
  const base = path.join(userDataDir, profile);
  // Chrome 96+ moved the cookie DB into a Network subfolder (all platforms).
  const networkPath = path.join(base, "Network", "Cookies");
  if (fs.existsSync(networkPath)) return networkPath;
  return path.join(base, "Cookies");
}

/** macOS: AES key derived from the Keychain "Chrome Safe Storage" password. */
function getMacOsChromeKey(): Buffer {
  try {
    const password = execSync(
      'security find-generic-password -w -s "Chrome Safe Storage" -a "Chrome"',
      { stdio: ["pipe", "pipe", "pipe"] }
    )
      .toString()
      .trim();
    return crypto.pbkdf2Sync(
      password,
      CHROME_SALT,
      CHROME_ITERATIONS,
      CHROME_KEY_LENGTH,
      "sha1"
    );
  } catch {
    throw new Error(
      "Failed to get Chrome password from Keychain. " +
        "Make sure Chrome is installed and you approve the Keychain prompt."
    );
  }
}

/** Linux: Chrome uses the fixed "peanuts" basic-text password. */
function getLinuxChromeKey(): Buffer {
  return crypto.pbkdf2Sync(
    "peanuts",
    CHROME_SALT,
    CHROME_ITERATIONS,
    CHROME_KEY_LENGTH,
    "sha1"
  );
}

/**
 * Windows: AES key stored in Local State, protected by DPAPI.
 * Decrypts it with a single PowerShell (CryptUnprotectData) call.
 */
function getWindowsChromeKey(userDataDir: string): Buffer {
  const localStatePath = path.join(userDataDir, "Local State");
  let encryptedKeyB64: string;
  try {
    const localState = JSON.parse(fs.readFileSync(localStatePath, "utf-8"));
    encryptedKeyB64 = localState?.os_crypt?.encrypted_key;
  } catch {
    throw new Error(
      `Failed to read browser Local State at ${localStatePath}. ` +
        "Make sure the browser has been launched at least once."
    );
  }
  if (!encryptedKeyB64) {
    throw new Error(
      `No os_crypt.encrypted_key in ${localStatePath}. ` +
        "Launch the browser once so it can create its encryption key."
    );
  }

  // Strip the leading "DPAPI" marker Chrome prepends before the DPAPI blob.
  const raw = Buffer.from(encryptedKeyB64, "base64");
  const payload =
    raw.slice(0, 5).toString("ascii") === "DPAPI" ? raw.slice(5) : raw;

  const psCommand =
    "Add-Type -AssemblyName System.Security; " +
    `$b=[Convert]::FromBase64String('${payload.toString("base64")}'); ` +
    "$k=[System.Security.Cryptography.ProtectedData]::Unprotect($b,$null," +
    "[System.Security.Cryptography.DataProtectionScope]::CurrentUser); " +
    "[Convert]::ToBase64String($k)";

  try {
    const out = execSync(
      `powershell -NoProfile -NonInteractive -Command "${psCommand}"`,
      { stdio: ["pipe", "pipe", "pipe"] }
    )
      .toString()
      .trim();
    return Buffer.from(out, "base64");
  } catch {
    throw new Error(
      "Failed to decrypt the Chrome key via DPAPI (PowerShell). " +
        "This usually means the key is app-bound — launch the browser once " +
        "and try again."
    );
  }
}

/** Batch-decrypt legacy per-cookie DPAPI values (older Chrome on Windows). */
function decryptDpapiBatch(values: Map<string, Buffer>): Map<string, string> {
  const result = new Map<string, string>();
  if (values.size === 0) return result;

  const input: Record<string, string> = {};
  for (const [id, buf] of values) input[id] = buf.toString("base64");

  const tmpIn = path.join(os.tmpdir(), `chrome_dpapi_in_${Date.now()}.json`);
  const tmpOut = path.join(os.tmpdir(), `chrome_dpapi_out_${Date.now()}.json`);
  fs.writeFileSync(tmpIn, JSON.stringify(input));

  const psCommand =
    "$ErrorActionPreference='Stop'; " +
    "Add-Type -AssemblyName System.Security; " +
    `$items=Get-Content -Raw -LiteralPath '${tmpIn}' | ConvertFrom-Json; ` +
    "$out=@{}; " +
    "foreach($p in $items.PSObject.Properties){ " +
    "$bytes=[Convert]::FromBase64String($p.Value); " +
    "$dec=[System.Security.Cryptography.ProtectedData]::Unprotect($bytes,$null," +
    "[System.Security.Cryptography.DataProtectionScope]::CurrentUser); " +
    "$out[$p.Name]=[Convert]::ToBase64String($dec) }; " +
    `if($out.Count -gt 0){ $out | ConvertTo-Json -Compress -Depth 3 | ` +
    `Set-Content -LiteralPath '${tmpOut}' -NoNewline }`;

  try {
    execSync(
      `powershell -NoProfile -NonInteractive -Command "${psCommand}"`,
      { stdio: ["pipe", "pipe", "pipe"] }
    );
    if (fs.existsSync(tmpOut)) {
      const parsed = JSON.parse(fs.readFileSync(tmpOut, "utf-8"));
      for (const [id, b64] of Object.entries(parsed)) {
        result.set(id, Buffer.from(b64 as string, "base64").toString("utf8"));
      }
    }
  } finally {
    fs.rmSync(tmpIn, { force: true });
    fs.rmSync(tmpOut, { force: true });
  }

  return result;
}

function stripHostHashPrefix(decoded: Buffer): Buffer {
  // Chrome prepends a 32-byte SHA-256 of the host_key before encrypting.
  return decoded.length > 32 ? decoded.slice(32) : decoded;
}

function decryptCbc(encrypted: Buffer, key: Buffer): string {
  const data = encrypted.slice(3); // strip "v10"/"v11" prefix
  const decipher = crypto.createDecipheriv("aes-128-cbc", key, CHROME_IV);
  decipher.setAutoPadding(false);
  const decoded = stripHostHashPrefix(
    Buffer.concat([decipher.update(data), decipher.final()])
  );
  return decoded.toString("utf8");
}

function decryptGcm(encrypted: Buffer, key: Buffer): string {
  // Windows Chrome: "v10" + 12-byte nonce + ciphertext + 16-byte GCM tag.
  const data = encrypted.slice(3);
  const nonce = data.slice(0, 12);
  const tag = data.slice(data.length - 16);
  const ct = data.slice(12, data.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAuthTag(tag);
  const decoded = stripHostHashPrefix(
    Buffer.concat([decipher.update(ct), decipher.final()])
  );
  return decoded.toString("utf8");
}

export function extractChromeCookies(
  domain: string,
  profile = "Default"
): BrowserCookie[] {
  const userDataDirs = getBrowserUserDataDirs();
  let cookiePath: string | null = null;
  let userDataDir = "";
  for (const dir of userDataDirs) {
    const candidate = getCookieDbPath(dir, profile);
    if (fs.existsSync(candidate)) {
      cookiePath = candidate;
      userDataDir = dir;
      break;
    }
  }
  if (!cookiePath) {
    throw new Error(
      `No Chrome cookie database found. Checked:\n` +
        userDataDirs.map((d) => `  ${getCookieDbPath(d, profile)}`).join("\n") +
        `\nMake sure Chrome (or Edge) is installed and the profile exists, ` +
        "or set CHROME_USER_DATA to your browser user-data directory."
    );
  }

  // The browser locks the DB while running — copy it (plus WAL files) first.
  const tmpPath = path.join(os.tmpdir(), `chrome_cookies_${Date.now()}`);
  fs.copyFileSync(cookiePath, tmpPath);
  for (const suffix of ["-wal", "-shm"]) {
    if (fs.existsSync(cookiePath + suffix)) {
      fs.copyFileSync(cookiePath + suffix, tmpPath + suffix);
    }
  }

  let key: Buffer;
  switch (process.platform) {
    case "win32":
      key = getWindowsChromeKey(userDataDir);
      break;
    case "darwin":
      key = getMacOsChromeKey();
      break;
    default:
      key = getLinuxChromeKey();
      break;
  }

  let db: Database.Database;
  try {
    db = new Database(tmpPath, { readonly: true });
  } catch {
    throw new Error(`Failed to open cookie database at ${tmpPath}`);
  }

  try {
    const rows = db
      .prepare(
        `SELECT host_key, name, value, encrypted_value, path, expires_utc,
                is_secure, is_httponly
         FROM cookies
         WHERE host_key LIKE ?`
      )
      .all(`%${domain}`) as Array<{
      host_key: string;
      name: string;
      value: string;
      encrypted_value: Buffer;
      path: string;
      expires_utc: number;
      is_secure: number;
      is_httponly: number;
    }>;

    // Legacy Windows Chrome encrypts each value with DPAPI directly.
    const dpapiEntries = new Map<string, Buffer>();
    rows.forEach((row, i) => {
      if (
        !row.value &&
        row.encrypted_value &&
        row.encrypted_value.length > 0 &&
        row.encrypted_value.slice(0, 5).toString("ascii") === "DPAPI"
      ) {
        dpapiEntries.set(String(i), row.encrypted_value);
      }
    });
    const dpapiResults =
      process.platform === "win32" ? decryptDpapiBatch(dpapiEntries) : new Map<string, string>();

    return rows.map((row, i) => {
      let value = row.value;
      if (!value && row.encrypted_value && row.encrypted_value.length > 0) {
        const prefix = row.encrypted_value.slice(0, 3).toString("ascii");
        if (prefix === "v10" || prefix === "v11") {
          value =
            process.platform === "win32"
              ? decryptGcm(row.encrypted_value, key)
              : decryptCbc(row.encrypted_value, key);
        } else if (dpapiEntries.has(String(i))) {
          value = dpapiResults.get(String(i)) ?? "";
        } else {
          value = row.encrypted_value.toString("utf8");
        }
      }
      return {
        host: row.host_key,
        name: row.name,
        value,
        path: row.path,
        expires: row.expires_utc,
        secure: !!row.is_secure,
        httpOnly: !!row.is_httponly,
      };
    });
  } finally {
    db.close();
    for (const suffix of ["", "-wal", "-shm"]) {
      try {
        fs.rmSync(tmpPath + suffix, { force: true });
      } catch {
        // cleanup failure is non-fatal
      }
    }
  }
}

export function cookiesToHeader(cookies: BrowserCookie[]): string {
  return cookies
    .map((c) => {
      // Strip non-Latin1 chars — fetch rejects them in Cookie headers
      const safe = c.value.replace(/[^\x00-\xFF]/g, "");
      return `${c.name}=${safe}`;
    })
    .join("; ");
}

export function getCookieValue(
  cookies: BrowserCookie[],
  name: string
): string | undefined {
  return cookies.find((c) => c.name === name)?.value;
}




