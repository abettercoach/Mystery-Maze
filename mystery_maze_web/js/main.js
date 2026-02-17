import { Direction } from "./maze.js";
import { GameState } from "./game.js";
import { AudioManager } from "./audio.js";

let gameState = null;
let tilesByCoord = new Map(); // key: "x,y" -> tile element
let animationFrameId = null;

const DEFAULT_COUNTDOWN = 60;

// DOM elements
const introScreen = document.getElementById("intro-screen");
const startButton = document.getElementById("start-button");
const playerNameInput = document.getElementById("player-name-input");
const mazeSizeSelect = document.getElementById("maze-size-select");

const mazeContainer = document.getElementById("maze-container");
const elapsedTimeEl = document.getElementById("elapsed-time");
const countdownTimeEl = document.getElementById("countdown-time");
const moveCountEl = document.getElementById("move-count");
const revealedPercentEl = document.getElementById("revealed-percent");

const scoreboardList = document.getElementById("scoreboard-list");
const clearScoreboardButton = document.getElementById("clear-scoreboard");

const nextPlayerButton = document.getElementById("next-player-button");
const newGameButton = document.getElementById("new-game-button");
const currentPlayerNameEl = document.getElementById("current-player-name");

const SCOREBOARD_KEY = "mysteryMazeHistory";

function formatSeconds(secs) {
  return `${secs.toFixed(2)} s`;
}

function readScoreboard() {
  try {
    const raw = localStorage.getItem(SCOREBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function writeScoreboard(entries) {
  try {
    localStorage.setItem(SCOREBOARD_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

function getSelectedMazeSize() {
  if (!mazeSizeSelect) {
    return { width: 7, height: 7 };
  }
  const value = parseInt(mazeSizeSelect.value, 10);
  const size = Number.isFinite(value) ? value : 7;
  return { width: size, height: size };
}

function appendScoreboardEntry(entry) {
  const entries = readScoreboard();
  entries.unshift(entry);
  // Keep last N entries (e.g. 10)
  const trimmed = entries.slice(0, 10);
  writeScoreboard(trimmed);
  renderScoreboard();
}

function renderScoreboard() {
  const entries = readScoreboard();
  scoreboardList.innerHTML = "";
  entries.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "mm-score-row " + (entry.win ? "win" : "lose");

    const main = document.createElement("div");
    main.className = "mm-score-main";
    const nameSpan = document.createElement("span");
    nameSpan.textContent = entry.playerName || "Anonymous";
    const timeSpan = document.createElement("span");
    timeSpan.textContent = formatSeconds(entry.time);
    main.appendChild(nameSpan);
    main.appendChild(timeSpan);

    const meta = document.createElement("div");
    meta.className = "mm-score-meta";

    const winTag = document.createElement("span");
    winTag.className = "mm-score-tag";
    winTag.textContent = entry.win ? "WIN" : "LOSE";
    meta.appendChild(winTag);

    const movesTag = document.createElement("span");
    movesTag.className = "mm-score-tag";
    movesTag.textContent = `Moves: ${entry.moves}`;
    meta.appendChild(movesTag);

    const revealTag = document.createElement("span");
    revealTag.className = "mm-score-tag";
    revealTag.textContent = `Revealed: ${entry.revealedPercent.toFixed(1)}%`;
    meta.appendChild(revealTag);

    li.appendChild(main);
    li.appendChild(meta);
    scoreboardList.appendChild(li);
  });
}

function buildMazeGrid() {
  tilesByCoord.clear();
  mazeContainer.innerHTML = "";

  const width = gameState.maze.width;
  const height = gameState.maze.height;

  mazeContainer.style.gridTemplateColumns = `repeat(${width}, 1fr)`;

  // Scale tile size so the maze uses most of the available space
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const maxMazeWidth = viewportWidth * 0.8;
  const maxMazeHeight = viewportHeight * 0.7;
  const tileSize = Math.floor(
    Math.min(maxMazeWidth / width, maxMazeHeight / height)
  );
  mazeContainer.style.setProperty(
    "--tile-size",
    `${Math.max(tileSize, 24)}px`
  );

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tile = gameState.maze.grid[y][x];
      const wrapper = document.createElement("div");
      wrapper.className = "mm-tile tile-shrouded";
      const inner = document.createElement("div");
      inner.className = "mm-tile-inner";
      wrapper.appendChild(inner);
      mazeContainer.appendChild(wrapper);
      tilesByCoord.set(`${x},${y}`, wrapper);
    }
  }
}

function renderMazeState() {
  const { maze, playerPos, lastStep } = gameState;
  const { elapsed, remaining, overtime } = gameState.getTimeInfo();

  elapsedTimeEl.textContent = formatSeconds(elapsed);
  countdownTimeEl.textContent =
    gameState.config.countdownSeconds > 0
      ? formatSeconds(Math.max(0, remaining))
      : "—";

  moveCountEl.textContent = String(gameState.moveCount);
  revealedPercentEl.textContent = `${gameState.getRevealPercent().toFixed(1)}%`;

  if (currentPlayerNameEl) {
    currentPlayerNameEl.textContent =
      gameState.playerName && gameState.playerName.length
        ? gameState.playerName
        : "Anonymous";
  }

  if (overtime) {
    mazeContainer.classList.add("overtime");
  } else {
    mazeContainer.classList.remove("overtime");
  }

  const nowSeconds = performance.now() / 1000;
  const lastStepIsRecent =
    lastStep && nowSeconds - lastStep.timestamp < 0.25;

  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const tile = maze.grid[y][x];
      const el = tilesByCoord.get(`${x},${y}`);
      if (!el) continue;

      const classes = ["mm-tile"];

      const isEdge =
        x === 0 || x === maze.width - 1 || y === 0 || y === maze.height - 1;
      const isEntry =
        x === maze.entry.coords.x && y === maze.entry.coords.y;
      const isExit = x === maze.exit.coords.x && y === maze.exit.coords.y;

      if (isEdge && !isEntry && !isExit) {
        classes.push("tile-wall");
      } else if (!tile.revealed) {
        classes.push("tile-shrouded");
      } else if (!tile.path) {
        classes.push("tile-wall");
      } else {
        classes.push("tile-path");
      }

      if (isEntry) classes.push("tile-entry");
      if (isExit) classes.push("tile-exit");
      if (x === playerPos.x && y === playerPos.y) {
        classes.push("tile-player");
      }

      if (lastStepIsRecent && lastStep.x === x && lastStep.y === y) {
        classes.push(lastStep.success ? "tile-last-success" : "tile-last-fail");
        if (lastStep.direction === Direction.NORTH)
          classes.push("step-north");
        else if (lastStep.direction === Direction.SOUTH)
          classes.push("step-south");
        else if (lastStep.direction === Direction.WEST)
          classes.push("step-west");
        else if (lastStep.direction === Direction.EAST)
          classes.push("step-east");
      }

      el.className = classes.join(" ");
    }
  }
}

function loop() {
  renderMazeState();
  animationFrameId = requestAnimationFrame(loop);
}

function stopLoop() {
  if (animationFrameId != null) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

function finishRun(win) {
  const { elapsed } = gameState.getTimeInfo();
  const entry = {
    playerName: gameState.playerName || "",
    time: elapsed,
    win,
    moves: gameState.moveCount,
    revealedPercent: gameState.getRevealPercent(),
  };
  appendScoreboardEntry(entry);
}

function startNewGameForCurrentPlayer() {
  gameState.resetForNextPlayer(gameState.playerName);
  buildMazeGrid();
}

function handleArrowKey(event) {
  const active = document.activeElement;
  if (active && active.tagName === "INPUT") return;

  // Ignore movement while intro overlay is visible
  if (introScreen && introScreen.style.display !== "none") {
    return;
  }

  let direction = null;
  if (event.key === "ArrowUp") direction = Direction.NORTH;
  else if (event.key === "ArrowDown") direction = Direction.SOUTH;
  else if (event.key === "ArrowLeft") direction = Direction.WEST;
  else if (event.key === "ArrowRight") direction = Direction.EAST;

  if (!direction) return;

  event.preventDefault();

  const result = gameState.step(direction);
  AudioManager.playStep(result.success);

  if (result.win) {
    AudioManager.playCelebrate();
    finishRun(true);
  }
}

function init() {
  // Initialize with default game so the background maze renders
  const { width, height } = getSelectedMazeSize();
  const initialName = "";
  gameState = new GameState({
    width,
    height,
    countdownSeconds: DEFAULT_COUNTDOWN,
    playerName: initialName,
  });

  buildMazeGrid();
  renderScoreboard();
  renderMazeState();

  startButton.addEventListener("click", () => {
    const { width: selW, height: selH } = getSelectedMazeSize();
    const name = playerNameInput.value.trim();
    gameState = new GameState({
      width: selW,
      height: selH,
      countdownSeconds: DEFAULT_COUNTDOWN,
      playerName: name,
    });
    buildMazeGrid();
    introScreen.style.display = "none";
  });

  clearScoreboardButton.addEventListener("click", () => {
    writeScoreboard([]);
    renderScoreboard();
  });

  nextPlayerButton.addEventListener("click", () => {
    if (!gameState.didWin && gameState.moveCount > 0) {
      finishRun(false);
    }
    // Bring back intro overlay for the next player
    if (playerNameInput) {
      playerNameInput.value = "";
    }
    if (mazeSizeSelect && gameState && gameState.maze) {
      const currentSize = String(gameState.maze.width);
      if (
        Array.from(mazeSizeSelect.options).some(
          (opt) => opt.value === currentSize
        )
      ) {
        mazeSizeSelect.value = currentSize;
      }
    }
    if (introScreen) {
      introScreen.style.display = "flex";
    }
  });

  newGameButton.addEventListener("click", () => {
    if (!gameState.didWin && gameState.moveCount > 0) {
      finishRun(false);
    }
    startNewGameForCurrentPlayer();
  });

  window.addEventListener("keydown", handleArrowKey);

  loop();
}

window.addEventListener("DOMContentLoaded", init);

