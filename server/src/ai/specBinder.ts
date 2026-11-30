import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  behaviorActions,
  behaviorRelations,
  type Spec,
  type SpecBinding,
} from "../../../shared/spec";

export interface SpecBinderProject {
  rootPath: string;
  files: string[];
}

export interface SpecBinderResult {
  binding?: SpecBinding;
  /** Refs the binder could not resolve to a single element. */
  unresolved: string[];
  /** One line per ref, suitable for a Progress log. */
  evidence: string[];
}

const MARKUP_EXTENSIONS = /\.(?:html?|vue|svelte|jsx|tsx|astro)$/i;
const MAX_FILE_BYTES = 400_000;
const MAX_FILES = 60;

function specRefs(spec: Spec): string[] {
  const refs = new Set<string>();
  for (const behavior of spec.behaviors) {
    for (const relation of [...behavior.given, ...behaviorRelations(behavior)]) {
      refs.add(relation.left.ref);
      if (relation.right && "ref" in relation.right) refs.add(relation.right.ref);
    }
    for (const action of behaviorActions(behavior)) refs.add(action.ref);
  }
  return [...refs];
}

function countMatches(source: string, pattern: RegExp): Map<string, number> {
  const counts = new Map<string, number>();
  for (const match of source.matchAll(pattern)) {
    const value = match[1];
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

function dataRefLocator(ref: string): string {
  return `[data-ref=${JSON.stringify(ref)}]`;
}

/**
 * Binder pass. Picks a stable locator per semantic ref through the data-ref
 * contract first, then a unique element id. It never writes source code and
 * never invents a selector for an element it has not seen. Refs without a
 * unique element stay unresolved so the legacy browser_check still owns them.
 */
export async function bindSpecFromProject(
  project: SpecBinderProject,
  spec: Spec,
): Promise<SpecBinderResult> {
  const refs = specRefs(spec);
  if (refs.length === 0) return { unresolved: [], evidence: [] };
  const files = project.files.filter((file) => MARKUP_EXTENSIONS.test(file)).slice(0, MAX_FILES);
  const dataRefCounts = new Map<string, number>();
  const idCounts = new Map<string, number>();
  const classCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  const evidence: string[] = [];
  for (const file of files) {
    const absolute = path.join(project.rootPath, file);
    const source = await readFile(absolute, "utf8").catch(() => "");
    if (!source || Buffer.byteLength(source) > MAX_FILE_BYTES) continue;
    for (const [name, count] of countMatches(source, /\bdata-ref\s*=\s*["']([^"']+)["']/g)) {
      dataRefCounts.set(name, (dataRefCounts.get(name) ?? 0) + count);
    }
    for (const [name, count] of countMatches(source, /\bid\s*=\s*["']([^"']+)["']/g)) {
      idCounts.set(name, (idCounts.get(name) ?? 0) + count);
    }
    for (const match of source.matchAll(/\bclass(?:Name)?\s*=\s*["']([^"']+)["']/g)) {
      for (const name of (match[1] ?? "").split(/\s+/).filter(Boolean)) {
        classCounts.set(name, (classCounts.get(name) ?? 0) + 1);
      }
    }
    for (const match of source.matchAll(/<([a-z][a-z0-9-]*)\b/gi)) {
      const name = (match[1] ?? "").toLowerCase();
      tagCounts.set(name, (tagCounts.get(name) ?? 0) + 1);
    }
  }
  const resolved: Record<string, { locator: string; cardinality: number }> = {};
  const unresolved: string[] = [];
  for (const ref of refs) {
    const dataRefCount = dataRefCounts.get(ref) ?? 0;
    if (dataRefCount === 1) {
      resolved[ref] = { locator: dataRefLocator(ref), cardinality: 1 };
      evidence.push(`${ref} → ${dataRefLocator(ref)} (data-ref)`);
      continue;
    }
    const idCount = idCounts.get(ref) ?? 0;
    if (idCount === 1) {
      resolved[ref] = { locator: `#${ref}`, cardinality: 1 };
      evidence.push(`${ref} → #${ref} (unique id)`);
      continue;
    }
    const classCount = classCounts.get(ref) ?? 0;
    if (classCount === 1) {
      resolved[ref] = { locator: `.${ref}`, cardinality: 1 };
      evidence.push(`${ref} → .${ref} (unique class)`);
      continue;
    }
    const tagName = ref.toLowerCase();
    const tagCount = tagCounts.get(tagName) ?? 0;
    if (tagCount === 1) {
      resolved[ref] = { locator: tagName, cardinality: 1 };
      evidence.push(`${ref} → ${tagName} (unique tag)`);
      continue;
    }
    unresolved.push(ref);
    evidence.push(
      `${ref} → unresolved (${
        dataRefCount > 1
          ? "duplicate data-ref"
          : idCount > 1
            ? "duplicate id"
            : classCount > 1
              ? "duplicate class"
              : tagCount > 1
                ? "duplicate tag"
                : "no data-ref, id, class or tag"
      })`,
    );
  }
  if (unresolved.length > 0) {
    // A partial binding would silently downgrade the missing refs to legacy
    // checks, so keep the binding all-or-nothing.
    return { unresolved, evidence };
  }
  return {
    binding: { specRev: spec.rev, refs: resolved },
    unresolved,
    evidence,
  };
}

/** Pure contract check used by the verifier and tests. */
export function dataRefName(locator: string): string | null {
  const match = locator.trim().match(/^\[data-ref=["']?([^"'\]]+)["']?\]$/);
  return match ? match[1] ?? null : null;
}
