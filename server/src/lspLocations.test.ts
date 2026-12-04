import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

import { lspLocationsFrom } from "./lsp";

const root = path.resolve("/tmp/demo-project");

test("converts Location and LocationLink payloads to relative 1-based positions", () => {
  const result = lspLocationsFrom(
    [
      {
        uri: pathToFileURL(path.join(root, "src", "app.ts")).toString(),
        range: {
          start: { line: 0, character: 4 },
          end: { line: 2, character: 8 },
        },
      },
      {
        targetUri: pathToFileURL(path.join(root, "src", "lib.ts")).toString(),
        targetSelectionRange: {
          start: { line: 9, character: 1 },
          end: { line: 9, character: 3 },
        },
      },
      {
        uri: pathToFileURL(path.resolve("/tmp/outside.ts")).toString(),
        range: {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 1 },
        },
      },
      { uri: "not-a-url", range: { start: { line: 0, character: 0 } } },
    ],
    root,
  );
  assert.deepEqual(result, [
    { filePath: "src/app.ts", line: 1, character: 5, endLine: 3, endCharacter: 9 },
    { filePath: "src/lib.ts", line: 10, character: 2, endLine: 10, endCharacter: 4 },
  ]);
});

test("caps large reference lists at 100 entries", () => {
  const uri = pathToFileURL(path.join(root, "a.ts")).toString();
  const many = Array.from({ length: 150 }, () => ({
    uri,
    range: {
      start: { line: 0, character: 0 },
      end: { line: 0, character: 1 },
    },
  }));
  assert.equal(lspLocationsFrom(many, root).length, 100);
});
