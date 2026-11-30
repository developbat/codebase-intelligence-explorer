import type { ProjectTask } from "../../../shared/tasks";

export interface ChecklistItem {
  id: string;
  title: string;
  acceptance: string;
}

const CHANGE_CUE =
  /\b(?:yap|ekle|değiştir|degistir|güncelle|guncelle|düzelt|duzelt|kaldır|kaldir|göster|goster|ayarla|oluştur|olustur|yaz|taşı|tasi|make|add|change|update|fix|remove|show|set|create|implement|write|build|use|replace)\b/i;

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "into",
  "that",
  "this",
  "these",
  "those",
  "must",
  "should",
  "will",
  "can",
  "may",
  "not",
  "are",
  "was",
  "were",
  "have",
  "has",
  "had",
  "each",
  "when",
  "then",
  "than",
  "only",
  "same",
  "other",
  "all",
  "any",
  "use",
  "using",
  "used",
  "task",
  "tasks",
  "user",
  "users",
  "one",
  "two",
  "both",
  "also",
  "make",
  "sure",
  "like",
  "such",
  "more",
  "most",
  "less",
  "least",
  "there",
  "their",
  "they",
  "them",
  "you",
  "your",
  "bir",
  "ve",
  "ile",
  "için",
  "icin",
  "olan",
  "olarak",
  "daha",
  "gibi",
  "her",
  "bu",
  "şu",
  "su",
  "veya",
  "ama",
  "ancak",
  "değil",
  "degil",
  "olmalı",
  "olmali",
  "gerekir",
  "kadar",
  "sonra",
  "önce",
  "once",
  "ayrı",
  "ayri",
  "değişiklik",
  "degisiklik",
]);

function normalize(value: string): string {
  return value
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function tokens(value: string): string[] {
  return [
    ...new Set(
      normalize(value)
        .replace(/[^a-z0-9_]+/g, " ")
        .split(" ")
        .filter((token) => token.length >= 3 && !STOPWORDS.has(token) && !/^\d+$/.test(token)),
    ),
  ];
}

/** Split on semicolons/newlines that are outside quotes and parentheses. */
function splitClauses(value: string): string[] {
  const clauses: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]!;
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === "'" && index > 0 && /[\p{L}\p{N}]/u.test(value[index - 1]!)) {
      // Turkish apostrophes such as index.html'de are word characters, not
      // quote delimiters.
      current += char;
      continue;
    }
    if (char === "'" || char === '"' || char === "`" || char === "“" || char === "‘") {
      quote = char;
      current += char;
      continue;
    }
    if (char === "(" || char === "[") depth += 1;
    if (char === ")" || char === "]") depth = Math.max(0, depth - 1);
    if ((char === ";" || char === "\n") && depth === 0) {
      clauses.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  clauses.push(current);
  return clauses;
}

function stripListMarker(value: string): string {
  return value
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "")
    .trim();
}

function usableAtom(value: string): boolean {
  const atom = value.trim();
  if (atom.length < 6) return false;
  return CHANGE_CUE.test(atom) || /[#.][A-Za-z_]|['"`“”‘’]/.test(atom);
}

/**
 * Extract explicit user clauses. Only enumerated/bulleted items or
 * semicolon/newline-separated change clauses count; a normal sentence stays
 * one atomic item. This keeps checklist granularity tied to what the user
 * actually listed, not to a model's summarisation.
 */
export function extractGoalAtoms(goal: string): string[] {
  const lines = goal.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const listItems = lines.filter((line) => /^(?:[-*•]|\d+[.)])\s+/.test(line));
  let atoms: string[];
  if (listItems.length >= 2) {
    atoms = listItems.map(stripListMarker);
  } else {
    atoms = splitClauses(goal).map(stripListMarker);
  }
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const atom of atoms) {
    if (!usableAtom(atom)) continue;
    const key = normalize(atom).replace(/\s+/g, " ").trim();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(atom.slice(0, 500));
  }
  return unique.length >= 2 ? unique : [];
}

function targetHints(atom: string): string[] {
  const hints = new Set<string>();
  for (const match of atom.matchAll(/#([A-Za-z_][\w-]*)/g)) {
    const value = match[1]!;
    if (!/^[0-9a-f]{3,8}$/i.test(value)) hints.add(normalize(value));
  }
  for (const match of atom.matchAll(/data-ref=["']([^"']+)["']/gi)) {
    hints.add(normalize(match[1]!));
  }
  for (const match of atom.matchAll(/'([^']{1,80})'|"([^"]{1,80})"|“([^”]{1,80})”/g)) {
    const value = match[1] ?? match[2] ?? match[3];
    if (value) hints.add(normalize(value));
  }
  for (const match of atom.matchAll(/\b(h[1-6]|button|input|canvas|table|ul|ol|nav|header|footer|main|section)\b/gi)) {
    hints.add(normalize(match[1]!));
  }
  return [...hints];
}

/** True when a clause is represented by a task's title/detail/acceptance. */
export function atomMatchesTask(atom: string, taskText: string): boolean {
  const text = normalize(taskText);
  const hints = targetHints(atom);
  if (hints.length > 0 && hints.some((hint) => text.includes(hint))) return true;
  const atomTokens = tokens(atom);
  if (atomTokens.length === 0) return false;
  const taskTokens = new Set(tokens(taskText));
  const hits = atomTokens.filter((token) => taskTokens.has(token)).length;
  return hits / atomTokens.length >= 0.5;
}

/**
 * Build the build-session checklist. When the user gave explicit clauses,
 * a task that swallows several of them is split so one checklist item cannot
 * hide multiple changes. Task ids stay stable when no split is needed.
 */
export function checklistForGoal(tasks: ProjectTask[], goal: string): ChecklistItem[] {
  const base = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    acceptance: task.acceptance ?? "The behavior works and is verified.",
  }));
  const atoms = extractGoalAtoms(goal);
  if (atoms.length < 2) return base;

  const used = new Set<number>();
  const items: ChecklistItem[] = [];
  for (const task of tasks) {
    // The build session already ends with one end-to-end verification. A
    // separate verification-only plan task is not a user behavior.
    if (task.verificationOnly || task.readOnly || task.action === "verify") continue;
    const taskText = `${task.title}\n${task.detail}\n${task.acceptance ?? ""}`;
    const matches = atoms
      .map((atom, index) => ({ atom, index }))
      .filter(({ atom, index }) => !used.has(index) && atomMatchesTask(atom, taskText));
    if (matches.length === 0) {
      // A planner task can repeat a clause another task already owns (for
      // example a separate "#go" follow-up). Drop it instead of creating a
      // duplicate checklist item that can never add coverage.
      const atomHints = new Set(atoms.flatMap((atom) => targetHints(atom)));
      const ownedHints = new Set(
        atoms
          .filter((_atom, index) => used.has(index))
          .flatMap((atom) => targetHints(atom)),
      );
      const relevantHints = targetHints(taskText).filter((hint) => atomHints.has(hint));
      const allOwned =
        relevantHints.length > 0 && relevantHints.every((hint) => ownedHints.has(hint));
      if (allOwned) continue;
    }
    if (matches.length > 1) {
      matches.forEach(({ atom, index }, atomIndex) => {
        used.add(index);
        items.push({
          id: `${task.id}-a${atomIndex + 1}`,
          title: atom,
          acceptance: `Implemented and verified: ${atom}`,
        });
      });
      continue;
    }
    items.push(base.find((item) => item.id === task.id)!);
    if (matches.length === 1) used.add(matches[0]!.index);
  }

  // A clause no task matched still belongs to the requested work. Keep it
  // visible as its own item instead of silently folding it into a neighbour.
  const anchor = tasks[tasks.length - 1];
  atoms.forEach((atom, index) => {
    if (used.has(index)) return;
    items.push({
      id: `${anchor?.id ?? "task-1"}-g${index + 1}`,
      title: atom,
      acceptance: `Implemented and verified: ${atom}`,
    });
  });
  return items;
}

const FILE_PATTERN =
  /\b([A-Za-z0-9_./-]+\.(?:py|js|mjs|cjs|ts|tsx|jsx|html?|css|scss|json|md|ya?ml|toml|txt|vue|svelte|go|rs|java|rb|php))\b/g;

export function filesNamedByChecklistItem(item: ChecklistItem): string[] {
  const files = new Set<string>();
  for (const match of `${item.title}\n${item.acceptance}`.matchAll(FILE_PATTERN)) {
    const file = match[1]!.replace(/^\.\//, "");
    if (file.includes("://")) continue;
    files.add(file);
  }
  return [...files];
}

/**
 * A checklist item that names concrete project files must change at least one
 * of them. This catches the common false pass where an agent implements only
 * the first clause and runs the existing test suite.
 */
export function checklistItemsMissingFiles(
  checklist: ChecklistItem[],
  changedFiles: string[],
  projectFiles: string[],
): ChecklistItem[] {
  const changed = new Set(changedFiles.map((file) => file.replace(/^\.\//, "")));
  const known = new Set(projectFiles.map((file) => file.replace(/^\.\//, "")));
  return checklist.filter((item) => {
    const files = filesNamedByChecklistItem(item);
    const relevant = files.filter((file) => known.has(file));
    if (relevant.length === 0) return false;
    return !relevant.some((file) => changed.has(file));
  });
}
