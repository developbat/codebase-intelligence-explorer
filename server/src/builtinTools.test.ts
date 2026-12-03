import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runBuiltinTool } from "./builtinTools";

test("csv.table parses quoted fields and headers", async () => {
  const result = await runBuiltinTool("csv.table", 'ad,not\nAda,"a,b"\nEge,"c""d"');
  assert.equal(result.kind, "table");
  if (result.kind !== "table") return;
  assert.deepEqual(result.columns, ["ad", "not"]);
  assert.deepEqual(result.rows, [
    ["Ada", "a,b"],
    ["Ege", 'c"d'],
  ]);
});

test("json.table handles arrays and {rows}", async () => {
  const direct = await runBuiltinTool("json.table", '[{"ad":"Ada","yas":30},{"ad":"Ege"}]');
  assert.equal(direct.kind, "table");
  if (direct.kind === "table") {
    assert.deepEqual(direct.columns, ["ad", "yas"]);
    assert.deepEqual(direct.rows[0], ["Ada", 30]);
    assert.deepEqual(direct.rows[1], ["Ege", ""]);
  }
  const wrapped = await runBuiltinTool("json.table", '{"rows":[{"x":1}]}');
  assert.equal(wrapped.kind, "table");
});

test("charts expose labels and series", async () => {
  const result = await runBuiltinTool(
    "chart.bar",
    '{"labels":["A","B"],"series":[{"name":"S","values":[1,2]}]}',
  );
  assert.equal(result.kind, "chart");
  if (result.kind === "chart") {
    assert.equal(result.chart, "bar");
    assert.deepEqual(result.labels, ["A", "B"]);
    assert.deepEqual(result.series, [{ name: "S", values: [1, 2] }]);
  }
});

test("uuid.generate respects the count", async () => {
  const result = await runBuiltinTool("uuid.generate", '{"count":3}');
  assert.equal(result.kind, "table");
  if (result.kind === "table") assert.equal(result.rows.length, 3);
});

test("date and unit utilities", async () => {
  const add = await runBuiltinTool("date.add", '{"date":"2026-12-03","days":10}');
  assert.equal(add.kind, "text");
  if (add.kind === "text") assert.equal(add.text, "2026-12-13");
  const convert = await runBuiltinTool("unit.convert", '{"value":1,"from":"km","to":"m"}');
  assert.equal(convert.kind, "text");
  if (convert.kind === "text") assert.equal(convert.text, "1000 m");
});

test("todo tools persist in the project .cie/tools store", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "builtin-tools-"));
  try {
    const added = await runBuiltinTool("todo.add", '{"title":"Finish the report"}', root);
    assert.equal(added.kind, "table");
    const listed = await runBuiltinTool("todo.list", "", root);
    assert.equal(listed.kind, "table");
    if (listed.kind === "table") {
      assert.equal(listed.rows.length, 1);
      assert.equal(listed.rows[0][1], "Finish the report");
    }
    const raw = JSON.parse(await readFile(path.join(root, ".cie", "tools", "todo.json"), "utf8"));
    assert.equal(raw[0].title, "Finish the report");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("invalid json.validate reports an error instead of throwing", async () => {
  const result = await runBuiltinTool("json.validate", "{oops");
  assert.equal(result.kind, "text");
  if (result.kind === "text") assert.match(result.text, /JSON/i);
});
