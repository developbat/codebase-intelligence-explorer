import assert from "node:assert/strict";
import test from "node:test";
import type { Spec } from "../../shared/spec";
import { attachGameOracle } from "./ai/specOraclePlanner";
import { lintSpec } from "./ai/specLint";

function spec(): Spec {
  return {
    id: "game",
    rev: 1,
    behaviors: [
      {
        id: "b1",
        text: "Title is visible",
        tier: "core",
        kind: "target",
        covers: ["task-1"],
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "visible", ref: "title" },
            right: { literal: true, source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
    preserve: [],
    oracles: [],
  };
}

test("Minesweeper gets a click + oracle behavior and a Cell binding", () => {
  const attached = attachGameOracle(
    spec(),
    "Minesweeper oyununa mayın açmayan bir hook ekle",
    [{ id: "task-1", title: "Hook ekle" }],
  );
  assert.equal(attached.spec.behaviors.length, 2);
  const oracle = attached.spec.behaviors[1]!;
  assert.equal(oracle.oracle?.name, "minesweeper.hasOpenedMine");
  assert.deepEqual(oracle.when, [{ do: "click", ref: "Cell" }]);
  assert.deepEqual(oracle.covers, ["task-1"]);
  assert.deepEqual(attached.binding?.refs.Cell, { locator: ".cell", cardinality: 81 });
  assert.match(attached.binding?.probe ?? "", /window\.__cieProbe/);
  assert.deepEqual(lintSpec(attached.spec, { requireCovers: true }), []);
});

test("Chess and Sudoku get oracle-only target behaviors", () => {
  const chess = attachGameOracle(spec(), "Satranç oyunu kur", [
    { id: "task-1", title: "Tahta" },
  ]);
  assert.equal(chess.spec.behaviors[1]?.oracle?.name, "chess.hasLegalMove");
  assert.deepEqual(chess.spec.behaviors[1]?.when, []);

  const sudoku = attachGameOracle(spec(), "Sudoku oyunu kur", [
    { id: "task-1", title: "Izgara" },
  ]);
  assert.equal(sudoku.spec.behaviors[1]?.oracle?.name, "sudoku.conflicts");
});

test("a non-game request is not given an oracle", () => {
  const attached = attachGameOracle(spec(), "Add a health endpoint", [
    { id: "task-1", title: "Health" },
  ]);
  assert.equal(attached.spec.behaviors.length, 1);
  assert.equal(attached.binding, undefined);
});

test("an oracle-only spec covers every checklist atom", () => {
  const empty: Spec = { id: "empty", rev: 1, behaviors: [], preserve: [], oracles: [] };
  const attached = attachGameOracle(empty, "Minesweeper oyunu", [
    { id: "task-1", title: "Hook" },
    { id: "task-2", title: "State" },
  ]);
  assert.deepEqual(attached.spec.behaviors[0]?.covers, ["task-1", "task-2"]);
  assert.equal(attached.spec.behaviors[0]?.oracle?.name, "minesweeper.hasOpenedMine");
});

test("a larger build checklist is not blanket-covered by one oracle", () => {
  const empty: Spec = { id: "empty", rev: 1, behaviors: [], preserve: [], oracles: [] };
  const attached = attachGameOracle(empty, "Minesweeper oyunu yap", [
    { id: "task-1", title: "Board" },
    { id: "task-2", title: "Mines" },
    { id: "task-3", title: "Flags" },
  ]);
  assert.deepEqual(attached.spec.behaviors[0]?.covers, ["task-1"]);
});
