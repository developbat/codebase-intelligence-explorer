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

export function specRefs(spec: Spec): string[] {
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

function refTokens(ref: string): string[] {
  return ref
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function tokenHit(tokens: string[], names: string[]): boolean {
  return tokens.some((token) => names.includes(token));
}

function readRefs(spec: Spec, read: "count" | "text"): Set<string> {
  const refs = new Set<string>();
  for (const behavior of spec.behaviors) {
    for (const relation of behaviorRelations(behavior)) {
      if (relation.left.read === read) refs.add(relation.left.ref);
      if (relation.right && "read" in relation.right && relation.right.read === read) {
        refs.add(relation.right.ref);
      }
    }
  }
  return refs;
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
  let inputCount = 0;
  let buttonCount = 0;
  let headingCount = 0;
  let headingTag: string | null = null;
  let listItemCount = 0;
  for (const file of files) {
    const absolute = path.join(project.rootPath, file);
    const source = await readFile(absolute, "utf8").catch(() => "");
    if (!source || Buffer.byteLength(source) > MAX_FILE_BYTES) continue;
    inputCount += (source.match(/<input\b/gi) ?? []).length;
    buttonCount += (source.match(/<button\b/gi) ?? []).length;
    for (const match of source.matchAll(/<(h[1-6])\b/gi)) {
      headingCount += 1;
      headingTag = (match[1] ?? "").toLowerCase();
    }
    listItemCount +=
      (source.match(/<li\b/gi) ?? []).length +
      (source.match(/createElement\(\s*["']li["']/gi) ?? []).length;
  }
  const countRefs = readRefs(spec, "count");
  const textRefs = readRefs(spec, "text");
  const resolved: Record<string, { locator: string; cardinality?: number; optional?: boolean }> = {};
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
    const tokens = refTokens(ref);
    const cardinality = countRefs.has(ref) ? undefined : 1;
    if (tokenHit(tokens, ["input", "field", "textbox", "textfield"]) && inputCount === 1) {
      resolved[ref] = { locator: "input", ...(cardinality ? { cardinality } : {}) };
      evidence.push(`${ref} → input (unique input)`);
      continue;
    }
    if (tokenHit(tokens, ["button", "btn", "submit", "add"]) && buttonCount === 1) {
      resolved[ref] = { locator: "button", cardinality: 1 };
      evidence.push(`${ref} → button (unique button)`);
      continue;
    }
    if (
      tokenHit(tokens, ["heading", "title", "header", "h1", "h2", "h3"]) &&
      headingCount === 1 &&
      headingTag
    ) {
      resolved[ref] = { locator: headingTag, cardinality: 1 };
      evidence.push(`${ref} → ${headingTag} (unique heading)`);
      continue;
    }
    if (tokenHit(tokens, ["item", "todo", "entry", "li"]) && listItemCount >= 1) {
      if (countRefs.has(ref)) {
        resolved[ref] = { locator: "li", optional: true };
        evidence.push(`${ref} → li (dynamic list item)`);
        continue;
      }
      if (listItemCount === 1 && textRefs.has(ref)) {
        resolved[ref] = { locator: "li", cardinality: 1 };
        evidence.push(`${ref} → li (unique item)`);
        continue;
      }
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
  // A partial binding still gates the resolved refs. Unresolved refs return a
  // binding verdict, which the coverage gate treats as a test error and the
  // legacy browser_check owns.
  if (Object.keys(resolved).length === 0) {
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
