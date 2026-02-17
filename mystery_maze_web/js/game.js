import { MysteryMaze, Direction } from "./maze.js";

// Core game state and logic: movement, timing, win detection, stats.

export class GameState {
  constructor({
    width = 7,
    height = 7,
    countdownSeconds = 60,
    playerName = "",
  } = {}) {
    this.config = { width, height, countdownSeconds };
    this.playerName = playerName;
    this._initMaze();
  }

  _initMaze() {
    this.maze = new MysteryMaze(this.config.width, this.config.height);
    this.playerPos = {
      x: this.maze.entry.coords.x,
      y: this.maze.entry.coords.y,
    };

    // Stats
    this.moveCount = 0;
    this.revealedCount = this._countRevealedTiles();
    this.totalTiles = this.maze.width * this.maze.height;

    // Timing
    this.startTimestamp = null; // seconds since epoch, set on first move
    this.ended = false;
    this.didWin = false;

    // Last step info
    this.lastStep = null; // { x, y, success }
  }

  resetForNextPlayer(playerName = "") {
    this.playerName = playerName;
    this._initMaze();
  }

  _nowSeconds() {
    return performance.now() / 1000;
  }

  _ensureTimerStarted() {
    if (this.startTimestamp == null) {
      this.startTimestamp = this._nowSeconds();
    }
  }

  _countRevealedTiles() {
    let count = 0;
    for (let y = 0; y < this.maze.height; y++) {
      for (let x = 0; x < this.maze.width; x++) {
        if (this.maze.grid[y][x].revealed) count++;
      }
    }
    return count;
  }

  getTimeInfo() {
    if (this.startTimestamp == null) {
      return {
        elapsed: 0,
        remaining: this.config.countdownSeconds,
        overtime: false,
      };
    }
    const now = this._nowSeconds();
    const elapsed = Math.max(0, now - this.startTimestamp);
    const remaining = Math.max(0, this.config.countdownSeconds - elapsed);
    const overtime = elapsed > this.config.countdownSeconds;
    return { elapsed, remaining, overtime };
  }

  getRevealPercent() {
    if (!this.totalTiles) return 0;
    return (this.revealedCount / this.totalTiles) * 100;
  }

  /**
   * Attempt to step in a direction.
   * Returns summary for UI: { success, win, dest, playerPos }
   */
  step(direction) {
    if (this.ended) {
      return { success: false, win: this.didWin, dest: this.playerPos };
    }

    this._ensureTimerStarted();

    const { x, y } = this.playerPos;
    let destX = x;
    let destY = y;

    if (direction === Direction.NORTH) destY -= 1;
    else if (direction === Direction.SOUTH) destY += 1;
    else if (direction === Direction.WEST) destX -= 1;
    else if (direction === Direction.EAST) destX += 1;

    const destTile = this.maze.getTile(destX, destY);
    let success = false;

    if (!destTile) {
      success = false;
    } else {
      if (!destTile.revealed) {
        destTile.revealed = true;
        this.revealedCount += 1;
      }

      if (destTile.path) {
        success = true;
        this.playerPos = { x: destX, y: destY };
        this.moveCount += 1;
      } else {
        success = false;
      }
    }

    this.lastStep = { x: destX, y: destY, success };

    if (
      this.playerPos.x === this.maze.exit.coords.x &&
      this.playerPos.y === this.maze.exit.coords.y
    ) {
      this.ended = true;
      this.didWin = true;
    }

    return {
      success,
      win: this.didWin,
      dest: { x: destX, y: destY },
      playerPos: { ...this.playerPos },
    };
  }
}

