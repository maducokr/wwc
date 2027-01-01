(function (global) {
  const THEMES = [
    "/forest/bamboo.jpg",
    "/forest/pine.jpg",
    "/forest/autumn.jpg",
    "/forest/cedar.jpg",
  ];
  const images = {};
  const robotImages = {};
  let lastCanvas = null;
  let lastOptions = null;

  function redraw() {
    if (lastCanvas && lastOptions) render(lastCanvas, lastOptions);
  }

  function loadImage(src) {
    if (!src) return null;
    if (images[src]) return images[src];
    const img = new Image();
    img.onload = redraw;
    img.src = src;
    images[src] = img;
    return img;
  }

  function loadRobot(src) {
    if (!src) return null;
    if (robotImages[src]) return robotImages[src];
    const img = new Image();
    img.onload = redraw;
    img.src = src;
    robotImages[src] = img;
    return img;
  }

  function preload() {
    THEMES.forEach(loadImage);
  }

  function themeIndex(maze, progress) {
    const base = maze && maze.id ? maze.id : 1;
    const shift = Math.floor(Math.max(0, progress) * 3);
    return (base + shift) % THEMES.length;
  }

  function drawCover(ctx, img, size, panX, panY, zoom, alpha) {
    if (!img || !img.complete || !img.naturalWidth) return false;
    const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight) * zoom;
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (size - w) / 2 + panX, (size - h) / 2 + panY, w, h);
    ctx.restore();
    return true;
  }

  function openCell(maze, row, col) {
    return (
      maze &&
      maze.grid &&
      row >= 0 &&
      col >= 0 &&
      row < maze.grid.length &&
      col < maze.grid.length &&
      maze.grid[row][col] === 0
    );
  }

  function pathTint(maze, row, col, view) {
    const key = row + "," + col;
    if (view && view.successPath) {
      for (let i = 0; i < view.successPath.length; i += 1) {
        if (view.successPath[i][0] === row && view.successPath[i][1] === col) {
          return "rgba(46, 204, 113, 0.28)";
        }
      }
    }
    if (view && view.path) {
      for (let i = 0; i < view.path.length; i += 1) {
        if (view.path[i][0] === row && view.path[i][1] === col) {
          return "rgba(241, 196, 15, 0.22)";
        }
      }
    }
    if (view && view.dead && view.dead[key]) return "rgba(231, 76, 60, 0.2)";
    if (view && view.visited && view.visited[key]) return "rgba(52, 152, 219, 0.14)";
    if (maze.end[0] === row && maze.end[1] === col) return "rgba(231, 76, 60, 0.16)";
    return "rgba(255, 244, 214, 0.04)";
  }

  function pathPoint(size, depth, side, widthSign) {
    const t = Math.max(0, Math.min(1, 1 / Math.max(0.55, depth)));
    const y = size * (0.46 + (1 - t) * 0.52);
    const half = size * (0.045 + (1 - t) * 0.16);
    const x = size * 0.5 + side * half * 1.15 + widthSign * half;
    return { x: x, y: y };
  }

  function drawPathBand(ctx, size, depth, side, width, color) {
    const near = pathPoint(size, depth, side, 0);
    const far = pathPoint(size, depth + 1, side * 0.72, 0);
    const nearHalf = size * (0.03 + (1 - Math.min(1, 1 / Math.max(0.55, depth))) * 0.11) * width;
    const farHalf = size * (0.03 + (1 - Math.min(1, 1 / Math.max(0.55, depth + 1))) * 0.11) * width * 0.86;
    ctx.beginPath();
    ctx.moveTo(near.x - nearHalf, near.y);
    ctx.lineTo(near.x + nearHalf, near.y);
    ctx.lineTo(far.x + farHalf, far.y);
    ctx.lineTo(far.x - farHalf, far.y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawObstacle(ctx, size, depth) {
    const near = pathPoint(size, depth, 0, 0);
    const w = size * 0.28;
    const h = size * 0.045;
    ctx.fillStyle = "rgba(86, 52, 28, 0.94)";
    ctx.fillRect(near.x - w / 2, near.y - h / 2, w, h);
    ctx.fillStyle = "rgba(54, 34, 18, 0.95)";
    ctx.fillRect(near.x - w / 2, near.y - h / 2, w, h * 0.32);
  }

  function drawRobot(ctx, img, size) {
    const w = size * 0.2;
    const h = size * 0.2;
    const x = size * 0.5 - w / 2;
    const y = size * 0.68;
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(size * 0.5, y + h * 0.9, w * 0.28, h * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img && img.complete && img.naturalWidth >= 8) {
      ctx.drawImage(img, x, y, w, h);
      return;
    }
    ctx.fillStyle = "rgba(17, 17, 17, 0.88)";
    ctx.beginPath();
    ctx.arc(size * 0.5, y + h * 0.45, size * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  function render(canvas, options) {
    if (!canvas) return;
    lastCanvas = canvas;
    lastOptions = options || {};
    const size = canvas.clientWidth || (canvas.parentElement && canvas.parentElement.clientWidth) || 320;
    const dpr = global.devicePixelRatio || 1;
    const pixel = Math.max(1, Math.round(size * dpr));
    if (canvas.width !== pixel || canvas.height !== pixel) {
      canvas.width = pixel;
      canvas.height = pixel;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const maze = options && options.maze;
    const view = options && options.view;
    const robot = (options && options.robotPos) || (maze && maze.start) || [1, 1];
    const facing = (options && options.facing) || [1, 0];
    const visitedCount = view && view.visited ? Object.keys(view.visited).length : 1;
    const progress = Math.min(1, visitedCount / 36);
    const theme = themeIndex(maze, progress);
    const nextTheme = (theme + 1) % THEMES.length;
    const blend = (progress * 3) % 1;
    const walk = (robot[0] * 3 + robot[1] * 5 + visitedCount) % 18;
    const panX = Math.sin((robot[0] + robot[1] + visitedCount) * 0.45) * 18;
    const panY = walk - 8;
    const zoom = 1.06 + ((visitedCount % 12) / 12) * 0.08;

    const painted = drawCover(ctx, loadImage(THEMES[theme]), size, panX, panY, zoom, 1);
    if (blend > 0.12) drawCover(ctx, loadImage(THEMES[nextTheme]), size, panX * 0.5, panY * 0.5, zoom, blend * 0.42);
    if (!painted) {
      ctx.fillStyle = "#1f3b2c";
      ctx.fillRect(0, 0, size, size);
    }

    if (maze && maze.grid) {
      const row = robot[0];
      const col = robot[1];
      const right = [facing[1], -facing[0]];
      for (let step = 5; step >= 0; step -= 1) {
        const r = row + facing[0] * step;
        const c = col + facing[1] * step;
        const depth = step + 0.9;
        if (openCell(maze, Math.round(r), Math.round(c))) {
          drawPathBand(ctx, size, depth, 0, 0.92, pathTint(maze, Math.round(r), Math.round(c), view));
        } else if (step === 1) {
          drawObstacle(ctx, size, depth);
        }
        const leftR = Math.round(r + right[0] * -1);
        const leftC = Math.round(c + right[1] * -1);
        const rightR = Math.round(r + right[0]);
        const rightC = Math.round(c + right[1]);
        if (openCell(maze, leftR, leftC)) {
          drawPathBand(ctx, size, depth + 0.2, -0.62, 0.38, pathTint(maze, leftR, leftC, view));
        }
        if (openCell(maze, rightR, rightC)) {
          drawPathBand(ctx, size, depth + 0.2, 0.62, 0.38, pathTint(maze, rightR, rightC, view));
        }
      }
    }

    drawRobot(ctx, loadRobot(options && options.robotSrc), size);
  }

  preload();

  global.ForestView = {
    preload: preload,
    render: render,
  };
})(window);
