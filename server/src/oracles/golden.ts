export interface OracleGoldenCase {
  name: string;
  input: unknown;
  expected: unknown;
}

const SOLVED_SUDOKU = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

const CONFLICT_SUDOKU = Array.from({ length: 9 }, () => Array(9).fill(0));
CONFLICT_SUDOKU[0]![0] = 5;
CONFLICT_SUDOKU[0]![1] = 5;

export const ORACLE_GOLDEN: OracleGoldenCase[] = [
  {
    name: "sudoku.conflicts",
    input: { grid: SOLVED_SUDOKU },
    expected: { valid: true, solved: true, empty: 0, conflicts: [] },
  },
  {
    name: "sudoku.conflicts",
    input: { grid: CONFLICT_SUDOKU },
    expected: {
      valid: false,
      solved: false,
      empty: 79,
      conflicts: [
        { row: 0, col: 0, value: 5, peers: ["0,1"] },
        { row: 0, col: 1, value: 5, peers: ["0,0"] },
      ],
    },
  },
  {
    name: "minesweeper.isWon",
    input: { width: 2, height: 2, mineCells: [0], openedCells: [1, 2, 3] },
    expected: {
      won: true,
      lost: false,
      openedMine: false,
      remainingSafe: 0,
      totalSafe: 3,
    },
  },
  {
    name: "minesweeper.isWon",
    input: { width: 2, height: 2, mineCells: [0], openedCells: [0] },
    expected: {
      won: false,
      lost: true,
      openedMine: true,
      remainingSafe: 3,
      totalSafe: 3,
    },
  },
  {
    name: "chess.legalMoves",
    input: { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", square: "e2" },
    expected: { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", square: "e2", moves: ["e3", "e4"] },
  },
  {
    name: "chess.legalMoves",
    input: { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", square: "g1" },
    expected: { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", square: "g1", moves: ["f3", "h3"] },
  },
  {
    name: "chess.legalMoves",
    input: { fen: "4k3/8/8/8/8/8/4r3/4K3 w - - 0 1", square: "e1" },
    expected: { fen: "4k3/8/8/8/8/8/4r3/4K3 w - - 0 1", square: "e1", moves: ["d1", "e2", "f1"] },
  },
  {
    name: "chess.legalMoves",
    input: { fen: "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1", square: "e5" },
    expected: { fen: "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1", square: "e5", moves: ["d6", "e6"] },
  },
  {
    name: "chess.legalMoves",
    input: { fen: "4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1", square: "e1" },
    expected: {
      fen: "4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1",
      square: "e1",
      moves: ["c1", "d1", "d2", "e2", "f1", "f2", "g1"],
    },
  },
  {
    name: "minesweeper.hasOpenedMine",
    input: { width: 2, height: 2, mineCells: [0], openedCells: [1] },
    expected: { won: false, lost: false, openedMine: false, remainingSafe: 2, totalSafe: 3 },
  },
  {
    name: "minesweeper.hasOpenedMine",
    input: { width: 2, height: 2, mineCells: [0], openedCells: [0] },
    expected: { won: false, lost: true, openedMine: true, remainingSafe: 3, totalSafe: 3 },
  },
  {
    name: "minesweeper.resetState",
    input: { width: 9, height: 9, status: "playing", openedCells: [], flaggedCells: [], elapsedSeconds: 0 },
    expected: { width: 9, height: 9, status: "playing", opened: 0, flags: 0, elapsedSeconds: 0 },
  },
  {
    name: "minesweeper.secondOpen",
    input: {
      width: 9,
      height: 9,
      mineCells: [[0, 0]],
      openedCells: [[1, 1], [2, 2]],
      lastClick: [2, 2],
    },
    expected: { last: [2, 2], openedLast: true, opened: 2 },
  },
  {
    name: "minesweeper.outcome",
    input: {
      width: 9,
      height: 9,
      status: "lost",
      mineCells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [1, 0]],
      openedCells: [[0, 0]],
    },
    expected: {
      width: 9,
      height: 9,
      status: "lost",
      mines: 10,
      opened: 1,
      openedMine: true,
      allSafeOpened: false,
    },
  },
  {
    name: "minesweeper.timer",
    input: { width: 9, height: 9, started: true, elapsedSeconds: 3 },
    expected: { width: 9, height: 9, started: true, elapsedSeconds: 3 },
  },
  {
    name: "minesweeper.flags",
    input: {
      width: 9,
      height: 9,
      mineCells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [1, 0]],
      openedCells: [],
      flaggedCells: [[5, 5]],
      remainingMines: 9,
    },
    expected: {
      width: 9,
      height: 9,
      mines: 10,
      flags: 1,
      remaining: 9,
      overlap: false,
    },
  },
  {
    name: "minesweeper.floodFill",
    input: {
      width: 3,
      height: 3,
      mineCells: [[0, 0]],
      openedCells: [[0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
      adjacent: [
        [0, 1, 0],
        [1, 1, 0],
        [0, 0, 0],
      ],
    },
    expected: {
      width: 3,
      height: 3,
      mines: 1,
      opened: 8,
      openedMine: false,
      numbersOk: true,
      closureOk: true,
      zeroOpened: 5,
    },
  },
  {
    name: "minesweeper.safeFirstClick",
    input: { width: 9, height: 9, mineCells: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], openedCells: [40] },
    expected: {
      width: 9,
      height: 9,
      mines: 10,
      opened: 1,
      won: false,
      lost: false,
      openedMine: false,
      remainingSafe: 70,
      totalSafe: 71,
    },
  },
  {
    name: "minesweeper.probeShape",
    input: { width: 9, height: 9, mineCells: [], openedCells: [] },
    expected: {
      width: 9,
      height: 9,
      won: false,
      lost: false,
      openedMine: false,
      remainingSafe: 81,
      totalSafe: 81,
    },
  },
  {
    name: "chess.hasLegalMove",
    input: { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", square: "e2", move: "e4" },
    expected: {
      fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      square: "e2",
      moves: ["e3", "e4"],
      move: "e4",
    },
  },
  {
    name: "chess.legalMoves",
    input: { fen: "4k3/P7/8/8/8/8/8/4K3 w - - 0 1", square: "a7" },
    expected: { fen: "4k3/P7/8/8/8/8/8/4K3 w - - 0 1", square: "a7", moves: ["a8=B", "a8=N", "a8=Q", "a8=R"] },
  },
];
