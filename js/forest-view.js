(function (global) {
  const robotImages = {};
  let lastCanvas = null;
  let lastOptions = null;

  function redraw() {
    if (lastCanvas && lastOptions) render(lastCanvas, lastOptions);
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

  function pathTint(maze, row, col, view, indoor) {
    const key = row + "," + col;
    if (view && view.successPath) {
      for (let i = 0; i < view.successPath.length; i += 1) {
        if (view.successPath[i][0] === row && view.successPath[i][1] === col) {
          return "rgba(46, 204, 113, 0.42)";
        }
      }
    }
    if (view && view.path) {
      for (let i = 0; i < view.path.length; i += 1) {
        if (view.path[i][0] === row && view.path[i][1] === col) {
          return "rgba(241, 196, 15, 0.38)";
        }
      }
    }
    if (view && view.dead && view.dead[key]) return "rgba(231, 76, 60, 0.34)";
    if (view && view.visited && view.visited[key]) return "rgba(52, 152, 219, 0.22)";
    if (maze.end[0] === row && maze.end[1] === col) return "rgba(231, 76, 60, 0.28)";
    return indoor ? "rgba(214, 206, 190, 0.92)" : "rgba(92, 96, 102, 0.92)";
  }

  function depthT(depth) {
    return Math.max(0.08, Math.min(1, 1 / Math.max(0.55, depth)));
  }

  function pathY(size, depth) {
    return size * (0.4 + (1 - depthT(depth)) * 0.58);
  }

  function pathHalf(size, depth, indoor) {
    return size * (indoor ? 0.07 : 0.08) + size * (1 - depthT(depth)) * (indoor ? 0.2 : 0.24);
  }

  function drawQuad(ctx, points, color) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawIndoorWorld(ctx, size) {
    ctx.fillStyle = "#2b3138";
    ctx.fillRect(0, 0, size, size);
    drawQuad(
      ctx,
      [
        { x: 0, y: 0 },
        { x: size, y: 0 },
        { x: size * 0.62, y: size * 0.4 },
        { x: size * 0.38, y: size * 0.4 },
      ],
      "#3d4650"
    );
    drawQuad(
      ctx,
      [
        { x: 0, y: 0 },
        { x: size * 0.38, y: size * 0.4 },
        { x: size * 0.18, y: size * 0.98 },
        { x: 0, y: size },
      ],
      "#6d6256"
    );
    drawQuad(
      ctx,
      [
        { x: size, y: 0 },
        { x: size, y: size },
        { x: size * 0.82, y: size * 0.98 },
        { x: size * 0.62, y: size * 0.4 },
      ],
      "#5c5349"
    );
    drawQuad(
      ctx,
      [
        { x: size * 0.38, y: size * 0.4 },
        { x: size * 0.62, y: size * 0.4 },
        { x: size * 0.82, y: size * 0.98 },
        { x: size * 0.18, y: size * 0.98 },
      ],
      "#cfc6b6"
    );
  }

  function drawOutdoorWorld(ctx, size) {
    const sky = ctx.createLinearGradient(0, 0, 0, size * 0.46);
    sky.addColorStop(0, "#8eb6d8");
    sky.addColorStop(1, "#d7e4ef");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#8d939a";
    ctx.fillRect(0, size * 0.4, size, size * 0.6);
    drawQuad(
      ctx,
      [
        { x: size * 0.38, y: size * 0.4 },
        { x: size * 0.62, y: size * 0.4 },
        { x: size * 0.86, y: size * 0.98 },
        { x: size * 0.14, y: size * 0.98 },
      ],
      "#5c6168"
    );
  }

  function drawBuilding(ctx, size, depth, side, tone) {
    const t = depthT(depth);
    const y = pathY(size, depth);
    const w = size * (0.06 + (1 - t) * 0.12);
    const h = size * (0.1 + (1 - t) * 0.22);
    const x = size * 0.5 + side * (pathHalf(size, depth, false) + w * 0.78);
    ctx.fillStyle = tone;
    ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.fillStyle = "rgba(255, 236, 179, 0.7)";
    const cols = 2;
    const rows = 3;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillRect(x - w * 0.28 + c * w * 0.28, y - h + h * 0.18 + r * h * 0.22, w * 0.14, h * 0.12);
      }
    }
  }

  function drawDoor(ctx, size, depth, indoor) {
    const t = depthT(depth);
    const y = pathY(size, depth);
    const w = pathHalf(size, depth, indoor) * 1.15;
    const h = size * (0.1 + (1 - t) * 0.28);
    ctx.fillStyle = indoor ? "#3b2a1d" : "#2f3b4a";
    ctx.fillRect(size * 0.5 - w / 2, y - h, w, h);
    ctx.fillStyle = indoor ? "#d9c7a3" : "#9ec3e6";
    ctx.fillRect(size * 0.5 - w * 0.38, y - h * 0.86, w * 0.76, h * 0.72);
    ctx.fillStyle = "#c9a227";
    ctx.beginPath();
    ctx.arc(size * 0.5 + w * 0.22, y - h * 0.42, Math.max(2, w * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFloorBand(ctx, size, depth, side, indoor, color) {
    const nearY = pathY(size, depth);
    const farY = pathY(size, depth + 1);
    const nearHalf = pathHalf(size, depth, indoor) * (side ? 0.42 : 1);
    const farHalf = pathHalf(size, depth + 1, indoor) * (side ? 0.42 : 1);
    const nearX = size * 0.5 + side * pathHalf(size, depth, indoor) * 1.15;
    const farX = size * 0.5 + side * pathHalf(size, depth + 1, indoor) * 1.15;
    drawQuad(
      ctx,
      [
        { x: nearX - nearHalf, y: nearY },
        { x: nearX + nearHalf, y: nearY },
        { x: farX + farHalf, y: farY },
        { x: farX - farHalf, y: farY },
      ],
      color
    );
  }

  function drawObstacle(ctx, size, depth, indoor) {
    const y = pathY(size, depth);
    const w = pathHalf(size, depth, indoor) * 1.5;
    const h = Math.max(10, size * 0.05 * (1.2 - depthT(depth) * 0.3));
    ctx.fillStyle = "#8a4b2f";
    ctx.fillRect(size * 0.5 - w / 2, y - h, w, h);
    ctx.fillStyle = "#5c301c";
    ctx.fillRect(size * 0.5 - w / 2, y - h, w, h * 0.28);
  }

  function drawRobot(ctx, img, size) {
    const w = size * 0.2;
    const h = size * 0.2;
    const x = size * 0.5 - w / 2;
    const y = size * 0.72;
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
    const facing = (options && options.facing) || [0, 1];
    const stepCount = (options && options.stepCount) || (view && view.visited ? Object.keys(view.visited).length : 1);
    const rawAdvance = options && options.advance != null ? Number(options.advance) : 0;
    const reverse = Boolean(options && options.reverse);
    const stepAdvance = reverse ? 1 - Math.max(0, Math.min(1, rawAdvance)) : Math.max(0, Math.min(1, rawAdvance));
    const travel = Math.max(0, stepCount - 1) + stepAdvance;
    const indoor = Math.floor(travel / 10) % 2 === 0;
    const local = travel % 10;
    const showExit = local > 7.2;

    if (indoor) drawIndoorWorld(ctx, size);
    else drawOutdoorWorld(ctx, size);

    if (maze && maze.grid) {
      const row = robot[0];
      const col = robot[1];
      const right = [facing[1], -facing[0]];
      for (let step = 6; step >= 0; step -= 1) {
        const r = row + facing[0] * step;
        const c = col + facing[1] * step;
        const depth = step + 0.9 - stepAdvance;
        if (!indoor && step % 2 === 1) {
          drawBuilding(ctx, size, depth + 0.35, -1, step === 1 ? "#7d868f" : "#6b737c");
          drawBuilding(ctx, size, depth + 0.35, 1, step === 1 ? "#8a8178" : "#746c64");
        }
        if (openCell(maze, Math.round(r), Math.round(c))) {
          drawFloorBand(ctx, size, depth, 0, indoor, pathTint(maze, Math.round(r), Math.round(c), view, indoor));
        } else if (step === 1) {
          drawObstacle(ctx, size, depth, indoor);
        }
        const leftR = Math.round(r + right[0] * -1);
        const leftC = Math.round(c + right[1] * -1);
        const rightR = Math.round(r + right[0]);
        const rightC = Math.round(c + right[1]);
        if (openCell(maze, leftR, leftC)) {
          drawFloorBand(ctx, size, depth + 0.12, -1, indoor, pathTint(maze, leftR, leftC, view, indoor));
        }
        if (openCell(maze, rightR, rightC)) {
          drawFloorBand(ctx, size, depth + 0.12, 1, indoor, pathTint(maze, rightR, rightC, view, indoor));
        }
      }
      if (showExit) {
        drawDoor(ctx, size, 2.4 - (local - 7.2) * 0.7, indoor);
      }
    }

    drawRobot(ctx, loadRobot(options && options.robotSrc), size);
  }

  global.ForestView = {
    preload: function () {},
    render: render,
  };
})(window);
