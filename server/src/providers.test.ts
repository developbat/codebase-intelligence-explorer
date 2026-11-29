import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeProviderText } from "./ai/providers";

test("provider text sanitizer repairs lone surrogates and control characters", () => {
  const loneHigh = `before${String.fromCharCode(0xd83d)}after`;
  const loneLow = `before${String.fromCharCode(0xdc3d)}after`;
  const pair = "🐱";
  const cleaned = sanitizeProviderText(`${loneHigh}|${loneLow}|${pair}\u0000ok`);
  assert.equal(cleaned.includes(pair), true);
  assert.equal(cleaned.includes("\uFFFD"), true);
  assert.equal(cleaned.includes("\u0000"), false);
  // The resulting string must be safe for JSON transport.
  assert.doesNotThrow(() => JSON.parse(JSON.stringify({ content: cleaned })));
});

test("provider text sanitizer can strip non-BMP content for a retry payload", () => {
  const cleaned = sanitizeProviderText("Türkçe 🐱 ♞", { stripNonBmp: true });
  assert.equal(cleaned.includes("🐱"), false);
  assert.equal(cleaned.includes("Türkçe"), true);
  assert.equal(cleaned.includes("♞"), true);
});
