import type { BrowserCheckStep } from "./browserCheck";

/** A structured verification spec produced by the planner, never by the executor. */
export type SpecTier = "core" | "extended";
export type SpecProvenance = "user" | "derived";
export type SpecBehaviorKind = "interaction" | "target" | "invariant";
export type SpecControl = "blank-dom" | "baseline";
export type SpecRead = "text" | "count" | "attr" | "style" | "visible" | "exists";
export type SpecRelationOperator =
  | "eq"
  | "ne"
  | "gt"
  | "lt"
  | "changed"
  | "unchanged";

export interface SpecObservation {
  read: SpecRead;
  /** Semantic ref resolved through SpecBinding; never a raw selector in the spec. */
  ref: string;
  /** Attribute or CSS property name for attr/style reads. */
  name?: string;
}

export interface SpecLiteral {
  literal: string | number | boolean;
  /** Only values explicitly stated by the user may be literals. */
  source: "user";
}

export type SpecOperand = SpecObservation | SpecLiteral;

export interface SpecRelation {
  op: SpecRelationOperator;
  left: SpecObservation;
  right?: SpecOperand;
}

export type SpecActionKind = "click" | "rclick" | "fill" | "press" | "flagMine" | "wait" | "loseGame" | "winGame" | "reset" | "openSafeCell";

export interface SpecAction {
  do: SpecActionKind;
  ref: string;
  value?: string;
  keys?: string[];
}

export interface SpecOracleRef {
  /** Key in the probe payload. Defaults to the behavior id. */
  id?: string;
  /** Registered Node-side oracle name, for example sudoku.conflicts. */
  name: string;
  /** Expected oracle outcome; default ok. */
  expect?: "ok" | "fail" | "playing" | "lost" | "won";
}

export interface SpecBehavior {
  id: string;
  text: string;
  tier: SpecTier;
  /** Checklist atom ids covered by this behavior. */
  covers?: string[];
  /** Optional Node-side domain check fed by the binding probe. */
  oracle?: SpecOracleRef;
  /**
   * interaction: when + then; target: final-state to; invariant: holds.
   * Omitted kind is treated as interaction for older specs.
   */
  kind?: SpecBehaviorKind;
  given: SpecRelation[];
  when: SpecAction[];
  then: SpecRelation[];
  /** Target final-state relations; changed/unchanged are invalid here. */
  to?: SpecRelation[];
  /** Invariant relations; changed/unchanged are invalid here. */
  holds?: SpecRelation[];
  /** Admission control for an invariant. */
  control?: SpecControl;
  provenance: SpecProvenance;
}

/** Relations that decide completion for a behavior, by kind. */
export function behaviorRelations(behavior: SpecBehavior): SpecRelation[] {
  if (behavior.kind === "target") return behavior.to ?? [];
  if (behavior.kind === "invariant") return behavior.holds ?? [];
  return behavior.then;
}

/** Actions that precede the relations. Target/invariant behaviors have none. */
export function behaviorActions(behavior: SpecBehavior): SpecAction[] {
  if (behavior.kind === "target" || behavior.kind === "invariant") return [];
  return behavior.when;
}

export interface Spec {
  id: string;
  rev: number;
  behaviors: SpecBehavior[];
  preserve: Array<{ id: string; observations: SpecObservation[] }>;
  oracles: Array<{ id: string; name: string }>;
}

export interface SpecBindingRef {
  /** DOM selector chosen by the executor. */
  locator: string;
  /** Expected element count; when omitted the verifier requires > 0. */
  cardinality?: number;
  /** A dynamic ref (for example a list item) may legitimately be empty. */
  optional?: boolean;
}

export interface SpecBinding {
  specRev: number;
  refs: Record<string, SpecBindingRef>;
  /** Optional read-only test hook supplied by the app. */
  probe?: string;
  drivers?: Record<string, string>;
}

export interface SpecScenario {
  behaviorId: string;
  hash: string;
  steps: BrowserCheckStep[];
  /** Index of the probe eval step in steps, when the behavior has an oracle. */
  probeIndex?: number;
  /** Index of the baseline eval step, when relations exist. */
  baselineIndex?: number;
  /** Index of the final relation eval step, when relations exist. */
  afterIndex?: number;
}

export type SpecLayer = "L0" | "L1" | "C" | "L2" | "L3";
export type SpecBlame = "app" | "binding" | "harness" | "spec" | "oracle" | "none";

export interface SpecCoverageItem {
  id: string;
  status: "pass" | "fail" | "observed" | "missing";
  behaviors: string[];
  blame?: SpecBlame;
  /** Last concrete verifier reason for a fail/observed item. */
  reason?: string;
}

export interface SpecCoverageSummary {
  complete: boolean;
  items: SpecCoverageItem[];
  missing: string[];
  failed: string[];
  observed: string[];
  /** A Node-side oracle failed; a browser check must not override it. */
  oracleFailed?: boolean;
}

/**
 * Failures caused by the verifier itself (bad binding, malformed spec, oracle
 * input) are test errors, not app bugs. They must not block a correct app or
 * push the agent into a repair loop that edits working code.
 */
export function specCoverageTestErrors(summary?: SpecCoverageSummary): SpecCoverageItem[] {
  return (summary?.items ?? []).filter(
    (item) =>
      (item.status === "fail" || item.status === "observed") &&
      (item.blame === "spec" ||
        item.blame === "harness" ||
        item.blame === "oracle" ||
        item.blame === "binding"),
  );
}

/** True when a coverage failure is actually the app's fault. */
export function hasAppSpecFailure(summary?: SpecCoverageSummary): boolean {
  return (summary?.items ?? []).some(
    (item) =>
      (item.status === "fail" || item.status === "observed") &&
      (item.blame === "app" || !item.blame),
  );
}

export interface SpecVerdict {
  scenario: SpecScenario;
  status: "pass" | "fail" | "observed" | "already_satisfied";
  layer: SpecLayer;
  blame: SpecBlame;
  evidence: string[];
  fingerprint: string;
}
