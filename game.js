/* ============================================================
   BUSCAMINAS – game.js
   Sin base de datos · Sin registro · Tableros aleatorios
   ============================================================ */

(function () {
  'use strict';

  // ─── DIFFICULTY PRESETS ─────────────────────────────────────
  const PRESETS = {
    easy:   { rows: 9,  cols: 9,  mines: 10 },
    medium: { rows: 16, cols: 16, mines: 40 },
    hard:   { rows: 16, cols: 30, mines: 99 },
  };

  // ─── STATE ──────────────────────────────────────────────────
  let state = {
    rows: 9, cols: 9, mines: 10,
    board: [],     // 2D array of cell objects
    minesLeft: 0,
    revealed: 0,
    totalSafe: 0,
    gameOver: false,
    won: false,
    started: false,  // first click happened
    timerInterval: null,
    seconds: 0,
    level: 'easy',
    longPressTimer: null,
    touchMoved: false,
  };

  // ─── DOM REFS ────────────────────────────────────────────────
  const $ = id => document.getElementById(id);
  const diffPanel   = $('difficulty-panel');
  const gameArea    = $('game-area');
  const boardEl     = $('board');
  const minesCount  = $('mines-count');
  const timerCount  = $('timer-count');
  const resetFace   = $('reset-face');
  const overlay     = $('overlay');
  const overlayEmoji= $('overlay-emoji');
  const overlayTitle= $('overlay-title');
  const overlaySub  = $('overlay-sub');
  const overlayCard = overlay.querySelector('.overlay-card');
  const customSettings = $('custom-settings');

  // ─── DIFFICULTY BUTTONS ──────────────────────────────────────
  let selectedLevel = 'easy';
  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      selectedLevel = btn.dataset.level;
      customSettings.hidden = selectedLevel !== 'custom';
    });
  });

  // ─── CUSTOM SLIDERS ──────────────────────────────────────────
  function setupSlider(id, valId, max_fn) {
    const input = $(id);
    const val   = $(valId);
    input.addEventListener('input', () => {
      val.textContent = input.value;
      // Clamp mines slider dynamically
      if (id !== 'custom-mines') {
        const maxMines = Math.floor(
          parseInt($('custom-rows').value) * parseInt($('custom-cols').value) * 0.85
        );
        $('custom-mines').max = Math.min(maxMines, 700);
        $('custom-mines').value = Math.min(
          parseInt($('custom-mines').value), maxMines
        );
        $('mines-val').textContent = $('custom-mines').value;
      }
    });
  }
  setupSlider('custom-rows', 'rows-val');
  setupSlider('custom-cols', 'cols-val');
  setupSlider('custom-mines', 'mines-val');

  // ─── PLAY BUTTON ─────────────────────────────────────────────
  $('play-btn').addEventListener('click', startGame);
  $('reset-btn').addEventListener('click', restartGame);
  $('back-btn').addEventListener('click', goToMenu);
  $('overlay-replay').addEventListener('click', () => {
    hideOverlay();
    restartGame();
  });
  $('overlay-menu').addEventListener('click', () => {
    hideOverlay();
    goToMenu();
  });

  // ─── GAME INIT ───────────────────────────────────────────────
  function startGame() {
    if (selectedLevel === 'custom') {
      state.rows  = parseInt($('custom-rows').value);
      state.cols  = parseInt($('custom-cols').value);
      state.mines = parseInt($('custom-mines').value);
    } else {
      const p = PRESETS[selectedLevel];
      state.rows  = p.rows;
      state.cols  = p.cols;
      state.mines = p.mines;
    }
    state.level = selectedLevel;
    diffPanel.hidden = true;
    gameArea.hidden  = false;
    initBoard();
  }

  function restartGame() {
    hideOverlay();
    initBoard();
  }

  function goToMenu() {
    stopTimer();
    gameArea.hidden  = true;
    diffPanel.hidden = false;
  }

  // ─── BOARD CREATION ──────────────────────────────────────────
  function initBoard() {
    stopTimer();
    state.gameOver = false;
    state.won      = false;
    state.started  = false;
    state.seconds  = 0;
    state.revealed = 0;
    state.minesLeft = state.mines;
    state.totalSafe = state.rows * state.cols - state.mines;
    state.board    = [];

    resetFace.textContent = '🙂';
    timerCount.textContent = '000';
    updateMinesDisplay();

    // Build empty board
    for (let r = 0; r < state.rows; r++) {
      state.board[r] = [];
      for (let c = 0; c < state.cols; c++) {
        state.board[r][c] = {
          mine: false, revealed: false,
          flagged: false, question: false,
          count: 0, r, c
        };
      }
    }

    renderBoard();
  }

  // Place mines after first click, avoiding the clicked cell and its neighbours
  function placeMines(safeR, safeC) {
    const safe = new Set();
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = safeR + dr, nc = safeC + dc;
        if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
          safe.add(nr * state.cols + nc);
        }
      }
    }

    let placed = 0;
    const limit = state.rows * state.cols;
    while (placed < state.mines) {
      const idx = Math.floor(Math.random() * limit);
      if (!safe.has(idx) && !state.board[Math.floor(idx / state.cols)][idx % state.cols].mine) {
        state.board[Math.floor(idx / state.cols)][idx % state.cols].mine = true;
        placed++;
      }
    }

    // Compute neighbour counts
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.board[r][c].mine) continue;
        state.board[r][c].count = countMineNeighbours(r, c);
      }
    }
  }

  function countMineNeighbours(r, c) {
    let n = 0;
    eachNeighbour(r, c, nb => { if (nb.mine) n++; });
    return n;
  }

  function eachNeighbour(r, c, fn) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
          fn(state.board[nr][nc]);
        }
      }
    }
  }

  // ─── RENDER ──────────────────────────────────────────────────
  function renderBoard() {
    boardEl.style.gridTemplateColumns = `repeat(${state.cols}, var(--cell-size))`;
    boardEl.innerHTML = '';

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const el = document.createElement('div');
        el.className = 'cell';
        el.dataset.r = r;
        el.dataset.c = c;
        el.setAttribute('role', 'gridcell');
        el.setAttribute('tabindex', '0');
        boardEl.appendChild(el);
      }
    }

    attachBoardEvents();
  }

  function getCellEl(r, c) {
    return boardEl.querySelector(`[data-r="${r}"][data-c="${c}"]`);
  }

  function updateCellEl(r, c) {
    const cell = state.board[r][c];
    const el   = getCellEl(r, c);
    if (!el) return;

    el.className = 'cell';
    el.textContent = '';

    if (cell.revealed) {
      el.classList.add('revealed');
      if (cell.mine) {
        el.classList.add(cell.exploded ? 'exploded' : 'mine');
      } else if (cell.count > 0) {
        el.textContent = cell.count;
        el.classList.add(`n${cell.count}`);
      }
    } else if (cell.flagged) {
      el.classList.add('flagged');
    } else if (cell.question) {
      el.classList.add('question');
    }
  }

  // ─── EVENTS ──────────────────────────────────────────────────
  function attachBoardEvents() {
    boardEl.addEventListener('click',       onCellClick);
    boardEl.addEventListener('contextmenu', onCellRightClick);
    boardEl.addEventListener('keydown',     onCellKeydown);

    // Touch support
    boardEl.addEventListener('touchstart',  onTouchStart,  { passive: true });
    boardEl.addEventListener('touchmove',   onTouchMove,   { passive: true });
    boardEl.addEventListener('touchend',    onTouchEnd,    { passive: true });
  }

  function cellFromEvent(e) {
    const el = e.target.closest('.cell');
    if (!el) return null;
    return { el, r: +el.dataset.r, c: +el.dataset.c };
  }

  function onCellClick(e) {
    const cv = cellFromEvent(e);
    if (!cv) return;
    handleReveal(cv.r, cv.c);
  }

  function onCellRightClick(e) {
    e.preventDefault();
    const cv = cellFromEvent(e);
    if (!cv) return;
    handleFlag(cv.r, cv.c);
  }

  function onCellKeydown(e) {
    const cv = cellFromEvent(e);
    if (!cv) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleReveal(cv.r, cv.c);
    }
    if (e.key === 'f' || e.key === 'F') {
      handleFlag(cv.r, cv.c);
    }
  }

  // Long-press = flag on mobile
  function onTouchStart(e) {
    state.touchMoved = false;
    const cv = cellFromEvent(e);
    if (!cv) return;
    state.longPressTimer = setTimeout(() => {
      if (!state.touchMoved) {
        handleFlag(cv.r, cv.c);
        // Vibrate if supported
        if (navigator.vibrate) navigator.vibrate(40);
      }
    }, 500);
  }
  function onTouchMove() {
    state.touchMoved = true;
    clearTimeout(state.longPressTimer);
  }
  function onTouchEnd(e) {
    clearTimeout(state.longPressTimer);
  }

  // ─── GAME LOGIC ──────────────────────────────────────────────
  function handleReveal(r, c) {
    if (state.gameOver) return;
    const cell = state.board[r][c];
    if (cell.revealed || cell.flagged) return;

    // First click: place mines now
    if (!state.started) {
      state.started = true;
      placeMines(r, c);
      startTimer();
    }

    if (cell.mine) {
      // BOOM
      cell.revealed = true;
      cell.exploded = true;
      triggerGameOver(r, c);
      return;
    }

    // Cascade flood-fill
    floodReveal(r, c, true);
    checkWin();
  }

  function floodReveal(r, c, isOrigin, delay = 0) {
    const cell = state.board[r][c];
    if (cell.revealed || cell.flagged || cell.mine) return;

    cell.revealed = true;
    state.revealed++;

    const el = getCellEl(r, c);
    if (el) {
      setTimeout(() => {
        el.classList.add('cascade');
        updateCellEl(r, c);
      }, delay);
    }

    if (cell.count === 0) {
      // Reveal all neighbours with slight staggered delay
      eachNeighbour(r, c, nb => {
        if (!nb.revealed && !nb.flagged && !nb.mine) {
          floodReveal(nb.r, nb.c, false, delay + 18);
        }
      });
    }
  }

  function handleFlag(r, c) {
    if (state.gameOver) return;
    const cell = state.board[r][c];
    if (cell.revealed) return;

    if (!cell.flagged && !cell.question) {
      cell.flagged = true;
      state.minesLeft--;
    } else if (cell.flagged) {
      cell.flagged  = false;
      cell.question = true;
      state.minesLeft++;
    } else {
      cell.question = false;
    }

    updateCellEl(r, c);
    updateMinesDisplay();
  }

  function checkWin() {
    if (state.revealed === state.totalSafe) {
      state.gameOver = true;
      state.won = true;
      stopTimer();
      resetFace.textContent = '😎';
      // Flag all remaining mines
      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          const cell = state.board[r][c];
          if (!cell.revealed && !cell.flagged) {
            cell.flagged = true;
            updateCellEl(r, c);
          }
        }
      }
      state.minesLeft = 0;
      updateMinesDisplay();
      setTimeout(() => showOverlay(true), 600);
    }
  }

  function triggerGameOver(explodedR, explodedC) {
    state.gameOver = true;
    stopTimer();
    resetFace.textContent = '😵';

    // Reveal all mines with stagger
    let delay = 0;
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.board[r][c];
        if (cell.mine && !(r === explodedR && c === explodedC)) {
          ((cell_, d) => {
            setTimeout(() => {
              if (!cell_.flagged) {
                cell_.revealed = true;
                updateCellEl(cell_.r, cell_.c);
              }
            }, d);
          })(cell, delay);
          delay += 35;
        }
        // Wrong flags
        if (cell.flagged && !cell.mine) {
          const el = getCellEl(r, c);
          if (el) {
            setTimeout(() => {
              cell.revealed = true;
              cell.flagged  = false;
              const elNow = getCellEl(r, c);
              if (elNow) {
                elNow.className = 'cell revealed mine wrong-flag';
              }
            }, delay);
          }
        }
      }
    }
    updateCellEl(explodedR, explodedC);
    setTimeout(() => showOverlay(false), delay + 500);
  }

  // ─── TIMER ───────────────────────────────────────────────────
  function startTimer() {
    stopTimer();
    state.seconds = 0;
    state.timerInterval = setInterval(() => {
      state.seconds = Math.min(state.seconds + 1, 999);
      timerCount.textContent = String(state.seconds).padStart(3, '0');
    }, 1000);
  }

  function stopTimer() {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }

  // ─── HUD UPDATES ─────────────────────────────────────────────
  function updateMinesDisplay() {
    minesCount.textContent = String(Math.max(state.minesLeft, -99)).padStart(3, ' ');
  }

  // ─── OVERLAY ─────────────────────────────────────────────────
  function showOverlay(win) {
    overlay.hidden = false;
    overlayCard.classList.remove('win');
    if (win) {
      overlayEmoji.textContent = '🎉';
      overlayTitle.textContent  = '¡Ganaste!';
      overlaySub.innerHTML      =
        `Tiempo: <strong>${state.seconds}s</strong> · ${state.mines} minas despejadas`;
      overlayCard.classList.add('win');
    } else {
      overlayEmoji.textContent = '💥';
      overlayTitle.textContent  = '¡BOOM!';
      overlaySub.textContent    = 'Has pisado una mina. ¡Inténtalo de nuevo!';
    }
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  // ─── ESCAPE KEY ──────────────────────────────────────────────
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !overlay.hidden) hideOverlay();
  });

})();
