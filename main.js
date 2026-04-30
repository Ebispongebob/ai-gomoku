const SIZE = 15;
const EMPTY = 0;
const HUMAN = 1;
const AI = 2;
const WIN_LENGTH = 5;
const WIN_SCORE = 100_000_000;
const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

const boardEl = document.querySelector("#board");
const statusText = document.querySelector("#statusText");
const hintText = document.querySelector("#hintText");
const turnBadge = document.querySelector("#turnBadge");
const thinkingEl = document.querySelector("#thinking");
const difficultyEl = document.querySelector("#difficulty");
const newGameBtn = document.querySelector("#newGameBtn");
const undoBtn = document.querySelector("#undoBtn");
const humanScoreEl = document.querySelector("#humanScore");
const aiScoreEl = document.querySelector("#aiScore");
const drawScoreEl = document.querySelector("#drawScore");

let board;
let cells = [];
let moveHistory = [];
let humanTurn = true;
let gameOver = false;
let aiTimer = null;
let lastMove = null;
let winLine = [];
let score = { human: 0, ai: 0, draw: 0 };

init();

function init() {
  createBoard();
  bindEvents();
  startNewGame();
}

function createBoard() {
  const fragment = document.createDocumentFragment();
  cells = [];

  for (let r = 0; r < SIZE; r += 1) {
    cells[r] = [];
    for (let c = 0; c < SIZE; c += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.row = String(r);
      cell.dataset.col = String(c);
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", `${r + 1} 行 ${c + 1} 列，空位`);
      fragment.appendChild(cell);
      cells[r][c] = cell;
    }
  }

  boardEl.appendChild(fragment);
}

function bindEvents() {
  boardEl.addEventListener("click", onBoardClick);
  newGameBtn.addEventListener("click", startNewGame);
  undoBtn.addEventListener("click", undoRound);
  difficultyEl.addEventListener("change", () => {
    if (!gameOver && moveHistory.length > 0) {
      setHint(`已切换到「${difficultyName()}」难度，下一步 AI 将采用新策略。`);
    }
  });
}

function startNewGame() {
  clearTimeout(aiTimer);
  board = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
  moveHistory = [];
  humanTurn = true;
  gameOver = false;
  lastMove = null;
  winLine = [];
  render();
  updateStatus("轮到你落子", "点击棋盘任意空位开始。", "black");
  thinkingEl.hidden = true;
}

function onBoardClick(event) {
  const cell = event.target.closest(".cell");
  if (!cell || gameOver || !humanTurn) return;

  const row = Number(cell.dataset.row);
  const col = Number(cell.dataset.col);
  if (!isInside(row, col) || board[row][col] !== EMPTY) return;

  makeMove(row, col, HUMAN);
  const result = resolveAfterMove(row, col, HUMAN);
  if (result) return;

  humanTurn = false;
  updateStatus("AI 正在思考", "请稍候，白棋会寻找最佳攻防点。", "white");
  thinkingEl.hidden = false;
  render();

  aiTimer = setTimeout(playAiTurn, 260);
}

function playAiTurn() {
  if (gameOver) return;

  const move = findBestMove();
  if (!move) {
    endGame("draw");
    return;
  }

  makeMove(move.row, move.col, AI);
  const result = resolveAfterMove(move.row, move.col, AI);
  if (result) return;

  humanTurn = true;
  updateStatus("轮到你落子", aiMoveHint(move), "black");
  thinkingEl.hidden = true;
  render();
}

function makeMove(row, col, role) {
  board[row][col] = role;
  lastMove = { row, col };
  moveHistory.push({ row, col, role });
}

function resolveAfterMove(row, col, role) {
  const line = getWinLine(row, col, role);
  if (line.length >= WIN_LENGTH) {
    winLine = line;
    endGame(role === HUMAN ? "human" : "ai");
    return true;
  }

  if (moveHistory.length === SIZE * SIZE) {
    endGame("draw");
    return true;
  }

  return false;
}

function endGame(winner) {
  gameOver = true;
  humanTurn = false;
  thinkingEl.hidden = true;

  if (winner === "human") {
    score.human += 1;
    updateStatus("你赢了！", "漂亮的五连！点击「重新开始」再来一局。", "black");
  } else if (winner === "ai") {
    score.ai += 1;
    updateStatus("AI 获胜", "白棋率先连成五子。再试一次，注意堵住冲四。", "white");
  } else {
    score.draw += 1;
    updateStatus("平局", "棋盘已满，双方未分胜负。", "black");
  }

  updateScore();
  render();
}

function undoRound() {
  if (moveHistory.length === 0 || thinkingEl.hidden === false || gameOver) return;
  clearTimeout(aiTimer);

  // 悔棋回到玩家回合：通常撤销 AI 与玩家各一步；如只下了一步则只撤销一步。
  const steps = moveHistory.length >= 2 ? 2 : 1;
  for (let i = 0; i < steps; i += 1) {
    const move = moveHistory.pop();
    if (move) board[move.row][move.col] = EMPTY;
  }

  lastMove = moveHistory.at(-1) ? { row: moveHistory.at(-1).row, col: moveHistory.at(-1).col } : null;
  humanTurn = true;
  updateStatus("轮到你落子", "已撤销上一轮落子。", "black");
  render();
}

function render() {
  const winSet = new Set(winLine.map(({ row, col }) => `${row},${col}`));

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const cell = cells[r][c];
      const value = board[r][c];
      const isLast = lastMove && lastMove.row === r && lastMove.col === c;
      const isWin = winSet.has(`${r},${c}`);

      cell.className = `cell${isLast ? " last" : ""}${isWin ? " win" : ""}`;
      cell.disabled = gameOver || !humanTurn || value !== EMPTY;
      cell.innerHTML = "";

      if (value !== EMPTY) {
        const stone = document.createElement("span");
        stone.className = `stone ${value === HUMAN ? "black" : "white"}`;
        cell.appendChild(stone);
        cell.setAttribute("aria-label", `${r + 1} 行 ${c + 1} 列，${value === HUMAN ? "黑棋" : "白棋"}`);
      } else {
        cell.setAttribute("aria-label", `${r + 1} 行 ${c + 1} 列，空位`);
      }
    }
  }

  undoBtn.disabled = moveHistory.length === 0 || thinkingEl.hidden === false || gameOver;
}

function updateStatus(title, hint, color) {
  statusText.textContent = title;
  setHint(hint);
  turnBadge.textContent = color === "white" ? "白棋" : "黑棋";
  turnBadge.classList.toggle("white", color === "white");
  turnBadge.classList.toggle("black", color !== "white");
}

function setHint(text) {
  hintText.textContent = text;
}

function updateScore() {
  humanScoreEl.textContent = String(score.human);
  aiScoreEl.textContent = String(score.ai);
  drawScoreEl.textContent = String(score.draw);
}

function aiMoveHint(move) {
  const letters = "ABCDEFGHIJKLMNO";
  return `AI 落在 ${letters[move.col]}${move.row + 1}。继续寻找连五机会。`;
}

function difficultyName() {
  return { easy: "休闲", medium: "标准", hard: "困难" }[difficultyEl.value] ?? "标准";
}

function findBestMove() {
  if (moveHistory.length === 0) return { row: 7, col: 7 };

  const candidates = generateCandidates(24);
  if (candidates.length === 0) return null;

  const aiWin = findImmediateMove(candidates, AI);
  if (aiWin) return aiWin;

  const humanWin = findImmediateMove(candidates, HUMAN);
  if (humanWin) return humanWin;

  if (difficultyEl.value === "easy") {
    return chooseEasyMove(candidates);
  }

  const depth = difficultyEl.value === "hard" ? 2 : 1;
  const rootLimit = difficultyEl.value === "hard" ? 18 : 14;
  let bestMove = candidates[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  for (const move of candidates.slice(0, rootLimit)) {
    board[move.row][move.col] = AI;
    const score = minimax(depth - 1, alpha, beta, false);
    board[move.row][move.col] = EMPTY;

    const jitter = Math.random() * 0.001;
    if (score + jitter > bestScore) {
      bestScore = score + jitter;
      bestMove = move;
    }
    alpha = Math.max(alpha, bestScore);
  }

  return bestMove;
}

function chooseEasyMove(candidates) {
  const pool = candidates.slice(0, Math.min(7, candidates.length));
  const total = pool.reduce((sum, move, index) => sum + (pool.length - index) ** 2, 0);
  let cursor = Math.random() * total;

  for (let i = 0; i < pool.length; i += 1) {
    cursor -= (pool.length - i) ** 2;
    if (cursor <= 0) return pool[i];
  }

  return pool[0];
}

function findImmediateMove(candidates, role) {
  for (const move of candidates) {
    board[move.row][move.col] = role;
    const win = getWinLine(move.row, move.col, role).length >= WIN_LENGTH;
    board[move.row][move.col] = EMPTY;
    if (win) return move;
  }
  return null;
}

function minimax(depth, alpha, beta, maximizing) {
  if (depth === 0) return evaluateBoard();

  const role = maximizing ? AI : HUMAN;
  const candidates = generateCandidates(depth >= 2 ? 12 : 16);

  if (candidates.length === 0) return evaluateBoard();

  if (maximizing) {
    let value = -Infinity;
    for (const move of candidates) {
      board[move.row][move.col] = role;
      const score = getWinLine(move.row, move.col, role).length >= WIN_LENGTH
        ? WIN_SCORE + depth
        : minimax(depth - 1, alpha, beta, false);
      board[move.row][move.col] = EMPTY;

      value = Math.max(value, score);
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  }

  let value = Infinity;
  for (const move of candidates) {
    board[move.row][move.col] = role;
    const score = getWinLine(move.row, move.col, role).length >= WIN_LENGTH
      ? -WIN_SCORE - depth
      : minimax(depth - 1, alpha, beta, true);
    board[move.row][move.col] = EMPTY;

    value = Math.min(value, score);
    beta = Math.min(beta, value);
    if (alpha >= beta) break;
  }
  return value;
}

function generateCandidates(limit = 20) {
  const seen = new Set();
  const candidates = [];

  if (moveHistory.length === 0 && !hasStoneOnBoard()) {
    return [{ row: 7, col: 7, score: 0 }];
  }

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === EMPTY) continue;

      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const nr = r + dr;
          const nc = c + dc;
          const key = `${nr},${nc}`;
          if (!isInside(nr, nc) || board[nr][nc] !== EMPTY || seen.has(key)) continue;

          seen.add(key);
          const attack = evaluateMove(nr, nc, AI);
          const defense = evaluateMove(nr, nc, HUMAN);
          candidates.push({
            row: nr,
            col: nc,
            score: Math.max(attack, defense * 1.12) + Math.min(attack, defense) * 0.18 + centerBias(nr, nc),
          });
        }
      }
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, limit);
}

function evaluateBoard() {
  let aiScore = 0;
  let humanScore = 0;

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === AI) aiScore += evaluatePoint(r, c, AI);
      if (board[r][c] === HUMAN) humanScore += evaluatePoint(r, c, HUMAN);
    }
  }

  return aiScore - humanScore * 1.08;
}

function evaluateMove(row, col, role) {
  board[row][col] = role;
  const value = evaluatePoint(row, col, role);
  board[row][col] = EMPTY;
  return value;
}

function evaluatePoint(row, col, role) {
  let total = 0;
  let openThrees = 0;
  let openFours = 0;

  for (const [dr, dc] of DIRECTIONS) {
    const shape = analyzeDirection(row, col, dr, dc, role);
    const score = scoreShape(shape.count, shape.openEnds);
    total += score;
    if (shape.count === 4 && shape.openEnds === 2) openFours += 1;
    if (shape.count === 3 && shape.openEnds === 2) openThrees += 1;
  }

  // 复合威胁：双活三、活三加冲四通常能强迫对手防守。
  if (openFours >= 1 && openThrees >= 1) total += 750_000;
  if (openThrees >= 2) total += 220_000;

  return total;
}

function analyzeDirection(row, col, dr, dc, role) {
  let count = 1;
  let openEnds = 0;

  let r = row + dr;
  let c = col + dc;
  while (isInside(r, c) && board[r][c] === role) {
    count += 1;
    r += dr;
    c += dc;
  }
  if (isInside(r, c) && board[r][c] === EMPTY) openEnds += 1;

  r = row - dr;
  c = col - dc;
  while (isInside(r, c) && board[r][c] === role) {
    count += 1;
    r -= dr;
    c -= dc;
  }
  if (isInside(r, c) && board[r][c] === EMPTY) openEnds += 1;

  return { count, openEnds };
}

function scoreShape(count, openEnds) {
  if (count >= 5) return WIN_SCORE;
  if (openEnds === 0) return 0;
  if (count === 4 && openEnds === 2) return 1_800_000;
  if (count === 4 && openEnds === 1) return 240_000;
  if (count === 3 && openEnds === 2) return 90_000;
  if (count === 3 && openEnds === 1) return 12_000;
  if (count === 2 && openEnds === 2) return 6_000;
  if (count === 2 && openEnds === 1) return 900;
  return 40;
}

function getWinLine(row, col, role) {
  for (const [dr, dc] of DIRECTIONS) {
    const line = [{ row, col }];

    let r = row + dr;
    let c = col + dc;
    while (isInside(r, c) && board[r][c] === role) {
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }

    r = row - dr;
    c = col - dc;
    while (isInside(r, c) && board[r][c] === role) {
      line.unshift({ row: r, col: c });
      r -= dr;
      c -= dc;
    }

    if (line.length >= WIN_LENGTH) return line;
  }

  return [];
}

function hasStoneOnBoard() {
  return board.some((row) => row.some((cell) => cell !== EMPTY));
}

function centerBias(row, col) {
  const center = (SIZE - 1) / 2;
  return Math.max(0, 14 - (Math.abs(row - center) + Math.abs(col - center))) * 4;
}

function isInside(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}
