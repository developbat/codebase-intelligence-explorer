export type CellPair = [number, number];

/** Normalize every cell shape the generated apps use to [row, col]. */
export function cellPair(value: unknown): CellPair | null {
  if (Array.isArray(value) && value.length >= 2) {
    const row = Number(value[0]);
    const col = Number(value[1]);
    return Number.isInteger(row) && Number.isInteger(col) ? [row, col] : null;
  }
  if (typeof value === "string") {
    const match = value.trim().match(/^(-?\d+)\s*[,;:]\s*(-?\d+)$/);
    if (!match) return null;
    const row = Number(match[1]);
    const col = Number(match[2]);
    return Number.isInteger(row) && Number.isInteger(col) ? [row, col] : null;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const row = record.row ?? record.r ?? record.y;
    const col = record.col ?? record.c ?? record.x;
    if (typeof row === "number" && typeof col === "number") return [row, col];
  }
  return null;
}

export function cellPairs(value: unknown): CellPair[] {
  return Array.isArray(value)
    ? value.map(cellPair).filter((cell): cell is CellPair => cell !== null)
    : [];
}
