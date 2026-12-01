import assert from "node:assert/strict";
import test from "node:test";
import { findEditMatch, replacementForMatch, suggestEditSnippet } from "./ai/editMatch";

test("exact edit snippets are preferred", () => {
  const result = findEditMatch("const a = 1;\nconst b = 2;\n", "const b = 2;");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.match.mode, "exact");
    assert.equal(result.match.matched, "const b = 2;");
  }
});

test("indentation-only differences are matched uniquely", () => {
  const content = [
    "function render() {",
    "  const value = state.value;",
    "  return value;",
    "}",
  ].join("\n");
  const result = findEditMatch(
    content,
    "const value = state.value;\nreturn value;",
  );
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.match.mode, "line-trimmed");
    assert.equal(
      result.match.matched,
      "  const value = state.value;\n  return value;",
    );
    assert.equal(
      replacementForMatch(result.match, "const value = 2;\nreturn value;"),
      "  const value = 2;\n  return value;",
    );
  }
});

test("ambiguous and missing snippets are rejected", () => {
  const ambiguous = findEditMatch("a();\na();\n", "a();");
  assert.equal(ambiguous.ok, false);
  if (!ambiguous.ok) assert.equal(ambiguous.reason, "ambiguous");
  const missing = findEditMatch("const a = 1;\n", "const b = 2;");
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, "not_found");
});

test("a failed find gets a closest exact snippet", () => {
  const content = "function openCell(row, col) {\n  if (state.status === 'lost') return;\n  state.status = 'playing';\n}\n";
  const snippet = suggestEditSnippet(content, "function openCell(r, c) { state.status = 'x'; }");
  assert.ok(snippet);
  assert.match(snippet!, /function openCell/);
});
