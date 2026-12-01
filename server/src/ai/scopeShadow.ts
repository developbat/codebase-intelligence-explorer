import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { diffLines } from "diff";

export interface ScopeBudget {
  maxAddedLines: number;
  maxDeletedLines: number;
  maxFiles: number;
}

export const DEFAULT_SCOPE_BUDGET: ScopeBudget = {
  maxAddedLines: 60,
  maxDeletedLines: 10,
  maxFiles: 2,
};

/** Extract a function body by brace matching; returns null when absent. */
export function functionBody(source: string, name: string): string | null {
  const pattern = new RegExp(
    `(?:function\\s+${name}\\s*\\(|(?:const|let|var)\\s+${name}\\s*=\\s*function\\s*\\(|${name}\\s*\\([^)]*\\)\\s*\\{)`,
    "m",
  );
  const match = pattern.exec(source);
  if (!match) return null;
  const start = source.indexOf("{", match.index);
  if (start < 0) return null;
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(match.index, index + 1);
    }
  }
  return null;
}

export function symbolHash(source: string, name: string): string | null {
  const body =
    name === name.toUpperCase()
      ? source.match(new RegExp(`(?:const|let|var)\\s+${name}\\s*=\\s*[^;]+;`))?.[0] ?? null
      : functionBody(source, name);
  if (!body) return null;
  return crypto.createHash("sha1").update(body.replace(/\s+/g, " ").trim()).digest("hex").slice(0, 12);
}

export function frozenHashes(
  files: Record<string, string>,
  symbols: string[],
): Record<string, string | null> {
  const source = Object.values(files).join("\n");
  return Object.fromEntries(symbols.map((symbol) => [symbol, symbolHash(source, symbol)]));
}

export interface DiffBudgetResult {
  addedLines: number;
  deletedLines: number;
  filesChanged: number;
  newFiles: string[];
  deletedFiles: string[];
  addedByFile: Record<string, number>;
  deletedByFile: Record<string, number>;
}

export function diffBudget(
  before: Record<string, string>,
  after: Record<string, string>,
): DiffBudgetResult {
  const addedByFile: Record<string, number> = {};
  const deletedByFile: Record<string, number> = {};
  const newFiles = Object.keys(after).filter((file) => !(file in before));
  const deletedFiles = Object.keys(before).filter((file) => !(file in after));
  let addedLines = 0;
  let deletedLines = 0;
  for (const file of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!(file in before) || !(file in after)) continue;
    if (before[file] === after[file]) continue;
    const parts = diffLines(before[file] ?? "", after[file] ?? "");
    let added = 0;
    let deleted = 0;
    for (const part of parts) {
      if (part.added) added += part.count ?? 0;
      if (part.removed) deleted += part.count ?? 0;
    }
    addedLines += added;
    deletedLines += deleted;
    if (added > 0 || deleted > 0) {
      addedByFile[file] = added;
      deletedByFile[file] = deleted;
    }
  }
  for (const file of newFiles) {
    addedLines += (after[file] ?? "").split("\n").length;
    addedByFile[file] = (after[file] ?? "").split("\n").length;
  }
  for (const file of deletedFiles) {
    deletedLines += (before[file] ?? "").split("\n").length;
    deletedByFile[file] = (before[file] ?? "").split("\n").length;
  }
  return {
    addedLines,
    deletedLines,
    filesChanged: Math.max(
      new Set([...Object.keys(addedByFile), ...Object.keys(deletedByFile)]).size,
      newFiles.length + deletedFiles.length,
    ),
    newFiles,
    deletedFiles,
    addedByFile,
    deletedByFile,
  };
}

export interface ScopeShadowInput {
  before: Record<string, string>;
  after: Record<string, string>;
  frozenSymbols: string[];
  budget?: ScopeBudget;
}

export interface ScopeShadowResult {
  frozenChanges: string[];
  diff: DiffBudgetResult;
  budgetExceeded: boolean;
  violations: string[];
}

/** Shadow-only: observe contract violations; it never blocks the run. */
export function scopeShadow(input: ScopeShadowInput): ScopeShadowResult {
  const budget = input.budget ?? DEFAULT_SCOPE_BUDGET;
  const beforeHashes = frozenHashes(input.before, input.frozenSymbols);
  const afterHashes = frozenHashes(input.after, input.frozenSymbols);
  const frozenChanges = input.frozenSymbols.filter(
    (symbol) => beforeHashes[symbol] !== afterHashes[symbol],
  );
  const diff = diffBudget(input.before, input.after);
  const budgetExceeded =
    diff.addedLines > budget.maxAddedLines ||
    diff.deletedLines > budget.maxDeletedLines ||
    diff.filesChanged > budget.maxFiles;
  const violations = [
    ...frozenChanges.map((symbol) => `frozen symbol changed: ${symbol}`),
    ...(diff.addedLines > budget.maxAddedLines
      ? [`added lines ${diff.addedLines} > ${budget.maxAddedLines}`]
      : []),
    ...(diff.deletedLines > budget.maxDeletedLines
      ? [`deleted lines ${diff.deletedLines} > ${budget.maxDeletedLines}`]
      : []),
    ...(diff.filesChanged > budget.maxFiles
      ? [`files changed ${diff.filesChanged} > ${budget.maxFiles}`]
      : []),
  ];
  return { frozenChanges, diff, budgetExceeded, violations };
}

export async function readScopeFiles(
  root: string,
  files: string[],
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const file of files) {
    try {
      out[file] = await readFile(path.join(root, file), "utf8");
    } catch {
      // missing files are handled by the diff
    }
  }
  return out;
}
