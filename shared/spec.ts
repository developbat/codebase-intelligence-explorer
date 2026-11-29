import type { BrowserCheckStep } from "./browserCheck";

/** A structured verification spec produced by the planner, never by the executor. */
export type SpecTier = "core" | "extended";
export type SpecProvenance = "user" | "derived";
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

export type SpecActionKind = "click" | "rclick" | "fill" | "press";

export interface SpecAction {
  do: SpecActionKind;
  ref: string;
  value?: string;
  keys?: string[];
}

export interface SpecBehavior {
  id: string;
  text: string;
  tier: SpecTier;
  given: SpecRelation[];
  when: SpecAction[];
  then: SpecRelation[];
  provenance: SpecProvenance;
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
}

export type SpecLayer = "L0" | "L1" | "C" | "L2" | "L3";
export type SpecBlame = "app" | "binding" | "harness" | "spec" | "oracle" | "none";

export interface SpecVerdict {
  scenario: SpecScenario;
  status: "pass" | "fail" | "observed";
  layer: SpecLayer;
  blame: SpecBlame;
  evidence: string[];
  fingerprint: string;
}
