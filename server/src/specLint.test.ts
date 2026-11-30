import assert from "node:assert/strict";
import test from "node:test";
import type { Spec } from "../../shared/spec";
import { lintSpec } from "./ai/specLint";

function spec(behaviors: Spec["behaviors"]): Spec {
  return { id: "lint", rev: 1, behaviors, preserve: [], oracles: [] };
}

const changedRelation = {
  op: "changed" as const,
  left: { read: "text" as const, ref: "Hint" },
};

test("a new-style spec passes S1", () => {
  const errors = lintSpec(
    spec([
      {
        id: "b1",
        text: "Click changes the hint",
        tier: "core",
        kind: "interaction",
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [changedRelation],
        provenance: "user",
      },
      {
        id: "b2",
        text: "The title is red",
        tier: "core",
        kind: "target",
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "style", ref: "Title", name: "color" },
            right: { literal: "red", source: "user" },
          },
        ],
        provenance: "user",
      },
      {
        id: "b3",
        text: "The board is visible",
        tier: "core",
        kind: "invariant",
        given: [],
        when: [],
        then: [],
        holds: [
          {
            op: "eq",
            left: { read: "visible", ref: "Board" },
            right: { literal: true, source: "user" },
          },
        ],
        control: "blank-dom",
        provenance: "user",
      },
    ]),
  );
  assert.deepEqual(errors, []);
});

test("S1 rejects changed without an action", () => {
  const errors = lintSpec(
    spec([
      {
        id: "b1",
        text: "Changed without action",
        tier: "core",
        given: [],
        when: [],
        then: [changedRelation],
        provenance: "user",
      },
    ]),
  );
  assert.ok(errors.some((error) => /requires at least one action/.test(error)));
});

test("S1 rejects target/invariant shape mistakes", () => {
  const errors = lintSpec(
    spec([
      {
        id: "b1",
        text: "Target with then",
        tier: "core",
        kind: "target",
        given: [],
        when: [],
        then: [
          {
            op: "eq",
            left: { read: "text", ref: "Hint" },
            right: { literal: "Hazır", source: "user" },
          },
        ],
        provenance: "user",
      },
      {
        id: "b2",
        text: "Invariant without control",
        tier: "core",
        kind: "invariant",
        given: [],
        when: [],
        then: [],
        holds: [
          {
            op: "eq",
            left: { read: "visible", ref: "Board" },
            right: { literal: true, source: "user" },
          },
        ],
        provenance: "user",
      },
    ]),
  );
  assert.ok(errors.some((error) => /target needs at least one to/.test(error)));
  assert.ok(errors.some((error) => /target must use to/.test(error)));
  assert.ok(errors.some((error) => /invariant needs control/.test(error)));
});

test("covers is enforced when requested and cannot duplicate an item", () => {
  const errors = lintSpec(
    spec([
      {
        id: "b1",
        text: "One",
        tier: "core",
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [changedRelation],
        provenance: "user",
      },
      {
        id: "b2",
        text: "Two",
        tier: "core",
        covers: ["item-1"],
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [changedRelation],
        provenance: "user",
      },
      {
        id: "b3",
        text: "Three",
        tier: "core",
        covers: ["item-1"],
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [changedRelation],
        provenance: "user",
      },
    ]),
    { requireCovers: true },
  );
  assert.ok(errors.some((error) => /no checklist item/.test(error)));
  assert.ok(errors.some((error) => /covered twice/.test(error)));
});

test("an oracle-backed behavior does not need DOM relations", () => {
  const value = spec([
    {
      id: "b1",
      text: "The board satisfies Sudoku rules",
      tier: "core",
      kind: "target",
      given: [],
      when: [],
      then: [],
      to: [],
      oracle: { name: "sudoku.conflicts" },
      provenance: "user",
    },
  ]);
  assert.deepEqual(lintSpec(value), []);
});
