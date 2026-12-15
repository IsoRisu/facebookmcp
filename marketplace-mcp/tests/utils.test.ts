import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { createLazyCookieLoader } from "../src/utils/lazy-cookies.js";
import { USER_AGENT } from "../src/utils/user-agent.js";
import { makeFakeUserDataDir, withUserDataDir } from "./helpers.js";

test("USER_AGENT reports the current platform token", () => {
  assert.match(USER_AGENT, /^Mozilla\/5\.0 \(.+\) AppleWebKit\/537\.36/);
  const expected =
    process.platform === "win32"
      ? "Windows NT 10.0; Win64; x64"
      : process.platform === "darwin"
        ? "Macintosh; Intel Mac OS X 10_15_7"
        : "X11; Linux x86_64";
  assert.ok(USER_AGENT.includes(expected));
});

test("createLazyCookieLoader builds a cookie header from the browser DB", (t) => {
  withUserDataDir(
    t,
    makeFakeUserDataDir([["session_id", "abc123"]], ".example.com")
  );
  const load = createLazyCookieLoader("example.com", "Default");
  assert.equal(load(), "session_id=abc123");
  // Repeated calls return the cached header
  assert.equal(load(), "session_id=abc123");
});

test("createLazyCookieLoader applies the filter predicate", (t) => {
  withUserDataDir(
    t,
    makeFakeUserDataDir(
      [
        ["keep", "1"],
        ["drop", "2"],
      ],
      ".example.com"
    )
  );
  const load = createLazyCookieLoader(
    "example.com",
    "Default",
    (c) => c.name !== "drop"
  );
  assert.equal(load(), "keep=1");
});

test("createLazyCookieLoader returns null when extraction fails", (t) => {
  const original = process.env.CHROME_USER_DATA;
  process.env.CHROME_USER_DATA = path.join(
    os.tmpdir(),
    `definitely-not-chrome-${Date.now()}`
  );
  t.after(() => {
    if (original === undefined) delete process.env.CHROME_USER_DATA;
    else process.env.CHROME_USER_DATA = original;
  });
  const load = createLazyCookieLoader("example.com", "Default");
  assert.equal(load(), null);
});
