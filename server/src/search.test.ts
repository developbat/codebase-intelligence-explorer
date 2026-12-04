import assert from "node:assert/strict";
import test from "node:test";

import { expandSearchTokens } from "./search";

test("expands product vocabulary for code search", () => {
  const tokens = expandSearchTokens("auth login");
  assert.ok(tokens.includes("auth"));
  assert.ok(tokens.includes("login"));
  assert.ok(tokens.includes("session"));
  assert.ok(tokens.includes("token"));
  assert.ok(tokens.includes("permission"));
});

test("keeps unknown terms without inventing unrelated matches", () => {
  const tokens = expandSearchTokens("widgetFactory");
  assert.deepEqual(tokens, ["widget", "factory"]);
});
