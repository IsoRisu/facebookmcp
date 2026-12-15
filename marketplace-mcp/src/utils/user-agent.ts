/**
 * Platform-aware browser User-Agent shared by all three clients.
 * Sites serve different content (or block) based on the UA platform token,
 * so each OS reports its own instead of hardcoding Windows.
 */
const PLATFORM_TOKEN =
  process.platform === "win32"
    ? "Windows NT 10.0; Win64; x64"
    : process.platform === "darwin"
      ? "Macintosh; Intel Mac OS X 10_15_7"
      : "X11; Linux x86_64";

export const USER_AGENT = `Mozilla/5.0 (${PLATFORM_TOKEN}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36`;
