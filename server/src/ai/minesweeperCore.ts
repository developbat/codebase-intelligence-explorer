/**
 * Canonical Minesweeper core for the staged regression fixture. The product
 * path stays model-driven; this module only guarantees that the deterministic
 * stages (flags/timer/loss/reset/win) run on a known-playable core.
 */
export const MINESWEEPER_CORE_APP = `(function () {
  "use strict";
  var WIDTH = 9;
  var HEIGHT = 9;
  var MINE_COUNT = 10;
  var board = document.getElementById("board");
  var cells = [];
  var mines = [];
  var opened = [];
  var placed = false;

  function isNeighbor(row, col, safeRow, safeCol) {
    return Math.abs(row - safeRow) <= 1 && Math.abs(col - safeCol) <= 1;
  }

  function placeMines(safeRow, safeCol) {
    var candidates = [];
    for (var row = 0; row < HEIGHT; row++) {
      for (var col = 0; col < WIDTH; col++) {
        if (isNeighbor(row, col, safeRow, safeCol)) continue;
        candidates.push([row, col]);
      }
    }
    for (var i = candidates.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }
    mines = candidates.slice(0, MINE_COUNT);
  }

  function isMine(row, col) {
    return mines.some(function (mine) { return mine[0] === row && mine[1] === col; });
  }

  function countAdjacentMines(row, col) {
    var count = 0;
    for (var r = row - 1; r <= row + 1; r++) {
      for (var c = col - 1; c <= col + 1; c++) {
        if (r < 0 || r >= HEIGHT || c < 0 || c >= WIDTH) continue;
        if (r === row && c === col) continue;
        if (isMine(r, c)) count++;
      }
    }
    return count;
  }

  function isOpened(row, col) {
    return opened.some(function (cell) { return cell[0] === row && cell[1] === col; });
  }

  function revealCell(row, col) {
    if (row < 0 || row >= HEIGHT || col < 0 || col >= WIDTH) return;
    if (isOpened(row, col)) return;
    opened.push([row, col]);
    var cell = cells[row][col];
    cell.classList.add("opened");
    var count = countAdjacentMines(row, col);
    cell.setAttribute("data-adjacent", String(count));
    if (count > 0) {
      cell.textContent = String(count);
      cell.classList.add("n" + count);
      return;
    }
    for (var r = row - 1; r <= row + 1; r++) {
      for (var c = col - 1; c <= col + 1; c++) {
        if (r === row && c === col) continue;
        revealCell(r, c);
      }
    }
  }

  function openCell(row, col) {
    if (!placed) {
      placeMines(row, col);
      placed = true;
    }
    if (isOpened(row, col)) return;
    revealCell(row, col);
  }

  function buildBoard() {
    var fragment = document.createDocumentFragment();
    for (var row = 0; row < HEIGHT; row++) {
      cells[row] = [];
      for (var col = 0; col < WIDTH; col++) {
        var cell = document.createElement("button");
        cell.type = "button";
        cell.className = "cell";
        cell.setAttribute("data-row", String(row));
        cell.setAttribute("data-col", String(col));
        (function (r, c) {
          cell.addEventListener("click", function () { openCell(r, c); });
        })(row, col);
        fragment.appendChild(cell);
        cells[row][col] = cell;
      }
    }
    board.appendChild(fragment);
  }

  window.__cieProbe = function () {
    return {
      width: WIDTH,
      height: HEIGHT,
      mineCells: mines.map(function (mine) { return [mine[0], mine[1]]; }),
      openedCells: opened.map(function (cell) { return [cell[0], cell[1]]; }),
      adjacent: (function () {
        var matrix = [];
        for (var row = 0; row < HEIGHT; row++) {
          var line = [];
          for (var col = 0; col < WIDTH; col++) {
            line.push(countAdjacentMines(row, col));
          }
          matrix.push(line);
        }
        return matrix;
      })()
    };
  };

  buildBoard();
})();
`;

export const MINESWEEPER_CORE_HTML = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Minesweeper Stage 1</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; }
    #board { display: grid; grid-template-columns: repeat(9, 32px); gap: 2px; }
    .cell { width: 32px; height: 32px; background: #cbd5e1; border: 1px solid #94a3b8; }
  </style>
</head>
<body>
  <h1>Minesweeper</h1>
  <div id="board" data-ref="board"></div>
  <script src="app.js"></script>
</body>
</html>
`;
