export interface EditMatch {
  start: number;
  end: number;
  matched: string;
  mode: "exact" | "line-trimmed";
}

export type EditMatchResult =
  | { ok: true; match: EditMatch }
  | { ok: false; reason: "not_found" | "ambiguous"; count: number };

function countOccurrences(content: string, find: string): number {
  if (!find) return 0;
  return content.split(find).length - 1;
}

/**
 * Find the smallest unique edit target. Exact matches are preferred; when the
 * model drops indentation or line-ending differences, a line-trimmed contiguous
 * block is accepted only if it is unique.
 */
export function findEditMatch(content: string, find: string): EditMatchResult {
  if (!find) return { ok: false, reason: "not_found", count: 0 };
  const exactCount = countOccurrences(content, find);
  if (exactCount === 1) {
    const start = content.indexOf(find);
    return {
      ok: true,
      match: { start, end: start + find.length, matched: find, mode: "exact" },
    };
  }
  if (exactCount > 1) {
    return { ok: false, reason: "ambiguous", count: exactCount };
  }

  const findLines = find.replace(/\r\n/g, "\n").split("\n");
  if (findLines.length === 0) return { ok: false, reason: "not_found", count: 0 };
  const contentLines = content.split("\n");
  const offsets: number[] = [];
  let offset = 0;
  for (const line of contentLines) {
    offsets.push(offset);
    offset += line.length + 1;
  }

  const candidates: EditMatch[] = [];
  for (let startLine = 0; startLine + findLines.length <= contentLines.length; startLine += 1) {
    let matches = true;
    for (let line = 0; line < findLines.length; line += 1) {
      if (contentLines[startLine + line].trim() !== findLines[line].trim()) {
        matches = false;
        break;
      }
    }
    if (!matches) continue;
    const endLine = startLine + findLines.length - 1;
    const start = offsets[startLine];
    const end = offsets[endLine] + contentLines[endLine].length;
    candidates.push({
      start,
      end,
      matched: content.slice(start, end),
      mode: "line-trimmed",
    });
    if (candidates.length > 1) break;
  }
  if (candidates.length === 1) return { ok: true, match: candidates[0] };
  if (candidates.length > 1) {
    return { ok: false, reason: "ambiguous", count: candidates.length };
  }
  return { ok: false, reason: "not_found", count: 0 };
}

/** Preserve the original block indentation when a whitespace-normalized match is used. */
export function replacementForMatch(match: EditMatch, replace: string): string {
  if (match.mode !== "line-trimmed") return replace;
  const base = match.matched.match(/^[ \t]*/)?.[0] ?? "";
  if (!base) return replace;
  const firstNonEmpty = replace.split("\n").find((line) => line.trim());
  if (firstNonEmpty?.startsWith(base)) return replace;
  return replace
    .split("\n")
    .map((line) => (line.trim() ? `${base}${line}` : line))
    .join("\n");
}

/**
 * Return the closest exact current snippet for a failed find. This is a ticket
 * for the model: copy the snippet into `find` instead of guessing again.
 */
export function suggestEditSnippet(content: string, find: string, maxLines = 24): string | null {
  const findLines = find.replace(/\r\n/g, "\n").split("\n").filter((line) => line.trim());
  if (findLines.length === 0) return null;
  const contentLines = content.replace(/\r\n/g, "\n").split("\n");
  const tokenize = (value: string) =>
    new Set(value.toLowerCase().match(/[a-z0-9_$]{2,}/g) ?? []);
  const findTokens = tokenize(findLines.join(" "));
  if (findTokens.size === 0) return null;
  const windowSize = Math.max(3, Math.min(maxLines, findLines.length + 4));
  let best = { score: 0, start: -1, end: -1 };
  for (let start = 0; start + windowSize <= contentLines.length; start += 1) {
    const window = contentLines.slice(start, start + windowSize).join("\n");
    const windowTokens = tokenize(window);
    let hits = 0;
    for (const token of findTokens) if (windowTokens.has(token)) hits += 1;
    const score = hits / findTokens.size;
    if (score > best.score) best = { score, start, end: start + windowSize };
  }
  if (best.score < 0.25 || best.start < 0) return null;
  return contentLines.slice(best.start, best.end).join("\n").trimEnd();
}
