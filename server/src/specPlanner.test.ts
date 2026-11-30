import assert from "node:assert/strict";
import test from "node:test";
import { compactSpec, parseSpec, usablePlannerSpec } from "./ai/specPlanner";

test("planner spec parsing keeps semantic refs and user literals", () => {
  const spec = parseSpec({
    id: "spec-1",
    behaviors: [
      {
        id: "b1",
        text: "Clicking the button updates the hint",
        tier: "core",
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [
          { op: "changed", left: { read: "text", ref: "Hint" } },
          {
            op: "eq",
            left: { read: "text", ref: "Title" },
            right: { literal: "Merhaba", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
  assert.equal(spec?.behaviors.length, 1);
  assert.equal(spec?.behaviors[0].when[0]?.ref, "Go");
  assert.equal(spec?.behaviors[0].then[0]?.op, "changed");
  assert.deepEqual(spec?.behaviors[0].then[1]?.right, {
    literal: "Merhaba",
    source: "user",
  });
  assert.match(compactSpec(spec!), /"ref":"Hint"/);
});

test("planner spec parsing drops invented literals and empty behaviors", () => {
  const spec = parseSpec({
    behaviors: [
      {
        text: "Invalid literal",
        when: [{ do: "click", ref: "Go" }],
        then: [
          {
            op: "eq",
            left: { read: "count", ref: "Cells" },
            right: { literal: 7, source: "model" },
          },
        ],
      },
    ],
  });
  assert.equal(spec?.behaviors[0].then.length, 0);
  assert.equal(parseSpec({ behaviors: [] }), undefined);
  assert.equal(parseSpec({ behaviors: [{ text: "" }] }), undefined);
});

test("target and invariant behaviors parse with covers", () => {
  const target = parseSpec({
    behaviors: [
      {
        kind: "target",
        text: "The hint reads Hazır",
        covers: ["item-1", "item-1", "item-2"],
        to: [
          {
            op: "eq",
            left: { read: "text", ref: "Hint" },
            right: { literal: "Hazır", source: "user" },
          },
        ],
      },
    ],
  });
  assert.equal(target?.behaviors[0]?.kind, "target");
  assert.deepEqual(target?.behaviors[0]?.covers, ["item-1", "item-2"]);
  assert.equal(target?.behaviors[0]?.to?.length, 1);
  assert.equal(target?.behaviors[0]?.then.length, 0);

  const invariant = parseSpec({
    behaviors: [
      {
        kind: "invariant",
        text: "The hint is visible",
        holds: [
          {
            op: "eq",
            left: { read: "visible", ref: "Hint" },
            right: { literal: true, source: "user" },
          },
        ],
      },
    ],
  });
  assert.equal(invariant?.behaviors[0]?.kind, "invariant");
  assert.equal(invariant?.behaviors[0]?.holds?.length, 1);
});

test("selectors and expectations are not accepted in a planner spec", () => {
  const spec = parseSpec({
    behaviors: [
      {
        text: "No raw selector",
        when: [{ do: "click", ref: "#go" }],
        then: [{ op: "changed", left: { read: "text", ref: "Hint" } }],
      },
    ],
  });
  // A raw selector is an executor leak; it must not be accepted as a ref.
  assert.equal(spec?.behaviors[0].when.length, 0);
});

test("oracle-backed behavior parses with a probe key", () => {
  const spec = parseSpec({
    behaviors: [
      {
        text: "Board satisfies Sudoku rules",
        kind: "target",
        to: [],
        oracle: { name: "sudoku.conflicts", id: "board", expect: "ok" },
        covers: ["item-1"],
      },
    ],
  });
  assert.deepEqual(spec?.behaviors[0]?.oracle, {
    name: "sudoku.conflicts",
    id: "board",
    expect: "ok",
  });
  assert.match(compactSpec(spec!), /"oracle"/);
});

test("a planner spec with empty behaviors is rejected for the dedicated writer", () => {
  const rejected = usablePlannerSpec({
    behaviors: [
      { id: "b1", text: "Empty interaction", kind: "interaction", given: [], when: [], then: [] },
      { id: "b2", text: "No covers", kind: "target", covers: [], when: [], to: [
        { op: "eq", left: { read: "text", ref: "hint" }, right: { literal: "Hazır", source: "user" } },
      ] },
    ],
  });
  assert.equal(rejected, undefined);
});

test("a planner spec with covers and real relations is accepted", () => {
  const accepted = usablePlannerSpec({
    behaviors: [
      {
        id: "b1",
        text: "The hint reads Hazır",
        kind: "target",
        covers: ["task-1"],
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "text", ref: "hint" },
            right: { literal: "Hazır", source: "user" },
          },
        ],
      },
    ],
  });
  assert.equal(accepted?.behaviors.length, 1);
});

test("a behavior keeps more than twenty checklist covers", () => {
  const covers = Array.from({ length: 30 }, (_, index) => `task-${index + 1}`);
  const spec = parseSpec({
    behaviors: [
      {
        text: "Large checklist",
        covers,
        when: [{ do: "click", ref: "Cell" }],
        then: [{ op: "changed", left: { read: "attr", ref: "Cell", name: "class" } }],
      },
    ],
  });
  assert.equal(spec?.behaviors[0]?.covers?.length, 30);
});
