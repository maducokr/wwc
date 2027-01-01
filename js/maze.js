(function (global) {
  const MAZE_CELLS = 16;
  const IMG_SIZE = 512;
  const TOTAL_SOLVABLE = 30;
  const TOTAL_UNSOLVABLE = 2970;
  const COLOR_WALL = [31, 111, 235];
  const COLOR_PATH = [255, 255, 255];
  const COLOR_START = [46, 204, 113];
  const COLOR_END = [231, 76, 60];

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function generatePerfectMaze(cells) {
    const size = cells * 2 + 1;
    const grid = Array.from({ length: size }, () => Array(size).fill(1));

    function carve(r, c) {
      grid[r][c] = 0;
      const dirs = shuffle([
        [0, 2],
        [0, -2],
        [2, 0],
        [-2, 0],
      ]);
      for (let i = 0; i < dirs.length; i += 1) {
        const dr = dirs[i][0];
        const dc = dirs[i][1];
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 1 && nr < size - 1 && nc >= 1 && nc < size - 1 && grid[nr][nc] === 1) {
          grid[r + dr / 2][c + dc / 2] = 0;
          carve(nr, nc);
        }
      }
    }

    carve(1, 1);
    return {
      grid,
      start: [1, 1],
      end: [size - 2, size - 2],
    };
  }

  function keyOf(r, c) {
    return r + "," + c;
  }

  function isSolvable(grid, start, end) {
    const size = grid.length;
    const visited = new Set([keyOf(start[0], start[1])]);
    const queue = [start];
    let head = 0;
    const dirs = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ];

    while (head < queue.length) {
      const current = queue[head];
      head += 1;
      const r = current[0];
      const c = current[1];
      if (r === end[0] && c === end[1]) {
        return true;
      }
      for (let i = 0; i < dirs.length; i += 1) {
        const nr = r + dirs[i][0];
        const nc = c + dirs[i][1];
        const key = keyOf(nr, nc);
        if (
          nr >= 0 &&
          nr < size &&
          nc >= 0 &&
          nc < size &&
          grid[nr][nc] === 0 &&
          !visited.has(key)
        ) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    return false;
  }

  function isAdjacent(a, b) {
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  }

  function openNeighborCount(grid, cell) {
    const size = grid.length;
    const dirs = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ];
    let count = 0;
    for (let i = 0; i < dirs.length; i += 1) {
      const nr = cell[0] + dirs[i][0];
      const nc = cell[1] + dirs[i][1];
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr][nc] === 0) {
        count += 1;
      }
    }
    return count;
  }

  function findPath(grid, start, end) {
    const size = grid.length;
    const prev = new Map();
    const visited = new Set([keyOf(start[0], start[1])]);
    const queue = [start];
    const dirs = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ];
    let head = 0;
    let found = false;

    while (head < queue.length) {
      const current = queue[head];
      head += 1;
      if (current[0] === end[0] && current[1] === end[1]) {
        found = true;
        break;
      }
      for (let i = 0; i < dirs.length; i += 1) {
        const nr = current[0] + dirs[i][0];
        const nc = current[1] + dirs[i][1];
        const key = keyOf(nr, nc);
        if (
          nr >= 0 &&
          nr < size &&
          nc >= 0 &&
          nc < size &&
          grid[nr][nc] === 0 &&
          !visited.has(key)
        ) {
          visited.add(key);
          prev.set(key, current);
          queue.push([nr, nc]);
        }
      }
    }

    if (!found) return [];

    const path = [];
    let cursor = end;
    while (cursor) {
      path.push(cursor);
      if (cursor[0] === start[0] && cursor[1] === start[1]) break;
      cursor = prev.get(keyOf(cursor[0], cursor[1]));
    }
    path.reverse();
    return path;
  }

  function makeUnsolvable(grid, start, end) {
    const path = findPath(grid, start, end);
    const candidates = [];
    for (let i = 1; i < path.length - 1; i += 1) {
      const cell = path[i];
      if (!isAdjacent(cell, start) && !isAdjacent(cell, end)) {
        candidates.push(cell);
      }
    }
    if (!candidates.length) {
      for (let i = 1; i < path.length - 1; i += 1) {
        if (!isAdjacent(path[i], end)) {
          candidates.push(path[i]);
        }
      }
    }
    if (!candidates.length) {
      throw new Error("미로 생성 로직 오류 발생!");
    }
    const cut = candidates[Math.floor(Math.random() * candidates.length)];
    grid[cut[0]][cut[1]] = 1;
    return grid;
  }

  function cloneGrid(grid) {
    return grid.map((row) => row.slice());
  }

  function paintCell(data, gridSize, r, c, color) {
    const index = (r * gridSize + c) * 4;
    data[index] = color[0];
    data[index + 1] = color[1];
    data[index + 2] = color[2];
    data[index + 3] = 255;
  }

  function renderMazeCanvas(maze, pixelSize) {
    const grid = maze.grid;
    const gridSize = grid.length;
    const source = document.createElement("canvas");
    source.width = gridSize;
    source.height = gridSize;
    const sourceCtx = source.getContext("2d");
    const image = sourceCtx.createImageData(gridSize, gridSize);

    for (let r = 0; r < gridSize; r += 1) {
      for (let c = 0; c < gridSize; c += 1) {
        paintCell(image.data, gridSize, r, c, grid[r][c] === 0 ? COLOR_PATH : COLOR_WALL);
      }
    }
    paintCell(image.data, gridSize, maze.start[0], maze.start[1], COLOR_START);
    paintCell(image.data, gridSize, maze.end[0], maze.end[1], COLOR_END);
    sourceCtx.putImageData(image, 0, 0);

    const canvas = document.createElement("canvas");
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0, pixelSize, pixelSize);
    return canvas;
  }

  function mazeToDataUrl(maze, pixelSize) {
    return renderMazeCanvas(maze, pixelSize || IMG_SIZE).toDataURL("image/png");
  }

  function shuffleCopy(list) {
    return shuffle(list.slice());
  }

  function buildSearchSteps(maze) {
    const grid = maze.grid;
    const size = grid.length;
    const start = maze.start.slice();
    const end = maze.end;
    const visited = new Set([keyOf(start[0], start[1])]);
    const stack = [start];
    const steps = [
      {
        kind: "start",
        r: start[0],
        c: start[1],
        path: [start.slice()],
        visited: 1,
        deadEnds: 0,
      },
    ];
    let deadEnds = 0;
    const dirs = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ];

    function openNeighbors(r, c) {
      const next = [];
      const order = shuffleCopy(dirs);
      for (let i = 0; i < order.length; i += 1) {
        const nr = r + order[i][0];
        const nc = c + order[i][1];
        if (
          nr >= 0 &&
          nr < size &&
          nc >= 0 &&
          nc < size &&
          grid[nr][nc] === 0 &&
          !visited.has(keyOf(nr, nc))
        ) {
          next.push([nr, nc]);
        }
      }
      return next;
    }

    while (stack.length) {
      const current = stack[stack.length - 1];
      const r = current[0];
      const c = current[1];
      if (r === end[0] && c === end[1]) {
        steps.push({
          kind: "found",
          r: r,
          c: c,
          path: stack.map((cell) => cell.slice()),
          visited: visited.size,
          deadEnds: deadEnds,
        });
        return steps;
      }
      const choices = openNeighbors(r, c);
      if (choices.length) {
        const next = choices[0];
        visited.add(keyOf(next[0], next[1]));
        stack.push(next);
        steps.push({
          kind: "move",
          r: next[0],
          c: next[1],
          path: stack.map((cell) => cell.slice()),
          visited: visited.size,
          deadEnds: deadEnds,
        });
      } else {
        const dead = stack.pop();
        deadEnds += 1;
        if (!stack.length) break;
        const back = stack[stack.length - 1];
        steps.push({
          kind: "back",
          r: back[0],
          c: back[1],
          deadR: dead[0],
          deadC: dead[1],
          path: stack.map((cell) => cell.slice()),
          visited: visited.size,
          deadEnds: deadEnds,
        });
      }
    }

    const last = stack.length ? stack[stack.length - 1] : start;
    steps.push({
      kind: "fail",
      r: last[0],
      c: last[1],
      path: stack.map((cell) => cell.slice()),
      visited: visited.size,
      deadEnds: deadEnds,
    });
    return steps;
  }

  function generateMazeSet() {
    const labels = [];
    for (let i = 0; i < TOTAL_SOLVABLE; i += 1) labels.push(true);
    for (let i = 0; i < TOTAL_UNSOLVABLE; i += 1) labels.push(false);
    shuffle(labels);

    return labels.map((shouldBeSolvable, index) => {
      const generated = generatePerfectMaze(MAZE_CELLS);
      const grid = cloneGrid(generated.grid);
      if (!shouldBeSolvable) {
        makeUnsolvable(grid, generated.start, generated.end);
      }
      const actual = isSolvable(grid, generated.start, generated.end);
      if (actual !== shouldBeSolvable) {
        throw new Error("미로 생성 로직 오류 발생!");
      }
      if (!actual && openNeighborCount(grid, generated.end) < 1) {
        throw new Error("미로 생성 로직 오류 발생!");
      }
      return {
        id: index + 1,
        grid,
        start: generated.start,
        end: generated.end,
        solvable: actual,
        imageUrl: "",
      };
    });
  }

  global.MazeEngine = {
    MAZE_CELLS,
    IMG_SIZE,
    TOTAL_SOLVABLE,
    TOTAL_UNSOLVABLE,
    generateMazeSet,
    mazeToDataUrl,
    isSolvable,
    buildSearchSteps,
  };
})(window);
