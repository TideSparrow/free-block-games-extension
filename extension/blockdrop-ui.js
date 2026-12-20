import {
  COLS,
  PIECE_COLORS,
  PIECES,
  ROWS,
  createGameState,
  deserializeState,
  dropIntervalMs,
  getGhostY,
  hardDrop,
  lockAndAdvance,
  serializeState,
  tryMove,
  tryRotate,
} from './blockdrop.js';

const stateKey = 'fbg-blockdrop-state-v1';
const bestKey = 'fbg-blockdrop-best-v1';
const soundKey = 'fbg-blockdrop-sound';

function drawBlock(ctx, px, py, size, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const r = Math.max(3, Math.floor(size * 0.2));
  const pad = 1.5;
  const x = px + pad;
  const y = py + pad;
  const w = size - pad * 2;
  const h = size - pad * 2;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Top glossy highlight
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, w - 4, Math.max(3, h * 0.28), Math.max(2, r - 1));
  ctx.fill();

  // Subtle bottom shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x + 2, y + h - 3, w - 4, 2);
  ctx.restore();
}

export function initBlockDrop({ message, isPlayTabActive }) {
  const boardCanvas = document.querySelector('#bd-board');
  const nextCanvas = document.querySelector('#bd-next');
  const scoreEl = document.querySelector('#bd-score');
  const bestEl = document.querySelector('#bd-best');
  const linesEl = document.querySelector('#bd-lines');
  const levelEl = document.querySelector('#bd-level');
  const overlay = document.querySelector('#bd-overlay');
  const overlayTitle = document.querySelector('#bd-overlay-title');
  const overlayBtn = document.querySelector('#bd-overlay-btn');
  const pauseBtn = document.querySelector('#bd-pause');
  const restartBtn = document.querySelector('#bd-restart');
  const soundBtn = document.querySelector('#bd-sound');

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cellSize = 34;
  const boardW = COLS * cellSize;
  const boardH = ROWS * cellSize;
  boardCanvas.width = boardW * dpr;
  boardCanvas.height = boardH * dpr;
  boardCanvas.style.width = `${boardW}px`;
  boardCanvas.style.height = `${boardH}px`;
  const ctx = boardCanvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const nextW = 92;
  const nextH = 60;
  nextCanvas.width = nextW * dpr;
  nextCanvas.height = nextH * dpr;
  nextCanvas.style.width = `${nextW}px`;
  nextCanvas.style.height = `${nextH}px`;
  const nctx = nextCanvas.getContext('2d');
  nctx.scale(dpr, dpr);

  let savedBest = 0;
  try {
    savedBest = Math.max(0, Number(localStorage.getItem(bestKey)) || 0);
  } catch { /* ignore */ }

  let state = null;
  try {
    const raw = localStorage.getItem(stateKey);
    if (raw) state = deserializeState(raw, savedBest);
  } catch { /* ignore */ }
  state ??= createGameState(savedBest);

  let paused = false;
  let lastTick = performance.now();
  let soundOn = true;
  try {
    soundOn = localStorage.getItem(soundKey) !== 'off';
  } catch { /* ignore */ }
  soundBtn.setAttribute('aria-pressed', String(soundOn));

  let audio;
  function beep(freq, endFreq, dur = 0.06, gain = 0.14, type = 'triangle') {
    if (!soundOn) return;
    try {
      audio ??= new AudioContext();
      if (audio.state !== 'running') audio.resume().catch(() => {});
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const env = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(gain, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(env).connect(audio.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch { /* ignore audio errors */ }
  }

  function persist() {
    try {
      localStorage.setItem(bestKey, String(state.best));
      localStorage.setItem(stateKey, serializeState(state));
    } catch { /* ignore */ }
  }

  function updateHud() {
    scoreEl.textContent = String(state.score);
    bestEl.textContent = String(state.best);
    linesEl.textContent = String(state.lines);
    levelEl.textContent = String(state.level);
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.textContent = message(paused ? 'resume' : 'pause');

    if (state.gameOver) {
      overlay.hidden = false;
      overlayTitle.textContent = message('gameOver');
      overlayBtn.textContent = message('playAgain');
    } else if (paused) {
      overlay.hidden = false;
      overlayTitle.textContent = message('paused');
      overlayBtn.textContent = message('resume');
    } else {
      overlay.hidden = true;
    }
  }

  function renderNext() {
    nctx.clearRect(0, 0, nextW, nextH);
    const def = PIECES.find((p) => p.id === state.nextId);
    if (!def) return;
    const size = 18;
    const maxX = Math.max(...def.cells.map(([x]) => x)) + 1;
    const maxY = Math.max(...def.cells.map(([, y]) => y)) + 1;
    const ox = Math.floor((nextW - maxX * size) / 2);
    const oy = Math.floor((nextH - maxY * size) / 2);
    for (const [cx, cy] of def.cells) {
      drawBlock(nctx, ox + cx * size, oy + cy * size, size, def.color);
    }
  }

  function renderBoard() {
    ctx.fillStyle = '#0c0e14';
    ctx.fillRect(0, 0, boardW, boardH);

    // Subtle arcade grid
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cellSize + 0.5, 0);
      ctx.lineTo(c * cellSize + 0.5, boardH);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * cellSize + 0.5);
      ctx.lineTo(boardW, r * cellSize + 0.5);
      ctx.stroke();
    }

    // Locked blocks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const id = state.board[r][c];
        if (id) drawBlock(ctx, c * cellSize, r * cellSize, cellSize, PIECE_COLORS[id]);
      }
    }

    // Active piece + ghost
    if (state.active && !state.gameOver) {
      const color = PIECE_COLORS[state.active.id];
      const ghostY = getGhostY(state.board, state.active);
      if (ghostY > state.active.y) {
        for (const [cx, cy] of state.active.cells) {
          const gx = (state.active.x + cx) * cellSize;
          const gy = (ghostY + cy) * cellSize;
          ctx.save();
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(gx + 2.5, gy + 2.5, cellSize - 5, cellSize - 5, 4);
          ctx.stroke();
          ctx.restore();
        }
      }
      for (const [cx, cy] of state.active.cells) {
        drawBlock(ctx, (state.active.x + cx) * cellSize, (state.active.y + cy) * cellSize, cellSize, color);
      }
    }
  }

  function drawAll() {
    renderBoard();
    renderNext();
    updateHud();
  }

  function stepDown() {
    if (paused || state.gameOver) return;
    if (!tryMove(state, 0, 1)) {
      const { cleared, gameOver } = lockAndAdvance(state);
      if (gameOver) beep(220, 90, 0.25, 0.18, 'sawtooth');
      else if (cleared > 0) beep(520, 880, 0.12, 0.18, 'sine');
      else beep(170, 120, 0.04, 0.1);
      persist();
    }
    drawAll();
  }

  function doHardDrop() {
    if (paused || state.gameOver) return;
    const { cleared, gameOver } = hardDrop(state);
    if (gameOver) beep(220, 90, 0.25, 0.18, 'sawtooth');
    else if (cleared > 0) beep(560, 960, 0.14, 0.2, 'sine');
    else beep(190, 110, 0.055, 0.14);
    persist();
    lastTick = performance.now();
    drawAll();
  }

  function restart() {
    state = createGameState(state.best);
    paused = false;
    lastTick = performance.now();
    persist();
    drawAll();
  }

  function togglePause() {
    if (state.gameOver) return;
    paused = !paused;
    lastTick = performance.now();
    persist();
    drawAll();
  }

  function setPaused(value) {
    if (state.gameOver || paused === value) return;
    paused = value;
    lastTick = performance.now();
    persist();
    drawAll();
  }

  pauseBtn.addEventListener('click', togglePause);
  restartBtn.addEventListener('click', restart);
  overlayBtn.addEventListener('click', () => {
    if (state.gameOver) restart();
    else togglePause();
  });
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    try { localStorage.setItem(soundKey, soundOn ? 'on' : 'off'); } catch { /* ignore */ }
  });

  // On-screen buttons
  document.querySelector('#bd-left').addEventListener('click', () => {
    if (!paused && tryMove(state, -1, 0)) { beep(280, 260, 0.03, 0.08); drawAll(); }
  });
  document.querySelector('#bd-right').addEventListener('click', () => {
    if (!paused && tryMove(state, 1, 0)) { beep(280, 260, 0.03, 0.08); drawAll(); }
  });
  document.querySelector('#bd-rotate').addEventListener('click', () => {
    if (!paused && tryRotate(state)) { beep(420, 520, 0.04, 0.1); drawAll(); }
  });
  document.querySelector('#bd-down').addEventListener('click', () => {
    if (!paused && !state.gameOver) {
      if (tryMove(state, 0, 1)) { state.score += 1; if (state.score > state.best) state.best = state.score; }
      else stepDown();
      lastTick = performance.now();
      drawAll();
    }
  });
  document.querySelector('#bd-drop').addEventListener('click', doHardDrop);

  // Keyboard controls when Play tab is active
  document.addEventListener('keydown', (e) => {
    if (!isPlayTabActive()) return;
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      if (!paused && tryMove(state, -1, 0)) { beep(280, 260, 0.03, 0.08); drawAll(); }
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      if (!paused && tryMove(state, 1, 0)) { beep(280, 260, 0.03, 0.08); drawAll(); }
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      if (!paused && tryRotate(state)) { beep(420, 520, 0.04, 0.1); drawAll(); }
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      if (!paused && !state.gameOver) {
        if (tryMove(state, 0, 1)) { state.score += 1; if (state.score > state.best) state.best = state.score; }
        else stepDown();
        lastTick = performance.now();
        drawAll();
      }
    } else if (e.key === ' ') {
      e.preventDefault();
      doHardDrop();
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      togglePause();
    }
  });

  window.addEventListener('pagehide', persist);

  function frame(now) {
    if (isPlayTabActive() && !paused && !state.gameOver) {
      if (now - lastTick >= dropIntervalMs(state.level)) {
        lastTick = now;
        stepDown();
      }
    } else {
      lastTick = now;
    }
    requestAnimationFrame(frame);
  }

  drawAll();
  requestAnimationFrame(frame);

  return {
    refreshLabels: updateHud,
    setPaused,
  };
}
