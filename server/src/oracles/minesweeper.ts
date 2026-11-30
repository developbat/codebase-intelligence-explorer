export interface MinesweeperInput {
  width: number;
  height: number;
  /** Cell indices (row * width + col) that contain a mine. */
  mineCells: Array<number | [number, number] | { row: number; col: number }>;
  /** Cell indices or [row,col] pairs the player has opened. */
  openedCells: Array<number | [number, number] | { row: number; col: number }>;
  /** Optional flagged cells; flags never make a board won by itself. */
  flaggedCells?: number[];
}

export interface MinesweeperResult {
  won: boolean;
  lost: boolean;
  openedMine: boolean;
  remainingSafe: number;
  totalSafe: number;
}

function normalizeCell(value: unknown, width: number, height: number): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (Array.isArray(value) && value.length === 2) {
    const [row, col] = value;
    if (typeof row === "number" && typeof col === "number") return row * width + col;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const row = record.row ?? record.r ?? record.y;
    const col = record.col ?? record.c ?? record.x;
    if (typeof row === "number" && typeof col === "number") return row * width + col;
  }
  void height;
  return null;
}

export function minesweeperIsWon(input: MinesweeperInput): MinesweeperResult {
  const { width, height } = input;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error("minesweeper.width and height must be positive integers");
  }
  const size = width * height;
  const valid = (index: number) => Number.isInteger(index) && index >= 0 && index < size;
  const mines = new Set(
    input.mineCells
      .map((cell) => normalizeCell(cell, width, height))
      .filter((cell): cell is number => cell !== null && valid(cell)),
  );
  const opened = new Set(
    input.openedCells
      .map((cell) => normalizeCell(cell, width, height))
      .filter((cell): cell is number => cell !== null && valid(cell)),
  );
  const openedMine = [...opened].some((cell) => mines.has(cell));
  const totalSafe = size - mines.size;
  const openedSafe = [...opened].filter((cell) => !mines.has(cell)).length;
  const remainingSafe = Math.max(0, totalSafe - openedSafe);
  return {
    won: !openedMine && remainingSafe === 0,
    lost: openedMine,
    openedMine,
    remainingSafe,
    totalSafe,
  };
}
