// Maze generation logic (recursive backtracking) ported from the Python version.

export const Direction = Object.freeze({
  NORTH: "NORTH",
  SOUTH: "SOUTH",
  WEST: "WEST",
  EAST: "EAST",
});

export class MazeTile {
  constructor(x, y) {
    this.coords = { x, y };
    this.revealed = false; // false when shrouded, true when stepped on
    this.path = false; // false when wall, true when path
    this.visited = false; // used during generation
  }
}

export class MysteryMaze {
  constructor(width, height) {
    // Ensure odd and at least 3, mirroring Python logic
    if (width < 3) width = 3;
    else if (width % 2 !== 1) width += 1;

    if (height < 3) height = 3;
    else if (height % 2 !== 1) height += 1;

    this.width = width;
    this.height = height;

    this.grid = [];
    for (let y = 0; y < height; y++) {
      const row = [];
      for (let x = 0; x < width; x++) {
        row.push(new MazeTile(x, y));
      }
      this.grid.push(row);
    }

    this._visit(1, 1);

    const exitCoords = { x: 1, y: 0 }; // top left
    const entryCoords = { x: this.width - 2, y: this.height - 1 }; // bottom right

    this.exit = this.getTile(exitCoords.x, exitCoords.y);
    this.entry = this.getTile(entryCoords.x, entryCoords.y);

    this.exit.path = true;
    this.exit.revealed = true;

    this.entry.path = true;
    this.entry.revealed = true;
  }

  getTile(x, y) {
    if (y < 0 || y >= this.height || x < 0 || x >= this.width) return null;
    return this.grid[y][x];
  }

  _visit(x, y) {
    const current = this.getTile(x, y);
    current.path = true;
    current.visited = true;

    while (true) {
      const unvisited = [];

      if (y > 1 && !this.getTile(x, y - 2).visited) {
        unvisited.push(Direction.NORTH);
      }
      if (y < this.height - 2 && !this.getTile(x, y + 2).visited) {
        unvisited.push(Direction.SOUTH);
      }
      if (x > 1 && !this.getTile(x - 2, y).visited) {
        unvisited.push(Direction.WEST);
      }
      if (x < this.width - 2 && !this.getTile(x + 2, y).visited) {
        unvisited.push(Direction.EAST);
      }

      if (unvisited.length === 0) {
        return; // dead end, backtrack
      }

      const dir = unvisited[Math.floor(Math.random() * unvisited.length)];
      let nextX = x;
      let nextY = y;
      let hallX = x;
      let hallY = y;

      if (dir === Direction.NORTH) {
        nextY = y - 2;
        hallY = y - 1;
      } else if (dir === Direction.SOUTH) {
        nextY = y + 2;
        hallY = y + 1;
      } else if (dir === Direction.WEST) {
        nextX = x - 2;
        hallX = x - 1;
      } else if (dir === Direction.EAST) {
        nextX = x + 2;
        hallX = x + 1;
      }

      const hall = this.getTile(hallX, hallY);
      hall.path = true;

      this._visit(nextX, nextY);
    }
  }
}

