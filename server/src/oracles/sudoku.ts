export type SudokuCell = number | null | 0;
export type SudokuGrid = SudokuCell[][];

export interface SudokuInput {
  grid: SudokuGrid;
  /** Grid width/height. Default 9. */
  size?: number;
  /** Rows per box. Default 3 (or 2 for an 8x8 board). */
  boxRows?: number;
  /** Columns per box. Default 3 (or 4 for an 8x8 board). */
  boxCols?: number;
}

export interface SudokuConflict {
  row: number;
  col: number;
  value: number;
  /** Other cells with the same value in a shared row, column or box. */
  peers: string[];
}

export interface SudokuResult {
  valid: boolean;
  solved: boolean;
  empty: number;
  conflicts: SudokuConflict[];
}

function key(row: number, col: number): string {
  return `${row},${col}`;
}

function normalizeInput(input: SudokuGrid | SudokuInput): Required<SudokuInput> {
  const value = Array.isArray(input) ? { grid: input } : input;
  const size = value.size ?? value.grid.length;
  if (size < 2 || size > 16) throw new Error("sudoku.size must be between 2 and 16");
  const boxRows =
    value.boxRows ?? (size === 9 ? 3 : size === 8 ? 2 : Math.round(Math.sqrt(size)));
  const boxCols = value.boxCols ?? (size === 9 ? 3 : size === 8 ? 4 : boxRows);
  if (boxRows < 1 || boxCols < 1 || size % boxRows !== 0 || size % boxCols !== 0) {
    throw new Error("sudoku box dimensions must divide the grid size");
  }
  return { grid: value.grid, size, boxRows, boxCols };
}

export function sudokuConflicts(input: SudokuGrid | SudokuInput): SudokuResult {
  const { grid, size, boxRows, boxCols } = normalizeInput(input);
  if (grid.length !== size || grid.some((row) => row.length !== size)) {
    throw new Error(`sudoku.grid must be a ${size}x${size} matrix`);
  }
  const conflicts: SudokuConflict[] = [];
  let empty = 0;
  const peersByCell = new Map<string, Set<string>>();
  const addPeer = (a: string, b: string) => {
    if (a === b) return;
    if (!peersByCell.has(a)) peersByCell.set(a, new Set());
    peersByCell.get(a)!.add(b);
  };
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const value = grid[row]?.[col];
      if (!value) {
        empty += 1;
        continue;
      }
      if (value < 1 || value > size) {
        conflicts.push({ row, col, value, peers: [] });
        continue;
      }
      const here = key(row, col);
      for (let other = 0; other < size; other += 1) {
        if (other !== col && grid[row]?.[other] === value) addPeer(here, key(row, other));
        if (other !== row && grid[other]?.[col] === value) addPeer(here, key(other, col));
      }
      const boxRow = Math.floor(row / boxRows) * boxRows;
      const boxCol = Math.floor(col / boxCols) * boxCols;
      for (let r = boxRow; r < boxRow + boxRows; r += 1) {
        for (let c = boxCol; c < boxCol + boxCols; c += 1) {
          if ((r !== row || c !== col) && grid[r]?.[c] === value) addPeer(here, key(r, c));
        }
      }
    }
  }
  for (const [cell, peers] of peersByCell) {
    const [row, col] = cell.split(",").map(Number);
    conflicts.push({
      row,
      col,
      value: Number(grid[row]?.[col]),
      peers: [...peers].sort(),
    });
  }
  conflicts.sort((a, b) => a.row - b.row || a.col - b.col);
  return {
    valid: conflicts.length === 0,
    solved: conflicts.length === 0 && empty === 0,
    empty,
    conflicts,
  };
}
