import type { Spec, SpecBehavior, SpecBinding } from "../../../shared/spec";
import { matchDomainCards } from "./domainKnowledge";
import { oracleProbeExpression } from "../oracles/probes";

export interface ChecklistAtom {
  id: string;
  title: string;
  acceptance?: string;
}

export interface GameOracleAttachment {
  spec: Spec;
  binding?: SpecBinding;
}

interface DomainOracle {
  name: string;
  text: string;
  kind: "interaction" | "target";
  click?: { do: "click"; ref: string };
  refs?: SpecBinding["refs"];
}

const DOMAIN_ORACLES: Record<string, DomainOracle> = {
  chess: {
    name: "chess.hasLegalMove",
    text: "The opening position still has a legal e2-e4 move",
    kind: "target",
  },
  sudoku: {
    name: "sudoku.conflicts",
    text: "The visible Sudoku grid has no row, column or box conflicts",
    kind: "target",
  },
  minesweeper: {
    name: "minesweeper.hasOpenedMine",
    text: "Opening a cell never opens a mine",
    kind: "interaction",
    click: { do: "click", ref: "Cell" },
    refs: { Cell: { locator: ".cell", cardinality: 81 } },
  },
};

/**
 * Attach a domain oracle to the spec when the goal is a known game. The oracle
 * covers the first checklist atom in addition to its normal behavior; item
 * coverage requires both, so the static check is not lost. The agent still has
 * to create the probe hook; the binding only carries the expression.
 */
export function attachGameOracle(
  spec: Spec,
  goal: string,
  checklist: ChecklistAtom[],
): GameOracleAttachment {
  if (checklist.length === 0) return { spec };
  if (spec.behaviors.some((behavior) => behavior.oracle)) return { spec: spec };
  const domain = matchDomainCards(goal, { limit: 1 })[0]?.card.id;
  const oracle = domain ? DOMAIN_ORACLES[domain] : undefined;
  if (!domain || !oracle) return { spec };

  const behavior: SpecBehavior = {
    id: "oracle-1",
    text: oracle.text,
    tier: "core",
    kind: oracle.kind,
    covers:
      spec.behaviors.length === 0 && checklist.length <= 2
        ? checklist.map((item) => item.id)
        : [checklist[0]!.id],
    given: [],
    when: oracle.click ? [oracle.click] : [],
    then: [],
    ...(oracle.kind === "target" ? { to: [] } : {}),
    oracle: { name: oracle.name },
    provenance: "derived",
  };
  const nextSpec: Spec = {
    ...spec,
    behaviors: [...spec.behaviors, behavior].map((item, index) => ({
      ...item,
      id: item.id === "oracle-1" ? "oracle-1" : `b${index + 1}`,
    })),
  };
  const probe = oracleProbeExpression(nextSpec) ?? undefined;
  const binding: SpecBinding = {
    specRev: nextSpec.rev,
    refs: { ...(oracle.refs ?? {}) },
    ...(probe ? { probe } : {}),
  };
  return { spec: nextSpec, binding };
}
