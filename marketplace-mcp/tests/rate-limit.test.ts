import { test } from "node:test";
import assert from "node:assert/strict";
import { RateLimiter } from "../src/utils/rate-limit.js";

test("first wait() resolves immediately and records a timestamp", async () => {
  const limiter = new RateLimiter(3);
  const start = Date.now();
  await limiter.wait();
  assert.ok(Date.now() - start < 100, "first wait should not sleep");
  assert.equal((limiter as any).timestamps.length, 1);
});

test("wait() prunes timestamps older than one minute", async () => {
  const limiter = new RateLimiter(1);
  (limiter as any).timestamps = [Date.now() - 120_000]; // 2 minutes old
  const start = Date.now();
  await limiter.wait();
  assert.ok(Date.now() - start < 100, "stale entry should be pruned, not waited on");
  const stamps: number[] = (limiter as any).timestamps;
  assert.equal(stamps.length, 1);
  assert.ok(Date.now() - stamps[0] < 1000);
});

test("wait() blocks until the oldest entry ages out when at capacity", async () => {
  const limiter = new RateLimiter(1);
  (limiter as any).timestamps = [Date.now() - 59_000]; // 1s ago, at capacity
  const start = Date.now();
  await limiter.wait();
  const elapsed = Date.now() - start;
  // Must wait out the remaining ~1s plus 1-3s jitter
  assert.ok(elapsed >= 900, `expected >=900ms wait, got ${elapsed}ms`);
  assert.ok(elapsed < 10_000, `expected <10s wait, got ${elapsed}ms`);
});

test("inter-request jitter keeps subsequent calls under the limit fast", async () => {
  const limiter = new RateLimiter(5);
  await limiter.wait(); // records first timestamp
  const start = Date.now();
  await limiter.wait(); // below limit: only jitter sleep (500ms-2s)
  const elapsed = Date.now() - start;
  assert.ok(elapsed >= 400, `expected jitter sleep, got ${elapsed}ms`);
  assert.ok(elapsed < 5_000, `jitter should stay under 5s, got ${elapsed}ms`);
  assert.equal((limiter as any).timestamps.length, 2);
});
