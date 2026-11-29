import type { Spec, SpecBinding } from "../../shared/spec";

export interface SpecScenarioFixture {
  label: string;
  path: string;
  spec: Spec;
  binding: SpecBinding;
}

/**
 * Hand-written regression fixtures for the deterministic verifier. These are
 * test fixtures, not the product's spec-generation path. They prove L0-L3 and
 * binding blame against real generated apps without spending model tokens.
 */
export const SPEC_SCENARIOS: Record<string, SpecScenarioFixture> = {
  minesweeper: {
    label: "Minesweeper: clicking a cell opens it",
    path: "index.html",
    spec: {
      id: "minesweeper-regression",
      rev: 1,
      behaviors: [
        {
          id: "b1",
          text: "Clicking a cell opens it",
          tier: "core",
          given: [],
          when: [{ do: "click", ref: "Cell" }],
          then: [
            { op: "changed", left: { read: "attr", ref: "Cell", name: "class" } },
          ],
          provenance: "derived",
        },
      ],
      preserve: [],
      oracles: [],
    },
    binding: {
      specRev: 1,
      refs: {
        Cell: { locator: ".cell", cardinality: 81 },
      },
    },
  },
  sudoku: {
    label: "Sudoku: clicking a cell selects it",
    path: "index.html",
    spec: {
      id: "sudoku-regression",
      rev: 1,
      behaviors: [
        {
          id: "b1",
          text: "Clicking a board cell marks it selected",
          tier: "core",
          given: [],
          when: [{ do: "click", ref: "Cell" }],
          then: [
            {
              op: "changed",
              left: { read: "attr", ref: "Cell", name: "class" },
            },
          ],
          provenance: "derived",
        },
      ],
      preserve: [],
      oracles: [],
    },
    binding: {
      specRev: 1,
      refs: {
        Cell: { locator: ".cell", cardinality: 64 },
      },
    },
  },
  chess: {
    label: "Chess: clicking a white pawn selects its square",
    path: "index.html",
    spec: {
      id: "chess-regression",
      rev: 1,
      behaviors: [
        {
          id: "b1",
          text: "Clicking the e2 pawn marks its square selected",
          tier: "core",
          given: [],
          when: [{ do: "click", ref: "Square" }],
          then: [
            {
              op: "changed",
              left: { read: "attr", ref: "Square", name: "class" },
            },
          ],
          provenance: "derived",
        },
      ],
      preserve: [],
      oracles: [],
    },
    binding: {
      specRev: 1,
      refs: {
        Square: { locator: "[data-square='e2']", cardinality: 1 },
      },
    },
  },

  "minesweeper-bad-binding": {
    label: "Minesweeper: deliberately bad cell cardinality",
    path: "index.html",
    spec: {
      id: "minesweeper-bad-binding",
      rev: 1,
      behaviors: [
        {
          id: "b1",
          text: "Clicking a cell opens it",
          tier: "core",
          given: [],
          when: [{ do: "click", ref: "Cell" }],
          then: [
            { op: "changed", left: { read: "attr", ref: "Cell", name: "class" } },
          ],
          provenance: "derived",
        },
      ],
      preserve: [],
      oracles: [],
    },
    binding: {
      specRev: 1,
      refs: {
        Cell: { locator: ".cell", cardinality: 2 },
      },
    },
  },
  "minesweeper-vacuous": {
    label: "Minesweeper: deliberately vacuous check",
    path: "index.html",
    spec: {
      id: "minesweeper-vacuous",
      rev: 1,
      behaviors: [
        {
          id: "b1",
          text: "The board is visible after a click",
          tier: "core",
          given: [],
          when: [{ do: "click", ref: "Cell" }],
          then: [
            {
              op: "eq",
              left: { read: "visible", ref: "Board" },
              right: { literal: true, source: "user" },
            },
          ],
          provenance: "derived",
        },
      ],
      preserve: [],
      oracles: [],
    },
    binding: {
      specRev: 1,
      refs: {
        Cell: { locator: ".cell", cardinality: 81 },
        Board: { locator: "#board", cardinality: 1 },
      },
    },
  },
};
