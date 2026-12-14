import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import {
  extractChromeCookies,
  cookiesToHeader,
  getCookieValue,
  getBrowserUserDataDirs,
} from "../src/auth.js";
import type { BrowserCookie } from "../src/auth.js";
import { makeFakeUserDataDir, withUserDataDir } from "./helpers.js";

test("cookiesToHeader joins name=value pairs with semicolons", () => {
  const cookies: BrowserCookie[] = [
    { host: ".a.com", name: "a", value: "1", path: "/", expires: 0, secure: false, httpOnly: false },
    { host: ".b.com", name: "b", value: "2", path: "/", expires: 0, secure: false, httpOnly: false },
  ];
  assert.equal(cookiesToHeader(cookies), "a=1; b=2");
});

test("cookiesToHeader strips non-Latin1 characters fetch would reject", () => {
  const cookies: BrowserCookie[] = [
    { host: ".a.com", name: "x", value: "ok\u{1F600}emoji", path: "/", expires: 0, secure: false, httpOnly: false },
  ];
  assert.equal(cookiesToHeader(cookies), "x=okemoji");
});

test("getCookieValue finds a cookie by name and returns undefined otherwise", () => {
  const cookies: BrowserCookie[] = [
    { host: ".a.com", name: "c_user", value: "42", path: "/", expires: 0, secure: false, httpOnly: false },
  ];
  assert.equal(getCookieValue(cookies, "c_user"), "42");
  assert.equal(getCookieValue(cookies, "missing"), undefined);
});

test("getBrowserUserDataDirs honors the CHROME_USER_DATA override", () => {
  const original = process.env.CHROME_USER_DATA;
  process.env.CHROME_USER_DATA = "/tmp/fake-chrome";
  try {
    assert.deepEqual(getBrowserUserDataDirs(), ["/tmp/fake-chrome"]);
  } finally {
    if (original === undefined) delete process.env.CHROME_USER_DATA;
    else process.env.CHROME_USER_DATA = original;
  }
});

test("getBrowserUserDataDirs returns platform-specific candidates", () => {
  const original = process.env.CHROME_USER_DATA;
  delete process.env.CHROME_USER_DATA;
  try {
    const dirs = getBrowserUserDataDirs();
    assert.ok(dirs.length >= 1);
    if (process.platform === "win32") {
      assert.equal(dirs.length, 3);
      assert.match(dirs[0], /Google\\Chrome\\User Data$/);
      assert.match(dirs[2], /Microsoft\\Edge\\User Data$/);
    }
  } finally {
    if (original !== undefined) process.env.CHROME_USER_DATA = original;
  }
});

test("extractChromeCookies reads plain-valued cookies from a user-data dir", (t) => {
  const userDataDir = makeFakeUserDataDir([
    ["session_id", "abc123"],
  ]);
  withUserDataDir(t, userDataDir);

  const cookies = extractChromeCookies("example.com");
  assert.equal(cookies.length, 1);
  assert.equal(cookies[0].name, "session_id");
  assert.equal(cookies[0].value, "abc123");
  assert.equal(cookies[0].host, ".example.com");
  assert.equal(cookies[0].secure, true);
});

test("extractChromeCookies throws when no cookie database exists", (t) => {
  const original = process.env.CHROME_USER_DATA;
  process.env.CHROME_USER_DATA = path.join(os.tmpdir(), "definitely-not-chrome");
  t.after(() => {
    if (original === undefined) delete process.env.CHROME_USER_DATA;
    else process.env.CHROME_USER_DATA = original;
  });
  assert.throws(() => extractChromeCookies("example.com"), /No Chrome cookie database/);
});
