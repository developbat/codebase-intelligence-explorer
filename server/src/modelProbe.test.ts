import assert from "node:assert/strict";
import test from "node:test";

import { parseProbePayload } from "./ai/modelProbe";

test("parses a clean JSON probe response", () => {
  assert.deepEqual(parseProbePayload('{"ok":true,"probe":"json"}'), {
    ok: true,
    probe: "json",
  });
});

test("parses fenced or prose-wrapped JSON probe responses", () => {
  assert.deepEqual(parseProbePayload('```json\n{"ok":true}\n```'), { ok: true });
  assert.deepEqual(parseProbePayload('Here is the object: {"ok":true,"probe":"json"} thanks'), {
    ok: true,
    probe: "json",
  });
});

test("rejects non-JSON probe responses", () => {
  assert.equal(parseProbePayload("OK"), null);
  assert.equal(parseProbePayload('{"ok":'), null);
});
