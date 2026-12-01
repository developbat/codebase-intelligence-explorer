import assert from "node:assert/strict";
import test from "node:test";
import { diffBudget, frozenHashes, functionBody, scopeShadow, symbolHash } from "./ai/scopeShadow";

const BEFORE = `function placeMines(a, b) {\n  mines = [a, b];\n}\nfunction buildBoard() {\n  return 81;\n}\nvar MINE_COUNT = 10;\n`;
const AFTER = `function placeMines(a, b) {\n  mines = [a, b, 1];\n}\nfunction buildBoard() {\n  return 81;\n}\nfunction addFlag() {\n  return true;\n}\nvar MINE_COUNT = 10;\n`;

test("frozen symbol hashes detect a changed function", () => {
  assert.match(functionBody(BEFORE, "placeMines") ?? "", /mines = \[a, b\]/);
  assert.notEqual(symbolHash(BEFORE, "placeMines"), symbolHash(AFTER, "placeMines"));
  assert.equal(symbolHash(BEFORE, "buildBoard"), symbolHash(AFTER, "buildBoard"));
  const hashes = frozenHashes({ "app.js": BEFORE }, ["placeMines", "buildBoard"]);
  assert.equal(Object.keys(hashes).length, 2);
});

test("diff budget counts added lines and files", () => {
  const diff = diffBudget({ "app.js": BEFORE }, { "app.js": AFTER, "flag.js": "x\n" });
  assert.equal(diff.addedLines, 6);
  assert.equal(diff.deletedLines, 1);
  assert.equal(diff.filesChanged, 2);
  assert.deepEqual(diff.newFiles, ["flag.js"]);
});

test("shadow mode reports frozen and budget violations without throwing", () => {
  const result = scopeShadow({
    before: { "app.js": BEFORE },
    after: { "app.js": AFTER, "flag.js": "x\n" },
    frozenSymbols: ["placeMines", "buildBoard"],
    budget: { maxAddedLines: 2, maxDeletedLines: 0, maxFiles: 1 },
  });
  assert.deepEqual(result.frozenChanges, ["placeMines"]);
  assert.equal(result.budgetExceeded, true);
  assert.match(result.violations.join("\n"), /frozen symbol changed/);
});
