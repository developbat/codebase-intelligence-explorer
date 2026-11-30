export type ChessColor = "w" | "b";

type Piece = string | null;
type Board = Piece[][];

interface ChessState {
  board: Board;
  turn: ChessColor;
  castling: string;
  /** En-passant target square in algebraic notation, or null. */
  enPassant: string | null;
}

interface Move {
  fromRank: number;
  fromFile: number;
  toRank: number;
  toFile: number;
  promotion?: string;
  castle?: "K" | "Q";
  enPassant?: boolean;
}

const FILES = "abcdefgh";
const PROMOTIONS = ["q", "r", "b", "n"] as const;
const KNIGHT = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const KING = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
const ROOK_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const BISHOP_DIRS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function colorOf(piece: Piece): ChessColor | null {
  if (!piece) return null;
  return piece === piece.toUpperCase() ? "w" : "b";
}

function inBounds(rank: number, file: number): boolean {
  return rank >= 0 && rank < 8 && file >= 0 && file < 8;
}

function squareName(rank: number, file: number): string {
  return `${FILES[file]}${rank + 1}`;
}

function parseSquare(value: string): { rank: number; file: number } {
  if (!/^[a-h][1-8]$/.test(value)) throw new Error(`invalid square: ${value}`);
  return { file: value.charCodeAt(0) - 97, rank: Number(value[1]) - 1 };
}

export function parseFen(fen: string): ChessState {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) throw new Error("fen must contain at least 4 fields");
  const [placement, turn, castling, enPassant] = parts;
  if (turn !== "w" && turn !== "b") throw new Error("fen turn must be w or b");
  const board: Board = Array.from({ length: 8 }, () => Array<Piece>(8).fill(null));
  const rows = placement.split("/");
  if (rows.length !== 8) throw new Error("fen placement must have 8 ranks");
  rows.forEach((row, index) => {
    const rank = 7 - index;
    let file = 0;
    for (const char of row) {
      if (/\d/.test(char)) {
        file += Number(char);
        continue;
      }
      if (file > 7) throw new Error("fen rank overflows");
      board[rank]![file] = char;
      file += 1;
    }
    if (file !== 8) throw new Error("fen rank does not fill 8 files");
  });
  return {
    board,
    turn,
    castling: castling === "-" ? "" : castling,
    enPassant: enPassant && enPassant !== "-" ? enPassant : null,
  };
}

function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

function isAttacked(board: Board, rank: number, file: number, by: ChessColor): boolean {
  const pawnRank = by === "w" ? rank - 1 : rank + 1;
  for (const delta of [-1, 1]) {
    if (inBounds(pawnRank, file + delta)) {
      const piece = board[pawnRank]?.[file + delta];
      if (piece && colorOf(piece) === by && piece.toLowerCase() === "p") return true;
    }
  }
  for (const [dr, df] of KNIGHT) {
    const r = rank + dr;
    const f = file + df;
    if (!inBounds(r, f)) continue;
    const piece = board[r]?.[f];
    if (piece && colorOf(piece) === by && piece.toLowerCase() === "n") return true;
  }
  for (const [dr, df] of KING) {
    const r = rank + dr;
    const f = file + df;
    if (!inBounds(r, f)) continue;
    const piece = board[r]?.[f];
    if (piece && colorOf(piece) === by && piece.toLowerCase() === "k") return true;
  }
  const slide = (directions: number[][], types: string[]) => {
    for (const [dr, df] of directions) {
      let r = rank + dr;
      let f = file + df;
      while (inBounds(r, f)) {
        const piece = board[r]?.[f];
        if (piece) {
          if (colorOf(piece) === by && types.includes(piece.toLowerCase())) return true;
          break;
        }
        r += dr;
        f += df;
      }
    }
    return false;
  };
  return slide(ROOK_DIRS, ["r", "q"]) || slide(BISHOP_DIRS, ["b", "q"]);
}

function pieceMoves(state: ChessState, fromRank: number, fromFile: number): Move[] {
  const piece = state.board[fromRank]?.[fromFile];
  if (!piece) return [];
  const color = colorOf(piece);
  if (!color || color !== state.turn) return [];
  const kind = piece.toLowerCase();
  const moves: Move[] = [];
  const add = (toRank: number, toFile: number, extra: Partial<Move> = {}) => {
    if (!inBounds(toRank, toFile)) return;
    const target = state.board[toRank]?.[toFile];
    if (target && colorOf(target) === color) return;
    // Kings are never captured; a checked king means the position is illegal.
    if (target && target.toLowerCase() === "k") return;
    moves.push({ fromRank, fromFile, toRank, toFile, ...extra });
  };

  if (kind === "p") {
    const direction = color === "w" ? 1 : -1;
    const startRank = color === "w" ? 1 : 6;
    const lastRank = color === "w" ? 7 : 0;
    const one = fromRank + direction;
    if (inBounds(one, fromFile) && !state.board[one]?.[fromFile]) {
      if (one === lastRank) {
        for (const promotion of PROMOTIONS) add(one, fromFile, { promotion });
      } else {
        add(one, fromFile);
      }
      const two = fromRank + direction * 2;
      if (fromRank === startRank && inBounds(two, fromFile) && !state.board[two]?.[fromFile]) {
        add(two, fromFile);
      }
    }
    for (const delta of [-1, 1]) {
      const file = fromFile + delta;
      const target = state.board[one]?.[file];
      if (target && colorOf(target) !== color) {
        if (one === lastRank) {
          for (const promotion of PROMOTIONS) add(one, file, { promotion });
        } else {
          add(one, file);
        }
      }
      if (
        state.enPassant &&
        squareName(one, file) === state.enPassant &&
        !state.board[one]?.[file]
      ) {
        add(one, file, { enPassant: true });
      }
    }
    return moves;
  }

  if (kind === "n" || kind === "k") {
    for (const [dr, df] of kind === "n" ? KNIGHT : KING) add(fromRank + dr, fromFile + df);
    if (kind === "k") {
      const rank = color === "w" ? 0 : 7;
      if (fromRank === rank && fromFile === 4) {
        const kingSide = color === "w" ? "K" : "k";
        const queenSide = color === "w" ? "Q" : "q";
        const rook = color === "w" ? "R" : "r";
        if (
          state.castling.includes(kingSide) &&
          !state.board[rank]?.[5] &&
          !state.board[rank]?.[6] &&
          state.board[rank]?.[7] === rook &&
          !isAttacked(state.board, rank, 4, color === "w" ? "b" : "w") &&
          !isAttacked(state.board, rank, 5, color === "w" ? "b" : "w") &&
          !isAttacked(state.board, rank, 6, color === "w" ? "b" : "w")
        ) {
          add(rank, 6, { castle: "K" });
        }
        if (
          state.castling.includes(queenSide) &&
          !state.board[rank]?.[1] &&
          !state.board[rank]?.[2] &&
          !state.board[rank]?.[3] &&
          state.board[rank]?.[0] === rook &&
          !isAttacked(state.board, rank, 4, color === "w" ? "b" : "w") &&
          !isAttacked(state.board, rank, 3, color === "w" ? "b" : "w") &&
          !isAttacked(state.board, rank, 2, color === "w" ? "b" : "w")
        ) {
          add(rank, 2, { castle: "Q" });
        }
      }
    }
    return moves;
  }

  const directions =
    kind === "r" ? ROOK_DIRS : kind === "b" ? BISHOP_DIRS : [...ROOK_DIRS, ...BISHOP_DIRS];
  for (const [dr, df] of directions) {
    let r = fromRank + dr;
    let f = fromFile + df;
    while (inBounds(r, f)) {
      const target = state.board[r]?.[f];
      if (!target) {
        moves.push({ fromRank, fromFile, toRank: r, toFile: f });
      } else {
        if (colorOf(target) !== color && target.toLowerCase() !== "k") {
          moves.push({ fromRank, fromFile, toRank: r, toFile: f });
        }
        break;
      }
      r += dr;
      f += df;
    }
  }
  return moves;
}

function applyMove(state: ChessState, move: Move): ChessState {
  const board = cloneBoard(state.board);
  const piece = board[move.fromRank]![move.fromFile]!;
  board[move.fromRank]![move.fromFile] = null;
  if (move.enPassant) {
    board[move.fromRank]![move.toFile] = null;
  }
  board[move.toRank]![move.toFile] = move.promotion
    ? colorOf(piece) === "w"
      ? move.promotion.toUpperCase()
      : move.promotion
    : piece;
  if (move.castle) {
    const rank = move.fromRank;
    if (move.castle === "K") {
      board[rank]![5] = board[rank]![7];
      board[rank]![7] = null;
    } else {
      board[rank]![3] = board[rank]![0];
      board[rank]![0] = null;
    }
  }
  return {
    board,
    turn: state.turn === "w" ? "b" : "w",
    castling: state.castling,
    enPassant: null,
  };
}

function findKing(board: Board, color: ChessColor): { rank: number; file: number } | null {
  const king = color === "w" ? "K" : "k";
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) {
      if (board[rank]?.[file] === king) return { rank, file };
    }
  }
  return null;
}

function isLegal(state: ChessState, move: Move): boolean {
  const color = colorOf(state.board[move.fromRank]?.[move.fromFile] ?? null);
  if (!color) return false;
  const next = applyMove(state, move);
  const king = findKing(next.board, color);
  if (!king) return false;
  return !isAttacked(next.board, king.rank, king.file, color === "w" ? "b" : "w");
}

export interface ChessLegalMovesResult {
  fen: string;
  square: string;
  moves: string[];
}

/** Legal moves for one square, including castling, en passant and promotions. */
export function chessLegalMoves(fen: string, square: string): ChessLegalMovesResult {
  const state = parseFen(fen);
  const { rank, file } = parseSquare(square);
  const moves = pieceMoves(state, rank, file)
    .filter((move) => isLegal(state, move))
    .map((move) => {
      const suffix = move.promotion ? `=${move.promotion.toUpperCase()}` : "";
      return `${squareName(move.toRank, move.toFile)}${suffix}`;
    });
  return {
    fen,
    square,
    moves: [...new Set(moves)].sort(),
  };
}
