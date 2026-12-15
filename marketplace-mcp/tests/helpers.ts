import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";
import Database from "better-sqlite3";

/**
 * Creates a fake Chrome user-data directory for tests:
 * - `Local State` with an os_crypt.encrypted_key that is a real DPAPI-protected
 *   blob (CryptUnprotectData rejects arbitrary bytes, so we Protect first)
 * - `Default/Network/Cookies` SQLite DB with plain-valued cookie rows
 *
 * Returns the user-data directory path; set CHROME_USER_DATA to it.
 */
export function makeFakeUserDataDir(
  cookies: Array<[string, string]>,
  hostPrefix = ".example.com"
): string {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "fake-chrome-"));
  const profileDir = path.join(userDataDir, "Default", "Network");
  fs.mkdirSync(profileDir, { recursive: true });

  const keyBytes = Buffer.from("k".repeat(32), "binary");
  // DPAPI protect/unprotect only exists on Windows; other platforms read
  // their key from Keychain (macOS) or the fixed "peanuts" password (Linux),
  // so Local State is never consulted there — write the raw key instead.
  const protectedB64 =
    process.platform === "win32"
      ? execSync(
          `powershell -NoProfile -NonInteractive -Command "Add-Type -AssemblyName System.Security; ` +
            `$b=[Convert]::FromBase64String('${keyBytes.toString("base64")}'); ` +
            `$p=[System.Security.Cryptography.ProtectedData]::Protect($b,$null,` +
            `[System.Security.Cryptography.DataProtectionScope]::CurrentUser); ` +
            `[Convert]::ToBase64String($p)"`,
          { stdio: ["pipe", "pipe", "pipe"] }
        )
          .toString()
          .trim()
      : keyBytes.toString("base64");
  const encryptedKey = Buffer.concat([
    Buffer.from("DPAPI", "ascii"),
    Buffer.from(protectedB64, "base64"),
  ]).toString("base64");
  fs.writeFileSync(
    path.join(userDataDir, "Local State"),
    JSON.stringify({ os_crypt: { encrypted_key: encryptedKey } })
  );

  const db = new Database(path.join(profileDir, "Cookies"));
  db.exec(`CREATE TABLE cookies (
    host_key TEXT, name TEXT, value TEXT, encrypted_value BLOB,
    path TEXT, expires_utc INTEGER, is_secure INTEGER, is_httponly INTEGER
  )`);
  const insert = db.prepare(
    `INSERT INTO cookies VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const [name, value] of cookies) {
    insert.run(hostPrefix, name, value, Buffer.alloc(0), "/", 0, 1, 0);
  }
  db.close();

  return userDataDir;
}

/** Sets CHROME_USER_DATA for the duration of one test, restoring it after. */
export function withUserDataDir(
  t: { after: (fn: () => void) => void },
  userDataDir: string
): void {
  const original = process.env.CHROME_USER_DATA;
  process.env.CHROME_USER_DATA = userDataDir;
  t.after(() => {
    if (original === undefined) delete process.env.CHROME_USER_DATA;
    else process.env.CHROME_USER_DATA = original;
  });
}
