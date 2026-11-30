import {
  behaviorActions,
  behaviorRelations,
  type Spec,
  type SpecBehavior,
} from "../../../shared/spec";

export interface SpecLintOptions {
  /** Require every behavior to cover at least one checklist atom. */
  requireCovers?: boolean;
}

function kindOf(behavior: SpecBehavior): "interaction" | "target" | "invariant" {
  return behavior.kind ?? "interaction";
}

/** S1 semantic lint: schema parsing already happened before this runs. */
export function lintSpec(spec: Spec, options: SpecLintOptions = {}): string[] {
  const errors: string[] = [];
  if (spec.behaviors.length === 0) errors.push("spec has no behaviors");
  const ids = new Set<string>();
  const covered = new Set<string>();
  for (const behavior of spec.behaviors) {
    if (ids.has(behavior.id)) errors.push(`duplicate behavior id: ${behavior.id}`);
    ids.add(behavior.id);
    if (!behavior.text.trim()) errors.push(`${behavior.id}: empty behavior text`);
    const kind = kindOf(behavior);
    const relations = behaviorRelations(behavior);
    const actions = behaviorActions(behavior);
    const hasOracle = Boolean(behavior.oracle?.name);
    if (relations.length === 0 && !hasOracle) {
      errors.push(`${behavior.id}: ${kind} has no ${kind === "target" ? "to" : kind === "invariant" ? "holds" : "then"} relations`);
    }
    if (behavior.oracle && !behavior.oracle.name.trim()) {
      errors.push(`${behavior.id}: oracle needs a name`);
    }
    if (behavior.oracle && behavior.oracle.expect && !["ok", "fail"].includes(behavior.oracle.expect)) {
      errors.push(`${behavior.id}: oracle expect must be ok|fail`);
    }
    if (kind === "target") {
      if ((behavior.to ?? []).length === 0 && !hasOracle) errors.push(`${behavior.id}: target needs at least one to relation`);
      if (actions.length > 0) errors.push(`${behavior.id}: target cannot have actions`);
      if (behavior.then.length > 0) errors.push(`${behavior.id}: target must use to, not then`);
    } else if (kind === "invariant") {
      if ((behavior.holds ?? []).length === 0 && !hasOracle) errors.push(`${behavior.id}: invariant needs at least one holds relation`);
      if (actions.length > 0) errors.push(`${behavior.id}: invariant cannot have actions`);
      if (behavior.then.length > 0) errors.push(`${behavior.id}: invariant must use holds, not then`);
      if ((behavior.holds ?? []).length > 0 && !behavior.control) {
        errors.push(`${behavior.id}: invariant needs control=blank-dom|baseline`);
      }
    } else {
      if (behavior.when.length === 0) {
        for (const relation of behavior.then) {
          if (relation.op === "changed" || relation.op === "unchanged") {
            errors.push(`${behavior.id}: ${relation.op} requires at least one action`);
          }
        }
      }
    }
    for (const relation of relations) {
      if (relation.right && "literal" in relation.right && relation.right.source !== "user") {
        errors.push(`${behavior.id}: literal requires source=user`);
      }
    }
    if (options.requireCovers) {
      if (!behavior.covers || behavior.covers.length === 0) {
        errors.push(`${behavior.id}: no checklist item is covered`);
      } else {
        for (const item of behavior.covers) {
          // An oracle may re-cover an item already covered by a static
          // behavior: both must pass, so this is stronger, not duplicate noise.
          if (covered.has(item) && !hasOracle) {
            errors.push(`checklist item covered twice: ${item}`);
          }
          covered.add(item);
        }
      }
    }
  }
  return errors;
}
