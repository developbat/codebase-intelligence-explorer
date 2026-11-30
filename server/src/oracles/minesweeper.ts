export interface MinesweeperInput {
  width: number;
  height: number;
  /** Cell indices (row * width + col) that contain a mine. */
  mineCells: number[];
  /** Cell indices the player has opened. */
  openedCells: number[];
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

export function minesweeperIsWon(input: MinesweeperInput): MinesweeperResult {
  const { width, height } = input;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error("minesweeper.width and height must be positive integers");
  }
  const size = width * height;
  const valid = (index: number) => Number.isInteger(index) && index >= 0 && index < size;
  const mines = new Set(input.mineCells.filter(valid));
  const opened = new Set(input.openedCells.filter(valid));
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
