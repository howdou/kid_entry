(() => {
  'use strict';

  /* ================= 遊戲主題資料（想新增卡片改這裡就好！） ================= */
  const THEMES = {
    animals: {
      id: 'animals',
      name: '可愛動物',
      icon: '🐾',
      tint: '#FFF5E6',
      items: [
        { emoji: '🐶', label: '小狗' },
        { emoji: '🐱', label: '小貓' },
        { emoji: '🐼', label: '熊貓' },
        { emoji: '🦁', label: '獅子' },
        { emoji: '🐸', label: '青蛙' },
        { emoji: '🐰', label: '兔子' },
        { emoji: '🐵', label: '猴子' },
        { emoji: '🦊', label: '狐狸' },
        { emoji: '🐘', label: '大象' },
        { emoji: '🐧', label: '企鵝' }
      ]
    },
    fruits: {
      id: 'fruits',
      name: '好吃水果',
      icon: '🍓',
      tint: '#FFF0F3',
      items: [
        { emoji: '🍎', label: '蘋果' },
        { emoji: '🍌', label: '香蕉' },
        { emoji: '🍓', label: '草莓' },
        { emoji: '🍉', label: '西瓜' },
        { emoji: '🍇', label: '葡萄' },
        { emoji: '🍊', label: '橘子' },
        { emoji: '🍍', label: '鳳梨' },
        { emoji: '🍑', label: '水蜜桃' },
        { emoji: '🍒', label: '櫻桃' },
        { emoji: '🥝', label: '奇異果' }
      ]
    },
    vehicles: {
      id: 'vehicles',
      name: '交通工具',
      icon: '🚗',
      tint: '#EEF7FF',
      items: [
        { emoji: '🚗', label: '汽車' },
        { emoji: '🚒', label: '消防車' },
        { emoji: '🚌', label: '公車' },
        { emoji: '✈️', label: '飛機' },
        { emoji: '🚀', label: '火箭' },
        { emoji: '🚂', label: '火車' },
        { emoji: '⛵', label: '帆船' },
        { emoji: '🚁', label: '直升機' },
        { emoji: '🚲', label: '腳踏車' },
        { emoji: '🚑', label: '救護車' }
      ]
    },
    ocean: {
      id: 'ocean',
      name: '海洋世界',
      icon: '🐳',
      tint: '#ECFEFF',
      items: [
        { emoji: '🐳', label: '鯨魚' },
        { emoji: '🐬', label: '海豚' },
        { emoji: '🐙', label: '章魚' },
        { emoji: '🐢', label: '海龜' },
        { emoji: '🦀', label: '螃蟹' },
        { emoji: '🐠', label: '熱帶魚' },
        { emoji: '🦈', label: '鯊魚' },
        { emoji: '🪼', label: '水母' },
        { emoji: '🦞', label: '龍蝦' },
        { emoji: '⭐', label: '海星' }
      ]
    }
  };

  const LEVELS = [
    { id: 'easy', title: '簡單', desc: '6 張牌', pairs: 3, stars: '⭐' },
    { id: 'medium', title: '普通', desc: '12 張牌', pairs: 6, stars: '⭐⭐' },
    { id: 'hard', title: '挑戰', desc: '16 張牌', pairs: 8, stars: '⭐⭐⭐' }
  ];

  const CHEER_MESSAGES = [
    '太棒了！配對成功！🎉',
    '好厲害喔！找到一樣的了！✨',
    '記憶力超強的！🌟',
    '答對了！繼續加油！👏',
    '哇！一下子就找到了！🥳'
  ];

  const TRY_AGAIN_MESSAGES = [
    '差一點點，記住它們的位置喔！👀',
    '沒關係，再試一次看看！💪',
    '這兩張不一樣，再找找看～ 😊'
  ];

  /* ================= 遊戲狀態 ================= */
  const STORAGE_KEY_STARS = 'kid_memory_total_stars_v1';

  const state = {
    themeId: 'animals',
    levelId: 'medium',
    soundOn: true,
    totalStars: Number(localStorage.getItem(STORAGE_KEY_STARS) || '0'),
    gamesPlayedThisSession: 0,
    deck: [],
    flippedCards: [],
    matchedPairs: 0,
    totalPairs: 6,
    moves: 0,
    locked: false,
    idleTimer: null
  };

  /* ================= DOM 參考 ================= */
  const homeScreen = document.getElementById('home-screen');
  const gameScreen = document.getElementById('game-screen');
  const themeGrid = document.getElementById('theme-grid');
  const levelGrid = document.getElementById('level-grid');
  const totalStarsEl = document.getElementById('total-stars');
  const startBtn = document.getElementById('start-btn');
  const backHomeBtn = document.getElementById('back-home-btn');
  const restartBtn = document.getElementById('restart-btn');
  const hintBtn = document.getElementById('hint-btn');
  const homeSoundBtn = document.getElementById('home-sound-btn');
  const gameSoundBtn = document.getElementById('game-sound-btn');
  const themeBadge = document.getElementById('theme-badge');
  const matchProgress = document.getElementById('match-progress');
  const cheerBanner = document.getElementById('cheer-banner');
  const cardBoard = document.getElementById('card-board');
  const winModal = document.getElementById('win-modal');
  const winStarsEl = document.getElementById('win-stars');
  const winTitleEl = document.getElementById('win-title');
  const winSummaryEl = document.getElementById('win-summary');
  const restReminderEl = document.getElementById('rest-reminder');
  const playAgainBtn = document.getElementById('play-again-btn');
  const changeThemeBtn = document.getElementById('change-theme-btn');
  const confettiCanvas = document.getElementById('confetti-canvas');

  /* ================= 音效與語音（免外部 MP3，離線也有效） ================= */
  let audioCtx = null;

  function ensureAudio() {
    if (!state.soundOn) return null;
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', delay = 0, volume = 0.16) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playFlipSound() {
    playTone(520, 0.09, 'triangle', 0, 0.14);
    playTone(680, 0.08, 'sine', 0.04, 0.1);
  }

  function playMatchSound() {
    playTone(523.25, 0.14, 'triangle', 0, 0.18);     // C5
    playTone(659.25, 0.14, 'triangle', 0.09, 0.18);  // E5
    playTone(783.99, 0.24, 'triangle', 0.18, 0.2);   // G5
    playTone(1046.5, 0.3, 'sine', 0.27, 0.18);       // C6
  }

  function playMismatchSound() {
    playTone(330, 0.14, 'sine', 0, 0.12);
    playTone(280, 0.18, 'sine', 0.11, 0.12);
  }

  function playWinSound() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.48, 0.6];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.5 : 0.16, 'triangle', times[idx], 0.2);
    });
  }

  function speakText(text) {
    if (!state.soundOn || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-TW';
      utter.rate = 1.05;
      utter.pitch = 1.15;
      window.speechSynthesis.speak(utter);
    } catch {
      // 某些瀏覽器若不支援語音則靜默略過
    }
  }

  function updateSoundButtons() {
    const icon = state.soundOn ? '🔊' : '🔇';
    homeSoundBtn.textContent = icon;
    gameSoundBtn.textContent = icon;
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    updateSoundButtons();
    if (state.soundOn) {
      ensureAudio();
      playFlipSound();
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /* ================= 首頁選單渲染 ================= */
  function renderHomePickers() {
    totalStarsEl.textContent = String(state.totalStars);

    themeGrid.innerHTML = '';
    Object.values(THEMES).forEach((theme) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `theme-btn${state.themeId === theme.id ? ' selected' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(state.themeId === theme.id));
      btn.innerHTML = `
        <span class="theme-emoji">${theme.icon}</span>
        <span class="theme-name">${theme.name}</span>
      `;
      btn.addEventListener('click', () => {
        state.themeId = theme.id;
        playFlipSound();
        renderHomePickers();
      });
      themeGrid.appendChild(btn);
    });

    levelGrid.innerHTML = '';
    LEVELS.forEach((lvl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `level-btn${state.levelId === lvl.id ? ' selected' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(state.levelId === lvl.id));
      btn.innerHTML = `
        <span class="level-stars">${lvl.stars}</span>
        <span class="level-title">${lvl.title}</span>
        <span class="level-desc">${lvl.desc}</span>
      `;
      btn.addEventListener('click', () => {
        state.levelId = lvl.id;
        playFlipSound();
        renderHomePickers();
      });
      levelGrid.appendChild(btn);
    });
  }

  /* ================= 遊戲核心邏輯 ================= */
  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function showScreen(screenName) {
    homeScreen.classList.toggle('active', screenName === 'home');
    gameScreen.classList.toggle('active', screenName === 'game');
    if (screenName === 'home') {
      clearIdleHint();
      stopConfetti();
      winModal.classList.add('hidden');
      renderHomePickers();
    }
  }

  function setBanner(text, isHappy = false) {
    cheerBanner.textContent = text;
    cheerBanner.classList.toggle('happy', isHappy);
  }

  function resetIdleTimer() {
    clearIdleHint();
    hintBtn.classList.remove('nudge');
    state.idleTimer = setTimeout(() => {
      if (state.matchedPairs < state.totalPairs) {
        hintBtn.classList.add('nudge');
      }
    }, 12000);
  }

  function clearIdleHint() {
    if (state.idleTimer) {
      clearTimeout(state.idleTimer);
      state.idleTimer = null;
    }
    hintBtn.classList.remove('nudge');
  }

  function startGame() {
    ensureAudio();
    stopConfetti();
    winModal.classList.add('hidden');

    const theme = THEMES[state.themeId];
    const level = LEVELS.find((l) => l.id === state.levelId) || LEVELS[1];

    const chosenItems = shuffle(theme.items).slice(0, level.pairs);
    const pairs = [];
    chosenItems.forEach((item, index) => {
      pairs.push({ pairId: index, ...item, uid: `${index}-a`, matched: false });
      pairs.push({ pairId: index, ...item, uid: `${index}-b`, matched: false });
    });

    state.deck = shuffle(pairs);
    state.flippedCards = [];
    state.matchedPairs = 0;
    state.totalPairs = level.pairs;
    state.moves = 0;
    state.locked = false;

    themeBadge.textContent = theme.icon;
    updateProgress();
    setBanner('翻開兩張一樣的卡片吧！', false);

    renderBoard(theme);
    showScreen('game');
    resetIdleTimer();
  }

  function updateProgress() {
    matchProgress.textContent = `${state.matchedPairs} / ${state.totalPairs}`;
  }

  function renderBoard(theme) {
    cardBoard.className = `card-board grid-${state.deck.length}`;
    cardBoard.innerHTML = '';

    state.deck.forEach((cardData, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card';
      btn.dataset.index = String(index);
      btn.setAttribute('aria-label', `第 ${index + 1} 張卡片`);
      btn.style.setProperty('--card-tint', theme.tint);

      btn.innerHTML = `
        <div class="card-inner">
          <div class="card-face card-back">
            <div class="card-back-emblem">⭐</div>
          </div>
          <div class="card-face card-front">
            <div class="card-emoji" aria-hidden="true">${cardData.emoji}</div>
            <div class="card-label">${cardData.label}</div>
          </div>
        </div>
      `;

      btn.addEventListener('click', () => handleCardClick(index, btn));
      cardBoard.appendChild(btn);
    });
  }

  function clearHintGlow() {
    cardBoard.querySelectorAll('.hint-glow').forEach((el) => el.classList.remove('hint-glow'));
  }

  function handleCardClick(index, cardEl) {
    if (state.locked) return;
    const cardData = state.deck[index];
    if (!cardData || cardData.matched) return;
    if (state.flippedCards.some((f) => f.index === index)) return;

    clearHintGlow();
    resetIdleTimer();

    cardEl.classList.add('flipped');
    cardEl.setAttribute('aria-label', `${cardData.label}`);
    playFlipSound();
    speakText(cardData.label);

    state.flippedCards.push({ index, cardEl, cardData });

    if (state.flippedCards.length === 2) {
      state.moves += 1;
      state.locked = true;
      checkPair();
    }
  }

  function checkPair() {
    const [first, second] = state.flippedCards;

    if (first.cardData.pairId === second.cardData.pairId) {
      first.cardData.matched = true;
      second.cardData.matched = true;
      state.matchedPairs += 1;
      updateProgress();

      setTimeout(() => {
        first.cardEl.classList.add('matched', 'just-matched');
        second.cardEl.classList.add('matched', 'just-matched');
        playMatchSound();

        const msg = CHEER_MESSAGES[Math.floor(Math.random() * CHEER_MESSAGES.length)];
        setBanner(msg, true);

        state.flippedCards = [];
        state.locked = false;

        if (state.matchedPairs === state.totalPairs) {
          handleWin();
        }
      }, 260);
    } else {
      setTimeout(() => {
        first.cardEl.classList.add('mismatch');
        second.cardEl.classList.add('mismatch');
        playMismatchSound();

        const msg = TRY_AGAIN_MESSAGES[Math.floor(Math.random() * TRY_AGAIN_MESSAGES.length)];
        setBanner(msg, false);

        setTimeout(() => {
          first.cardEl.classList.remove('flipped', 'mismatch');
          second.cardEl.classList.remove('flipped', 'mismatch');
          first.cardEl.setAttribute('aria-label', `第 ${first.index + 1} 張卡片`);
          second.cardEl.setAttribute('aria-label', `第 ${second.index + 1} 張卡片`);
          state.flippedCards = [];
          state.locked = false;
        }, 620);
      }, 520);
    }
  }

  function handleHint() {
    if (state.locked || state.matchedPairs >= state.totalPairs) return;
    clearHintGlow();

    // 若已經翻開一張，提示它的另一半；否則隨機提示一組未配對的卡片
    let targetPairId = null;
    if (state.flippedCards.length === 1) {
      targetPairId = state.flippedCards[0].cardData.pairId;
    } else {
      const unmatched = state.deck.filter((c) => !c.matched);
      if (!unmatched.length) return;
      targetPairId = unmatched[Math.floor(Math.random() * unmatched.length)].pairId;
    }

    const buttons = cardBoard.querySelectorAll('.card');
    state.deck.forEach((c, idx) => {
      if (c.pairId === targetPairId && !c.matched) {
        buttons[idx].classList.add('hint-glow');
      }
    });

    playTone(880, 0.14, 'sine', 0, 0.14);
    setBanner('發亮的兩張卡片是一樣的喔！✨', true);
    resetIdleTimer();
  }

  function handleWin() {
    clearIdleHint();
    state.gamesPlayedThisSession += 1;

    // 5 歲小朋友只要完成就至少給 2 顆星，表現超棒給 3 顆星！
    const earnedStars = state.moves <= state.totalPairs + 4 ? 3 : 2;
    state.totalStars += earnedStars;
    try {
      localStorage.setItem(STORAGE_KEY_STARS, String(state.totalStars));
    } catch {
      // 無痕模式略過
    }

    setTimeout(() => {
      playWinSound();
      speakText('太棒了！全部配對成功！你好厲害！');
      startConfetti();

      winStarsEl.textContent = '⭐'.repeat(earnedStars);
      winTitleEl.textContent = earnedStars === 3 ? '超厲害！記憶小天才！' : '太棒了！全部配對成功！';
      winSummaryEl.textContent = `這局翻了 ${state.moves} 次，獲得 ${earnedStars} 顆星星！`;

      const showRest = state.gamesPlayedThisSession > 0 && state.gamesPlayedThisSession % 3 === 0;
      restReminderEl.classList.toggle('hidden', !showRest);
      winModal.classList.remove('hidden');
    }, 450);
  }

  /* ================= 慶祝彩帶動畫 ================= */
  let confettiPieces = [];
  let confettiRaf = null;

  function resizeConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }

  function startConfetti() {
    resizeConfetti();
    const colors = ['#FF6B6B', '#FFD15C', '#38C98F', '#4DA8FF', '#B388FF', '#FF8C42'];
    confettiPieces = Array.from({ length: 90 }, () => ({
      x: Math.random() * confettiCanvas.width,
      y: -20 - Math.random() * confettiCanvas.height * 0.5,
      size: 7 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 3,
      vy: 2.5 + Math.random() * 3.5,
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 10
    }));

    const ctx = confettiCanvas.getContext('2d');
    function step() {
      ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      let alive = false;
      confettiPieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y < confettiCanvas.height + 24) alive = true;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      });

      if (alive) {
        confettiRaf = requestAnimationFrame(step);
      } else {
        stopConfetti();
      }
    }

    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    confettiRaf = requestAnimationFrame(step);
  }

  function stopConfetti() {
    if (confettiRaf) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
    const ctx = confettiCanvas.getContext('2d');
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }

  /* ================= 事件綁定與初始化 ================= */
  startBtn.addEventListener('click', startGame);
  backHomeBtn.addEventListener('click', () => {
    playFlipSound();
    showScreen('home');
  });
  restartBtn.addEventListener('click', startGame);
  hintBtn.addEventListener('click', handleHint);
  homeSoundBtn.addEventListener('click', toggleSound);
  gameSoundBtn.addEventListener('click', toggleSound);
  playAgainBtn.addEventListener('click', startGame);
  changeThemeBtn.addEventListener('click', () => {
    playFlipSound();
    showScreen('home');
  });

  window.addEventListener('resize', resizeConfetti);

  // 註冊 PWA Service Worker（直接雙擊 index.html 用 file:// 開啟時自動略過，不報錯）
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  updateSoundButtons();
  renderHomePickers();
})();
