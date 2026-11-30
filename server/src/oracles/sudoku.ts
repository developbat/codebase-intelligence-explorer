export type SudokuCell = number | null | 0;
export type SudokuGrid = SudokuCell[][];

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

export function sudokuConflicts(grid: SudokuGrid): SudokuResult {
  if (grid.length !== 9 || grid.some((row) => row.length !== 9)) {
    throw new Error("sudoku.grid must be a 9x9 matrix");
  }
  const conflicts: SudokuConflict[] = [];
  let empty = 0;
  const peersByCell = new Map<string, Set<string>>();
  const addPeer = (a: string, b: string) => {
    if (a === b) return;
    if (!peersByCell.has(a)) peersByCell.set(a, new Set());
    peersByCell.get(a)!.add(b);
  };
  for (let row = 0; row < 9; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      const value = grid[row]?.[col];
      if (!value) {
        empty += 1;
        continue;
      }
      if (value < 1 || value > 9) {
        conflicts.push({ row, col, value, peers: [] });
        continue;
      }
      const here = key(row, col);
      for (let other = 0; other < 9; other += 1) {
        if (other !== col && grid[row]?.[other] === value) addPeer(here, key(row, other));
        if (other !== row && grid[other]?.[col] === value) addPeer(here, key(other, col));
      }
      const boxRow = Math.floor(row / 3) * 3;
      const boxCol = Math.floor(col / 3) * 3;
      for (let r = boxRow; r < boxRow + 3; r += 1) {
        for (let c = boxCol; c < boxCol + 3; c += 1) {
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
