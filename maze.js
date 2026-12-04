(() => {
  'use strict';

  /* ================= 難度設定（整個地圖都比畫面大，讓鏡頭跟著機器人跑！） ================= */
  const LEVELS = {
    easy: {
      id: 'easy',
      name: '簡單迷宮',
      cols: 5,
      rows: 4,
      cellSize: 196,
      wallHalf: 15,
      robotHitRadius: 16,
      robotVisualRadius: 23,
      maxSpeed: 280,
      stars: 2
    },
    medium: {
      id: 'medium',
      name: '普通迷宮',
      cols: 7,
      rows: 5,
      cellSize: 184,
      wallHalf: 16,
      robotHitRadius: 16,
      robotVisualRadius: 22,
      maxSpeed: 300,
      stars: 3
    },
    hard: {
      id: 'hard',
      name: '超大迷宮',
      cols: 10,
      rows: 7,
      cellSize: 168,
      wallHalf: 16,
      robotHitRadius: 15,
      robotVisualRadius: 21,
      maxSpeed: 320,
      stars: 4
    }
  };

  const STORAGE_KEY_STARS = 'kid_memory_total_stars_v1';

  /* ================= DOM 元素 ================= */
  const canvas = document.getElementById('maze-canvas');
  const ctx = canvas.getContext('2d');
  const stageWrap = document.getElementById('stage-wrap');
  const statusBar = document.getElementById('status-bar');
  const overviewBtn = document.getElementById('overview-btn');
  const newMazeBtn = document.getElementById('new-maze-btn');
  const soundBtn = document.getElementById('sound-btn');
  const levelTabs = document.querySelectorAll('.lvl-tab');

  const failModal = document.getElementById('fail-modal');
  const failEmoji = document.getElementById('fail-emoji');
  const failTitle = document.getElementById('fail-title');
  const failDesc = document.getElementById('fail-desc');
  const retrySameBtn = document.getElementById('retry-same-btn');
  const retryNewBtn = document.getElementById('retry-new-btn');

  const winModal = document.getElementById('win-modal');
  const winStarsEl = document.getElementById('win-stars');
  const winTitleEl = document.getElementById('win-title');
  const winDescEl = document.getElementById('win-desc');
  const restReminderEl = document.getElementById('rest-reminder');
  const nextMazeBtn = document.getElementById('next-maze-btn');
  const confettiCanvas = document.getElementById('confetti-canvas');

  /* ================= 遊戲狀態 ================= */
  const state = {
    levelId: 'easy',
    soundOn: true,
    phase: 'ready', // 'ready' | 'playing' | 'failed' | 'won'
    failReason: '',
    overviewMode: false,
    winsThisSession: 0,
    modalUnlockTime: 0,

    // 迷宮幾何
    maze: null,
    walls: [],
    mapW: 0,
    mapH: 0,
    startPos: { x: 0, y: 0 },
    goalPos: { x: 0, y: 0 },

    // 機器人與鏡頭
    robot: { x: 0, y: 0, angle: 0, lookX: 0, lookY: 0 },
    cam: { x: 0, y: 0, zoom: 1 },
    trail: [],
    sparks: [],
    shakeTime: 0,

    // 觸控／滑鼠按住狀態
    activePointerId: null,
    pointerScreen: { x: 0, y: 0 },
    pointerActive: false,

    // 畫布大小
    viewW: 800,
    viewH: 600,
    dpr: 1,
    lastFrameTime: 0,
    runStartTime: 0
  };

  /* ================= 音效與語音 ================= */
  let audioCtx = null;

  function ensureAudio() {
    if (!state.soundOn) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', delay = 0, vol = 0.15) {
    const a = ensureAudio();
    if (!a) return;
    const now = a.currentTime + delay;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(a.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playStartSound() {
    playTone(440, 0.1, 'triangle', 0, 0.16);
    playTone(660, 0.14, 'triangle', 0.08, 0.18);
  }

  function playZapSound() {
    // 可愛不嚇人的電流急急棒「滋滋」音效
    playTone(190, 0.14, 'sawtooth', 0, 0.12);
    playTone(150, 0.16, 'square', 0.07, 0.1);
    playTone(120, 0.18, 'sawtooth', 0.15, 0.09);
  }

  function playLiftSound() {
    playTone(420, 0.12, 'sine', 0, 0.14);
    playTone(300, 0.18, 'sine', 0.1, 0.14);
  }

  function playWinSound() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.32, 0.46, 0.58];
    notes.forEach((n, i) => playTone(n, i === notes.length - 1 ? 0.5 : 0.16, 'triangle', delays[i], 0.2));
  }

  function speakText(text) {
    if (!state.soundOn || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-TW';
      u.rate = 1.05;
      u.pitch = 1.12;
      window.speechSynthesis.speak(u);
    } catch {
      // 略過不支援語音的環境
    }
  }

  /* ================= 隨機完美迷宮產生器（保證 100% 可通關） ================= */
  function generateMaze(level) {
    const { cols, rows, cellSize } = level;
    const grid = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => ({
        r,
        c,
        visited: false,
        walls: { top: true, right: true, bottom: true, left: true }
      }))
    );

    // 遞迴回溯法打通迷宮
    const stack = [grid[0][0]];
    grid[0][0].visited = true;

    const dirs = [
      { dr: -1, dc: 0, cur: 'top', opp: 'bottom' },
      { dr: 0, dc: 1, cur: 'right', opp: 'left' },
      { dr: 1, dc: 0, cur: 'bottom', opp: 'top' },
      { dr: 0, dc: -1, cur: 'left', opp: 'right' }
    ];

    while (stack.length > 0) {
      const current = stack[stack.length - 1];
      const neighbors = [];
      for (const d of dirs) {
        const nr = current.r + d.dr;
        const nc = current.c + d.dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !grid[nr][nc].visited) {
          neighbors.push({ cell: grid[nr][nc], dir: d });
        }
      }

      if (neighbors.length > 0) {
        const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
        current.walls[pick.dir.cur] = false;
        pick.cell.walls[pick.dir.opp] = false;
        pick.cell.visited = true;
        stack.push(pick.cell);
      } else {
        stack.pop();
      }
    }

    // 用 BFS 找出距離起點 (0,0) 最遠的格子當終點，讓冒險路線最完整！
    const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
    const queue = [{ r: 0, c: 0 }];
    dist[0][0] = 0;
    let farthest = { r: rows - 1, c: cols - 1, d: 0 };

    while (queue.length > 0) {
      const { r, c } = queue.shift();
      const curCell = grid[r][c];
      if (dist[r][c] > farthest.d) {
        farthest = { r, c, d: dist[r][c] };
      }
      for (const d of dirs) {
        if (!curCell.walls[d.cur]) {
          const nr = r + d.dr;
          const nc = c + d.dc;
          if (dist[nr][nc] === -1) {
            dist[nr][nc] = dist[r][c] + 1;
            queue.push({ r: nr, c: nc });
          }
        }
      }
    }

    // 整理成精確的線段清單（不重複），同時用來繪圖與做精確圓形碰撞偵測
    const walls = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cellSize;
        const y = r * cellSize;
        const w = grid[r][c].walls;
        if (w.top) walls.push({ x1: x, y1: y, x2: x + cellSize, y2: y });
        if (w.left) walls.push({ x1: x, y1: y, x2: x, y2: y + cellSize });
        if (r === rows - 1 && w.bottom) {
          walls.push({ x1: x, y1: y + cellSize, x2: x + cellSize, y2: y + cellSize });
        }
        if (c === cols - 1 && w.right) {
          walls.push({ x1: x + cellSize, y1: y, x2: x + cellSize, y2: y + cellSize });
        }
      }
    }

    return {
      cols,
      rows,
      cellSize,
      walls,
      mapW: cols * cellSize,
      mapH: rows * cellSize,
      startPos: { x: cellSize * 0.5, y: cellSize * 0.5 },
      goalPos: { x: (farthest.c + 0.5) * cellSize, y: (farthest.r + 0.5) * cellSize }
    };
  }

  /* ================= 精確圓形與牆壁線段碰撞偵測 ================= */
  function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0) {
      t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    const ex = px - cx;
    const ey = py - cy;
    return ex * ex + ey * ey;
  }

  function hitsAnyWall(x, y) {
    const lvl = LEVELS[state.levelId];
    const limit = lvl.wallHalf + lvl.robotHitRadius;
    const limitSq = limit * limit;
    for (let i = 0; i < state.walls.length; i++) {
      const w = state.walls[i];
      // 快速外框過濾
      const minX = (w.x1 < w.x2 ? w.x1 : w.x2) - limit;
      const maxX = (w.x1 > w.x2 ? w.x1 : w.x2) + limit;
      if (x < minX || x > maxX) continue;
      const minY = (w.y1 < w.y2 ? w.y1 : w.y2) - limit;
      const maxY = (w.y1 > w.y2 ? w.y1 : w.y2) + limit;
      if (y < minY || y > maxY) continue;

      if (pointToSegmentDistSq(x, y, w.x1, w.y1, w.x2, w.y2) < limitSq) {
        return true;
      }
    }
    return false;
  }

  /* ================= 狀態切換與重置 ================= */
  function setStatus(text, tone = '') {
    statusBar.textContent = text;
    statusBar.className = `status-bar${tone ? ' ' + tone : ''}`;
  }

  function buildNewMaze() {
    const lvl = LEVELS[state.levelId];
    const m = generateMaze(lvl);
    state.maze = m;
    state.walls = m.walls;
    state.mapW = m.mapW;
    state.mapH = m.mapH;
    state.startPos = m.startPos;
    state.goalPos = m.goalPos;
    resetRun();
  }

  function resetRun() {
    stopConfetti();
    state.phase = 'ready';
    state.failReason = '';
    state.overviewMode = false;
    overviewBtn.classList.remove('active');
    overviewBtn.textContent = '🔍 看全圖';

    state.activePointerId = null;
    state.pointerActive = false;
    canvas.classList.remove('dragging');

    state.robot.x = state.startPos.x;
    state.robot.y = state.startPos.y;
    state.robot.angle = 0;
    state.robot.lookX = 0;
    state.robot.lookY = 0;

    state.cam.x = state.startPos.x;
    state.cam.y = state.startPos.y;
    state.cam.zoom = getPlayZoom();

    state.trail = [{ x: state.startPos.x, y: state.startPos.y }];
    state.sparks = [];
    state.shakeTime = 0;

    failModal.classList.add('hidden');
    winModal.classList.add('hidden');

    setStatus('👆 按住綠色起點的「機器人」，不放手、不碰牆走到終點 🏁！');
  }

  function getPlayZoom() {
    // 確保在手機與桌機上，鏡頭都放大到「只看到局部迷宮」，凸顯鏡頭跟隨感！
    const minSide = Math.min(state.viewW, state.viewH);
    if (minSide < 420) return 0.92;
    if (minSide < 680) return 1.05;
    return 1.15;
  }

  function getOverviewZoom() {
    const pad = 80;
    const zx = (state.viewW - pad) / Math.max(1, state.mapW);
    const zy = (state.viewH - pad) / Math.max(1, state.mapH);
    return Math.min(zx, zy, 0.95);
  }

  function screenToWorld(sx, sy) {
    return {
      x: state.cam.x + (sx - state.viewW * 0.5) / state.cam.zoom,
      y: state.cam.y + (sy - state.viewH * 0.5) / state.cam.zoom
    };
  }

  function triggerFail(reason) {
    if (state.phase !== 'playing') return;
    state.phase = 'failed';
    state.failReason = reason;
    state.activePointerId = null;
    state.pointerActive = false;
    canvas.classList.remove('dragging');
    state.modalUnlockTime = performance.now() + 280;

    if (reason === 'wall') {
      playZapSound();
      state.shakeTime = 0.35;
      spawnSparks(state.robot.x, state.robot.y);
      setStatus('⚡ 滋滋！機器人碰到牆壁囉！', 'danger');
      failEmoji.textContent = '⚡🤖';
      failTitle.textContent = '滋滋！碰到牆壁了！';
      failDesc.textContent = '小機器人被電得麻麻的～再慢慢走一次吧！';
      speakText('哎呀，碰到牆壁了，再試一次喔！');
    } else {
      playLiftSound();
      setStatus('✋ 手抬起來了！要一口氣按住走到終點喔！', 'danger');
      failEmoji.textContent = '✋🤖';
      failTitle.textContent = '哎呀！手放開了！';
      failDesc.textContent = '要一直按住不要抬起來，一口氣帶機器人到終點喔！';
      speakText('哎呀，手放開了，要一直按住喔！');
    }

    setTimeout(() => {
      if (state.phase === 'failed') {
        failModal.classList.remove('hidden');
      }
    }, reason === 'wall' ? 360 : 120);
  }

  function triggerWin() {
    if (state.phase !== 'playing') return;
    state.phase = 'won';
    state.activePointerId = null;
    state.pointerActive = false;
    canvas.classList.remove('dragging');
    state.modalUnlockTime = performance.now() + 300;
    state.winsThisSession += 1;

    const lvl = LEVELS[state.levelId];
    const elapsedSec = Math.max(1, Math.round((performance.now() - state.runStartTime) / 1000));

    // 累加進與記憶翻翻樂共用的星星存摺
    try {
      const prev = Number(localStorage.getItem(STORAGE_KEY_STARS) || '0');
      localStorage.setItem(STORAGE_KEY_STARS, String(prev + lvl.stars));
    } catch {
      // 無痕模式略過
    }

    playWinSound();
    startConfetti();
    setStatus('🎉 太棒了！一口氣安全抵達終點！', 'win');
    speakText('太棒了！機器人安全到達終點了！你好厲害！');

    winStarsEl.textContent = '⭐'.repeat(Math.min(lvl.stars, 3));
    winTitleEl.textContent = `太厲害了！通過${lvl.name}！`;
    winDescEl.textContent = `花了 ${elapsedSec} 秒一口氣完成，獲得 ${lvl.stars} 顆星星！`;

    const showRest = state.winsThisSession > 0 && state.winsThisSession % 3 === 0;
    restReminderEl.classList.toggle('hidden', !showRest);
    winModal.classList.remove('hidden');
  }

  function spawnSparks(x, y) {
    state.sparks = Array.from({ length: 22 }, () => {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 200;
      return {
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color: Math.random() > 0.4 ? '#FDE047' : '#38BDF8'
      };
    });
  }

  /* ================= 觸控與滑鼠事件（電流急急棒核心） ================= */
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (state.phase !== 'ready') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // 如果正在「看全圖」模式，先切回機器人特寫，避免鏡頭拉近時誤撞牆
    if (state.overviewMode) {
      state.overviewMode = false;
      overviewBtn.classList.remove('active');
      overviewBtn.textContent = '🔍 看全圖';
      playTone(500, 0.08, 'sine', 0, 0.12);
      setStatus('👆 回到機器人囉！現在按住機器人出發吧！');
      return;
    }

    const pt = getCanvasPos(e);
    const world = screenToWorld(pt.x, pt.y);
    const dx = world.x - state.robot.x;
    const dy = world.y - state.robot.y;
    const lvl = LEVELS[state.levelId];
    // 給 5 歲小朋友寬鬆一點的起點感應範圍
    const grabRadius = lvl.cellSize * 0.65;

    if (dx * dx + dy * dy <= grabRadius * grabRadius) {
      ensureAudio();
      state.phase = 'playing';
      state.activePointerId = e.pointerId;
      state.pointerActive = true;
      state.pointerScreen = pt;
      state.runStartTime = performance.now();
      canvas.classList.add('dragging');

      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // 某些瀏覽器略過
      }

      playStartSound();
      setStatus('🤖 出發！按住不要放開，小心不要碰到電牆喔！', 'playing');
    } else {
      // 沒點到機器人時溫柔提醒
      playTone(360, 0.08, 'sine', 0, 0.1);
      setStatus('👆 要先按住綠色起點的「機器人」才能出發喔！');
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.phase !== 'playing') return;
    if (e.pointerId !== state.activePointerId) return;
    e.preventDefault();
    state.pointerScreen = getCanvasPos(e);
  });

  function handlePointerRelease(e) {
    if (state.phase !== 'playing') return;
    if (e.pointerId !== undefined && e.pointerId !== state.activePointerId) return;
    triggerFail('lifted');
  }

  canvas.addEventListener('pointerup', handlePointerRelease);
  canvas.addEventListener('pointercancel', handlePointerRelease);
  canvas.addEventListener('lostpointercapture', handlePointerRelease);
  window.addEventListener('blur', () => {
    if (state.phase === 'playing') triggerFail('lifted');
  });

  /* ================= 遊戲主迴圈（移動、碰撞、鏡頭跟隨、繪製） ================= */
  function update(dt) {
    const lvl = LEVELS[state.levelId];

    // 更新火花粒子
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const s = state.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.92;
      s.vy *= 0.92;
      s.life -= dt;
      if (s.life <= 0) state.sparks.splice(i, 1);
    }

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    // 機器人朝手指／滑鼠游標平滑移動（小步進偵測碰撞，絕不穿牆！）
    if (state.phase === 'playing' && state.pointerActive) {
      const target = screenToWorld(state.pointerScreen.x, state.pointerScreen.y);
      const dx = target.x - state.robot.x;
      const dy = target.y - state.robot.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 1.5) {
        const nx = dx / dist;
        const ny = dy / dist;
        state.robot.lookX = nx;
        state.robot.lookY = ny;

        // 近距離精準跟手，遠距離穩定巡航（適合大迷宮滾動鏡頭）
        const desiredSpeed = Math.min(dist * 9.5, lvl.maxSpeed);
        const moveDist = Math.min(dist, desiredSpeed * dt);

        // 每步最多 2px，保證碰撞偵測精準不穿牆
        const stepSize = 2;
        const steps = Math.max(1, Math.ceil(moveDist / stepSize));
        const stepX = (nx * moveDist) / steps;
        const stepY = (ny * moveDist) / steps;

        for (let s = 0; s < steps; s++) {
          state.robot.x += stepX;
          state.robot.y += stepY;

          if (hitsAnyWall(state.robot.x, state.robot.y)) {
            triggerFail('wall');
            break;
          }

          // 檢查是否抵達終點
          const gdx = state.robot.x - state.goalPos.x;
          const gdy = state.robot.y - state.goalPos.y;
          const goalRadius = lvl.cellSize * 0.34;
          if (gdx * gdx + gdy * gdy <= goalRadius * goalRadius) {
            triggerWin();
            break;
          }
        }

        // 紀錄走過的軌跡點
        const lastTrail = state.trail[state.trail.length - 1];
        if (!lastTrail || Math.hypot(state.robot.x - lastTrail.x, state.robot.y - lastTrail.y) >= 12) {
          state.trail.push({ x: state.robot.x, y: state.robot.y });
        }
      }
    }

    // 鏡頭平滑跟隨機器人（或縮放檢視全圖）
    const targetCamX = state.overviewMode ? state.mapW * 0.5 : state.robot.x;
    const targetCamY = state.overviewMode ? state.mapH * 0.5 : state.robot.y;
    const targetZoom = state.overviewMode ? getOverviewZoom() : getPlayZoom();

    const followRate = 1 - Math.exp(-8.5 * dt);
    state.cam.x += (targetCamX - state.cam.x) * followRate;
    state.cam.y += (targetCamY - state.cam.y) * followRate;
    state.cam.zoom += (targetZoom - state.cam.zoom) * followRate;
  }

  function render(now) {
    const t = now * 0.001;
    const lvl = LEVELS[state.levelId];

    ctx.save();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    // 宇宙星空背景
    ctx.fillStyle = '#0B1224';
    ctx.fillRect(0, 0, state.viewW, state.viewH);

    // 套用鏡頭轉換（畫面跟著機器人移動！）
    let shakeX = 0;
    let shakeY = 0;
    if (state.shakeTime > 0) {
      const mag = state.shakeTime * 22;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    ctx.save();
    ctx.translate(state.viewW * 0.5 + shakeX, state.viewH * 0.5 + shakeY);
    ctx.scale(state.cam.zoom, state.cam.zoom);
    ctx.translate(-state.cam.x, -state.cam.y);

    // 1. 迷宮地板與格點（讓鏡頭移動感非常清楚！）
    ctx.fillStyle = '#16223F';
    roundRect(ctx, -18, -18, state.mapW + 36, state.mapH + 36, 26);
    ctx.fill();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    const dotStep = lvl.cellSize * 0.5;
    for (let x = dotStep * 0.5; x < state.mapW; x += dotStep) {
      for (let y = dotStep * 0.5; y < state.mapH; y += dotStep) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. 起點圓盤（START）
    const startPulse = 1 + Math.sin(t * 4) * 0.07;
    ctx.save();
    ctx.translate(state.startPos.x, state.startPos.y);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, lvl.cellSize * 0.36 * startPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, lvl.cellSize * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#A7F3D0';
    ctx.font = '900 18px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('起點', 0, lvl.cellSize * 0.35);
    ctx.restore();

    // 3. 終點圓盤（GOAL 🏁）
    const goalPulse = 1 + Math.sin(t * 5) * 0.08;
    ctx.save();
    ctx.translate(state.goalPos.x, state.goalPos.y);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, lvl.cellSize * 0.38 * goalPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, lvl.cellSize * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.font = '34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏁', 0, -2);

    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 18px "Noto Sans TC", sans-serif';
    ctx.fillText('終點', 0, lvl.cellSize * 0.36);
    ctx.restore();

    // 4. 走過的發光足跡
    if (state.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(state.trail[0].x, state.trail[0].y);
      for (let i = 1; i < state.trail.length; i++) {
        ctx.lineTo(state.trail[i].x, state.trail[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 5. 電流急急棒霓虹牆壁（與碰撞判定完全同寬、圓頭端點！）
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 外層電光暈
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.28)';
    ctx.lineWidth = lvl.wallHalf * 2 + 10;
    drawAllWalls(ctx, state.walls);

    // 牆壁主體（暖橘金電流管）
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = lvl.wallHalf * 2;
    drawAllWalls(ctx, state.walls);

    // 內層高光電芯
    ctx.strokeStyle = '#FED7AA';
    ctx.lineWidth = Math.max(4, lvl.wallHalf * 0.45);
    drawAllWalls(ctx, state.walls);
    ctx.restore();

    // 6. 引導能量線（顯示手指／滑鼠與機器人的牽引方向）
    if (state.phase === 'playing' && state.pointerActive) {
      const target = screenToWorld(state.pointerScreen.x, state.pointerScreen.y);
      const dist = Math.hypot(target.x - state.robot.x, target.y - state.robot.y);
      if (dist > 14) {
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(state.robot.x, state.robot.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(target.x, target.y, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 7. 繪製可愛小機器人
    drawRobot(ctx, state.robot.x, state.robot.y, lvl.robotVisualRadius, t);

    // 準備出發的提示氣泡
    if (state.phase === 'ready' && !state.overviewMode) {
      const bob = Math.sin(t * 5) * 6;
      ctx.save();
      ctx.translate(state.robot.x, state.robot.y - lvl.robotVisualRadius - 36 + bob);
      ctx.fillStyle = '#FFFFFF';
      roundRect(ctx, -84, -20, 168, 36, 18);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = '900 16px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👆 按住我出發！', 0, -2);
      ctx.restore();
    }

    // 8. 撞牆電火花
    state.sparks.forEach((s) => {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5 * alpha + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    ctx.restore(); // 結束鏡頭轉換

    // 9. 畫面邊緣「終點方向小指南針」（讓小朋友知道終點大概在哪邊）
    if (!state.overviewMode && state.phase !== 'won') {
      drawGoalCompass(ctx);
    }

    // 10. 右下角即時小地圖（顯示整張大迷宮與機器人位置）
    if (!state.overviewMode) {
      drawMiniMap(ctx);
    }

    ctx.restore();
  }

  function drawAllWalls(c, walls) {
    c.beginPath();
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      c.moveTo(w.x1, w.y1);
      c.lineTo(w.x2, w.y2);
    }
    c.stroke();
  }

  function drawRobot(c, x, y, r, t) {
    c.save();
    c.translate(x, y);

    // 底部柔和光暈
    const glowColor =
      state.phase === 'failed'
        ? 'rgba(239, 68, 68, 0.45)'
        : state.phase === 'playing'
        ? 'rgba(56, 189, 248, 0.45)'
        : 'rgba(52, 211, 153, 0.4)';
    c.fillStyle = glowColor;
    c.beginPath();
    c.arc(0, 0, r + 9 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
    c.fill();

    // 天線
    c.strokeStyle = '#E2E8F0';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(0, -r + 2);
    c.lineTo(0, -r - 10);
    c.stroke();

    c.fillStyle = state.phase === 'failed' ? '#EF4444' : state.phase === 'playing' ? '#34D399' : '#FACC15';
    c.beginPath();
    c.arc(0, -r - 12, 5, 0, Math.PI * 2);
    c.fill();

    // 機器人圓滾滾身體
    c.fillStyle = '#38BDF8';
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // 臉部螢幕
    c.fillStyle = '#0F172A';
    roundRect(c, -r * 0.68, -r * 0.44, r * 1.36, r * 0.88, r * 0.36);
    c.fill();

    // 眼睛（會跟著移動方向轉動！）
    const ex = state.robot.lookX * 3;
    const ey = state.robot.lookY * 2.5;
    if (state.phase === 'failed') {
      // 暈頭 X 眼
      c.strokeStyle = '#FCA5A5';
      c.lineWidth = 2.6;
      [-6.5, 6.5].forEach((ox) => {
        c.beginPath();
        c.moveTo(ox - 3, -3);
        c.lineTo(ox + 3, 3);
        c.moveTo(ox + 3, -3);
        c.lineTo(ox - 3, 3);
        c.stroke();
      });
    } else if (state.phase === 'won') {
      // 開心笑彎彎眼
      c.strokeStyle = '#FDE047';
      c.lineWidth = 2.8;
      [-6.5, 6.5].forEach((ox) => {
        c.beginPath();
        c.arc(ox, 1, 3.8, Math.PI, 0);
        c.stroke();
      });
    } else {
      c.fillStyle = '#7DD3FC';
      c.beginPath();
      c.arc(-6.5 + ex, -1 + ey, 3.8, 0, Math.PI * 2);
      c.arc(6.5 + ex, -1 + ey, 3.8, 0, Math.PI * 2);
      c.fill();

      // 可愛微笑
      c.strokeStyle = '#38BDF8';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0 + ex * 0.5, 3 + ey * 0.5, 4, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    }

    c.restore();
  }

  function drawGoalCompass(c) {
    // 計算終點在螢幕上的位置；如果終點在畫面外，畫一個可愛的金色方向箭頭
    const gx = state.viewW * 0.5 + (state.goalPos.x - state.cam.x) * state.cam.zoom;
    const gy = state.viewH * 0.5 + (state.goalPos.y - state.cam.y) * state.cam.zoom;
    const margin = 34;

    if (gx >= margin && gx <= state.viewW - margin && gy >= margin && gy <= state.viewH - margin) {
      return; // 終點已經在畫面裡了
    }

    const angle = Math.atan2(gy - state.viewH * 0.5, gx - state.viewW * 0.5);
    const rx = state.viewW * 0.5 - 42;
    const ry = state.viewH * 0.5 - 42;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const scale = Math.min(
      Math.abs(cos) > 0.001 ? rx / Math.abs(cos) : 9999,
      Math.abs(sin) > 0.001 ? ry / Math.abs(sin) : 9999
    );
    const ix = state.viewW * 0.5 + cos * scale;
    const iy = state.viewH * 0.5 + sin * scale;

    c.save();
    c.translate(ix, iy);
    c.fillStyle = 'rgba(250, 204, 21, 0.92)';
    c.strokeStyle = '#78350F';
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, 22, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.save();
    c.rotate(angle);
    c.fillStyle = '#78350F';
    c.beginPath();
    c.moveTo(11, 0);
    c.lineTo(-5, -7);
    c.lineTo(-2, 0);
    c.lineTo(-5, 7);
    c.closePath();
    c.fill();
    c.restore();
    c.restore();
  }

  function drawMiniMap(c) {
    const maxW = state.viewW < 500 ? 108 : 148;
    const maxH = state.viewH < 500 ? 86 : 114;
    const scale = Math.min((maxW - 14) / state.mapW, (maxH - 14) / state.mapH);
    const mw = state.mapW * scale;
    const mh = state.mapH * scale;
    const pad = 12;
    const boxX = state.viewW - mw - pad - 12;
    const boxY = state.viewH - mh - pad - 12;

    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.82)';
    c.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    c.lineWidth = 2;
    roundRect(c, boxX - 6, boxY - 6, mw + 12, mh + 12, 12);
    c.fill();
    c.stroke();

    c.translate(boxX, boxY);
    c.scale(scale, scale);

    // 迷你迷宮牆
    c.strokeStyle = 'rgba(251, 146, 60, 0.85)';
    c.lineWidth = 18;
    c.lineCap = 'round';
    drawAllWalls(c, state.walls);

    // 走過軌跡
    if (state.trail.length > 1) {
      c.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      c.lineWidth = 24;
      c.beginPath();
      c.moveTo(state.trail[0].x, state.trail[0].y);
      for (let i = 1; i < state.trail.length; i++) {
        c.lineTo(state.trail[i].x, state.trail[i].y);
      }
      c.stroke();
    }

    // 終點
    c.fillStyle = '#FACC15';
    c.beginPath();
    c.arc(state.goalPos.x, state.goalPos.y, 46, 0, Math.PI * 2);
    c.fill();

    // 機器人紅/藍亮點
    c.fillStyle = '#38BDF8';
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = 16;
    c.beginPath();
    c.arc(state.robot.x, state.robot.y, 44, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.restore();
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - state.lastFrameTime) / 1000 || 0.016);
    state.lastFrameTime = now;
    update(dt);
    render(now);
    requestAnimationFrame(loop);
  }

  /* ================= 慶祝彩帶 ================= */
  let confettiPieces = [];
  let confettiRaf = null;

  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    state.viewW = Math.max(200, rect.width);
    state.viewH = Math.max(200, rect.height);
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(state.viewW * state.dpr);
    canvas.height = Math.round(state.viewH * state.dpr);

    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }

  function startConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    const colors = ['#FF6B6B', '#FFD15C', '#38C98F', '#38BDF8', '#C084FC', '#FB923C'];
    confettiPieces = Array.from({ length: 95 }, () => ({
      x: Math.random() * confettiCanvas.width,
      y: -20 - Math.random() * confettiCanvas.height * 0.45,
      size: 7 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 3,
      vy: 2.6 + Math.random() * 3.6,
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 10
    }));

    const cctx = confettiCanvas.getContext('2d');
    function tick() {
      cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      let alive = false;
      confettiPieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y < confettiCanvas.height + 24) alive = true;
        cctx.save();
        cctx.translate(p.x, p.y);
        cctx.rotate((p.rot * Math.PI) / 180);
        cctx.fillStyle = p.color;
        cctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        cctx.restore();
      });
      if (alive) {
        confettiRaf = requestAnimationFrame(tick);
      } else {
        stopConfetti();
      }
    }
    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    confettiRaf = requestAnimationFrame(tick);
  }

  function stopConfetti() {
    if (confettiRaf) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
    const cctx = confettiCanvas.getContext('2d');
    cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }

  /* ================= 按鈕事件 ================= */
  levelTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.level;
      if (!LEVELS[id]) return;
      state.levelId = id;
      levelTabs.forEach((b) => b.classList.toggle('active', b.dataset.level === id));
      playTone(580, 0.08, 'triangle', 0, 0.12);
      buildNewMaze();
    });
  });

  overviewBtn.addEventListener('click', () => {
    if (state.phase === 'playing') return;
    state.overviewMode = !state.overviewMode;
    overviewBtn.classList.toggle('active', state.overviewMode);
    overviewBtn.textContent = state.overviewMode ? '🎯 回機器人' : '🔍 看全圖';
    playTone(500, 0.08, 'sine', 0, 0.12);
  });

  newMazeBtn.addEventListener('click', () => {
    playTone(520, 0.08, 'triangle', 0, 0.12);
    buildNewMaze();
  });

  soundBtn.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    soundBtn.textContent = state.soundOn ? '🔊' : '🔇';
    if (state.soundOn) {
      ensureAudio();
      playTone(620, 0.08, 'triangle', 0, 0.12);
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  });

  retrySameBtn.addEventListener('click', () => {
    if (performance.now() < state.modalUnlockTime) return;
    resetRun();
  });

  retryNewBtn.addEventListener('click', () => {
    if (performance.now() < state.modalUnlockTime) return;
    buildNewMaze();
  });

  nextMazeBtn.addEventListener('click', () => {
    if (performance.now() < state.modalUnlockTime) return;
    buildNewMaze();
  });

  window.addEventListener('resize', resizeCanvas);

  // 註冊 Service Worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  resizeCanvas();
  buildNewMaze();
  state.lastFrameTime = performance.now();
  requestAnimationFrame(loop);
})();
