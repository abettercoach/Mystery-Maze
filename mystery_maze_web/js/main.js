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

const mazeContainer = document.getElementById("maze-container");
const elapsedTimeEl = document.getElementById("elapsed-time");
const countdownTimeEl = document.getElementById("countdown-time");
const moveCountEl = document.getElementById("move-count");
const revealedPercentEl = document.getElementById("revealed-percent");

const scoreboardList = document.getElementById("scoreboard-list");
const clearScoreboardButton = document.getElementById("clear-scoreboard");

const nextPlayerButton = document.getElementById("next-player-button");
const newGameButton = document.getElementById("new-game-button");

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

  if (overtime) {
    mazeContainer.classList.add("overtime");
  } else {
    mazeContainer.classList.remove("overtime");
  }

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

      if (lastStep && lastStep.x === x && lastStep.y === y) {
        classes.push(lastStep.success ? "tile-last-success" : "tile-last-fail");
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
  const initialName = "";
  gameState = new GameState({
    width: 7,
    height: 7,
    countdownSeconds: DEFAULT_COUNTDOWN,
    playerName: initialName,
  });

  buildMazeGrid();
  renderScoreboard();
  renderMazeState();

  startButton.addEventListener("click", () => {
    gameState.playerName = playerNameInput.value.trim();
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
    const nextName = prompt("Next player name (optional):", "") || "";
    gameState.resetForNextPlayer(nextName.trim());
    buildMazeGrid();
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

