export const COLS = 10;
export const ROWS = 18;

export const PIECES = [
  { id: 'I', color: '#38bdf8', cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
  { id: 'O', color: '#fbbf24', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'T', color: '#a78bfa', cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  { id: 'S', color: '#34d399', cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { id: 'Z', color: '#fb7185', cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { id: 'J', color: '#60a5fa', cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  { id: 'L', color: '#fb923c', cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
];

export const PIECE_COLORS = Object.fromEntries(PIECES.map((p) => [p.id, p.color]));

export function createEmptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

export function createBag(random = Math.random) {
  const bag = PIECES.map((p) => p.id);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function spawnPiece(id) {
  const def = PIECES.find((p) => p.id === id) ?? PIECES[0];
  const cells = def.cells.map(([x, y]) => [x, y]);
  const maxX = Math.max(...cells.map(([x]) => x));
  const x = Math.floor((COLS - (maxX + 1)) / 2);
  return { id: def.id, cells, x, y: 0 };
}

export function rotateCells(cells) {
  const maxY = Math.max(...cells.map(([, y]) => y));
  const rotated = cells.map(([x, y]) => [maxY - y, x]);
  const minX = Math.min(...rotated.map(([x]) => x));
  const minY = Math.min(...rotated.map(([, y]) => y));
  return rotated.map(([x, y]) => [x - minX, y - minY]);
}

export function collides(board, piece, dx = 0, dy = 0, cells = piece.cells) {
  for (const [cx, cy] of cells) {
    const nx = piece.x + cx + dx;
    const ny = piece.y + cy + dy;
    if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
    if (ny >= 0 && board[ny][nx] !== null) return true;
  }
  return false;
}

export function getGhostY(board, piece) {
  let dy = 0;
  while (!collides(board, piece, 0, dy + 1)) dy++;
  return piece.y + dy;
}

export function tryMove(state, dx, dy) {
  if (state.gameOver || !state.active) return false;
  if (collides(state.board, state.active, dx, dy)) return false;
  state.active.x += dx;
  state.active.y += dy;
  return true;
}

export function tryRotate(state) {
  if (state.gameOver || !state.active || state.active.id === 'O') return false;
  const nextCells = rotateCells(state.active.cells);
  for (const kick of [0, -1, 1, -2, 2]) {
    if (!collides(state.board, state.active, kick, 0, nextCells)) {
      state.active.x += kick;
      state.active.cells = nextCells;
      return true;
    }
  }
  return false;
}

export function lockAndAdvance(state, random = Math.random) {
  const { board, active } = state;
  for (const [cx, cy] of active.cells) {
    const nx = active.x + cx;
    const ny = active.y + cy;
    if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
      board[ny][nx] = active.id;
    }
  }

  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y--) {
    if (board[y].every((cell) => cell !== null)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(null));
      cleared++;
      y++;
    }
  }

  const linePoints = [0, 100, 300, 500, 800];
  if (cleared > 0) {
    state.lines += cleared;
    state.score += (linePoints[cleared] ?? 800) * state.level;
    state.level = Math.min(15, 1 + Math.floor(state.lines / 10));
    if (state.score > state.best) state.best = state.score;
  }

  if (state.bag.length < 2) state.bag.push(...createBag(random));
  const nextId = state.nextId;
  state.nextId = state.bag.shift();
  state.active = spawnPiece(nextId);

  if (collides(state.board, state.active)) {
    state.gameOver = true;
  }
  return { cleared, gameOver: state.gameOver };
}

export function hardDrop(state, random = Math.random) {
  if (state.gameOver || !state.active) return { dropped: 0, cleared: 0, gameOver: state.gameOver };
  let dropped = 0;
  while (tryMove(state, 0, 1)) dropped++;
  state.score += dropped * 2;
  if (state.score > state.best) state.best = state.score;
  const result = lockAndAdvance(state, random);
  return { dropped, ...result };
}

export function dropIntervalMs(level) {
  return Math.max(120, 740 - (level - 1) * 52);
}

export function createGameState(best = 0, random = Math.random) {
  const bag = createBag(random);
  const firstId = bag.shift();
  const nextId = bag.shift();
  return {
    board: createEmptyBoard(),
    active: spawnPiece(firstId),
    nextId,
    bag,
    score: 0,
    best: Math.max(0, Number(best) || 0),
    lines: 0,
    level: 1,
    gameOver: false,
  };
}

export function serializeState(state) {
  return JSON.stringify({
    v: 1,
    board: state.board,
    active: state.active,
    nextId: state.nextId,
    bag: state.bag,
    score: state.score,
    best: state.best,
    lines: state.lines,
    level: state.level,
    gameOver: state.gameOver,
  });
}

export function deserializeState(raw, fallbackBest = 0) {
  try {
    const data = JSON.parse(raw);
    if (
      data?.v !== 1
      || !Array.isArray(data.board) || data.board.length !== ROWS
      || data.board.some((row) => !Array.isArray(row) || row.length !== COLS)
      || !data.active || !Array.isArray(data.active.cells)
      || typeof data.nextId !== 'string' || !Object.hasOwn(PIECE_COLORS, data.nextId)
    ) return null;

    return {
      board: data.board.map((row) => row.map((c) => (typeof c === 'string' && Object.hasOwn(PIECE_COLORS, c) ? c : null))),
      active: {
        id: Object.hasOwn(PIECE_COLORS, data.active.id) ? data.active.id : 'T',
        cells: data.active.cells.map(([x, y]) => [Number(x) || 0, Number(y) || 0]),
        x: Number(data.active.x) || 0,
        y: Number(data.active.y) || 0,
      },
      nextId: data.nextId,
      bag: Array.isArray(data.bag) && data.bag.length ? data.bag.filter((id) => Object.hasOwn(PIECE_COLORS, id)) : createBag(),
      score: Math.max(0, Number(data.score) || 0),
      best: Math.max(Number(fallbackBest) || 0, Number(data.best) || 0),
      lines: Math.max(0, Number(data.lines) || 0),
      level: Math.max(1, Number(data.level) || 1),
      gameOver: Boolean(data.gameOver),
    };
  } catch {
    return null;
  }
}
