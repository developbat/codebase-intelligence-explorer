import type { Spec } from "../../../shared/spec";

export interface SpecCoverageReport {
  /** checklist item id -> behavior ids that cover it */
  covered: Record<string, string[]>;
  /** checklist items with no core behavior */
  missing: string[];
  /** checklist item ids claimed by more than one behavior */
  duplicates: string[];
  /** core behaviors that claim no checklist item */
  uncoveredBehaviors: string[];
}

/**
 * Item-level coverage is the only safe reason to close a checklist item's
 * legacy check. A spec that covers one item must not gate the rest of a build.
 */
export function specCoverage(
  spec: Spec,
  checklistItems: string[],
): SpecCoverageReport {
  const items = [...new Set(checklistItems)];
  const covered: Record<string, string[]> = {};
  const duplicates: string[] = [];
  const uncoveredBehaviors: string[] = [];
  for (const behavior of spec.behaviors) {
    if (behavior.tier !== "core") continue;
    const covers = behavior.covers ?? [];
    if (covers.length === 0) {
      uncoveredBehaviors.push(behavior.id);
      continue;
    }
    for (const item of covers) {
      if (!items.includes(item)) continue;
      if (covered[item]) duplicates.push(item);
      covered[item] = [...(covered[item] ?? []), behavior.id];
    }
  }
  return {
    covered,
    missing: items.filter((item) => !covered[item] || covered[item].length === 0),
    duplicates: [...new Set(duplicates)],
    uncoveredBehaviors,
  };
}

export function specCoverageComplete(
  spec: Spec,
  checklistItems: string[],
): boolean {
  return specCoverage(spec, checklistItems).missing.length === 0;
}

/**
 * Items that still need a legacy real-page check. With a binding, only items
 * without a core behavior need one. Without a binding the automatic coverage
 * pass cannot run, so every checklist item stays on the legacy path.
 */
export function checklistItemsNeedingLegacyCheck(
  coverage: SpecCoverageReport | undefined,
  bindingPresent: boolean,
  checklistIds: string[],
): string[] {
  if (!coverage) return [];
  return bindingPresent ? coverage.missing : [...new Set(checklistIds)];
}
