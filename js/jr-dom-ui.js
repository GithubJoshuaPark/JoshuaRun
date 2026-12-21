// ===== Joshua Run · jr-dom-ui.js — DOM refs · init/load saved · UI sync · biome · challenge · image compression · wallpaper modal · score card =====
'use strict';

// ================= DOM REFS =================
const $ = (id) => document.getElementById(id);
const startScreen = $('start-screen');
const playScreen = $('play-screen');
const pauseOverlay = $('pause-overlay');
const gameoverOverlay = $('gameover-overlay');
const successOverlay = $('success-overlay');
const wallpaperModal = $('wallpaper-modal');
const promptWpModal = $('prompt-wp-modal');
const countdownOverlay = $('countdown-overlay');
const countdownNum = $('countdown-num');

const hudScore = $('hud-score');
const hudLevel = $('hud-level');
const turboEdgeWrap = $('turbo-edge-wrap');
const turboEdgeFill = $('turbo-edge-fill');

const stageEl = $('stage');
const runnerEl = $('runner');
const runnerShadowEl = $('runner-shadow');
const runnerHeadWrap = $('runner-head-wrap');
const runnerArm = $('runner-arm');
const runnerLegL = $('runner-leg-l');
const runnerLegR = $('runner-leg-r');
const comboPopEl = $('combo-pop');
const entitiesLayer = $('entities-layer');
const groundStripes = $('ground-stripes');
const hudHearts = $('hud-hearts');
const heartEls = hudHearts ? Array.from(hudHearts.querySelectorAll('.hud-heart')) : [];
const feverNeonEl = $('fever-neon');
const runnerEmojiEl = $('runner-emoji');
const runnerShieldEl = $('runner-shield');
const fastfallWrap = $('fastfall-wrap');
const fastfallPad = $('btn-fastfall');
const speedLinesEl = $('speed-lines');
const challengeBar = $('challenge-bar');
const challengeLabel = $('challenge-label');
const challengeFill = $('challenge-fill');
const challengeWin = $('challenge-win');
const goldRushBanner = $('gold-rush-banner');
const goldRushGlow = $('gold-rush-glow');
const jrToast = $('jr-toast');
const zombieVignetteEl = $('zombie-danger-vignette');
const zombieWarningEl = $('zombie-warning');
const btnResume = $('btn-jr-resume');
const btnResumeText = $('btn-jr-resume-text');
const btnGoRevive = $('btn-go-revive');
const goTitleEl = $('go-title');

const wpLayerA = $('wp-layer-a');
const wpLayerB = $('wp-layer-b');
const wpScrim = $('wp-scrim');

// 4.0 — Z-axis canvas + weather canvas + view-shift UI + Z-run controls
const zrunCanvas = $('zrun-canvas');
const weatherCanvas = $('weather-canvas');
const zrunPaletteCanvas = $('zrun-palette');
const viewShiftBanner = $('view-shift-banner');
const viewShiftFlash = $('view-shift-flash');
const btnZLeft = $('btn-z-left');
const btnZRight = $('btn-z-right');
const btnZJump = $('btn-z-jump');
const runnerFaceImg = $('runner-face-img');
const zrunCtx = zrunCanvas ? zrunCanvas.getContext('2d') : null;
const weatherCtx = weatherCanvas ? weatherCanvas.getContext('2d') : null;

// ================= INIT & LOAD SAVED =================
function initStars() {
  const container = $('bg-stars');
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('div');
    s.className = 'bg-star';
    s.style.left = Math.random() * 100 + '%';
    s.style.top = Math.random() * 78 + '%';
    s.style.animationDelay = (Math.random() * 3.2).toFixed(2) + 's';
    container.appendChild(s);
  }
}

function loadSavedState() {
  GameState.best = parseInt(localStorage.getItem(STORAGE.BEST) || '0', 10) || 0;
  GameState.muted = localStorage.getItem(STORAGE.MUTED) === 'true';

  // URL ?lang= overrides localStorage if provided
  const urlLang = new URLSearchParams(window.location.search).get('lang');
  const savedLang = localStorage.getItem(STORAGE.LANG);
  if (urlLang === 'en' || urlLang === 'ko') {
    GameState.lang = urlLang;
  } else if (savedLang === 'en' || savedLang === 'ko') {
    GameState.lang = savedLang;
  } else {
    GameState.lang = 'ko';
  }

  const savedTarget = localStorage.getItem(STORAGE.TARGET);
  if (savedTarget && ['3', '5', '10', '15', '20', 'endless'].includes(savedTarget)) {
    GameState.targetLevel = savedTarget === 'endless' ? 'endless' : parseInt(savedTarget, 10);
  } else {
    GameState.targetLevel = 3;
  }

  const savedFace = localStorage.getItem(STORAGE.FACE);
  if (savedFace) {
    GameState.faceImage = savedFace;
  }

  const savedName = localStorage.getItem(STORAGE.RUNNER_NAME);
  if (savedName && savedName.trim()) {
    GameState.runnerName = savedName.trim();
  }

  try {
    const savedWp = JSON.parse(localStorage.getItem(STORAGE.WALLPAPERS) || '[]');
    if (Array.isArray(savedWp)) GameState.wallpapers = savedWp;
  } catch {
    GameState.wallpapers = [];
  }

  // Step 4 — Challenge link (?beat=64280&who=Joshua)
  const urlParams = new URLSearchParams(window.location.search);
  const beatRaw = (urlParams.get('beat') || '').replace(/[^0-9]/g, '');
  const beatNum = beatRaw ? parseInt(beatRaw, 10) : NaN;
  if (Number.isFinite(beatNum) && beatNum > 0) {
    GameState.challengeActive = true;
    GameState.challengeBeat = beatNum;
    const whoRaw = (urlParams.get('who') || '').trim().slice(0, 16);
    GameState.challengeWho = whoRaw || (GameState.lang === 'ko' ? '도전자' : 'Rival');
  }
}

// ================= UI SYNC =================
function applyLang() {
  const t = I18N[GameState.lang];
  document.documentElement.lang = GameState.lang;
  $('btn-lang-ko').classList.toggle('active', GameState.lang === 'ko');
  $('btn-lang-en').classList.toggle('active', GameState.lang === 'en');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (t[key] && typeof t[key] === 'string') {
      el.textContent = t[key];
    }
  });

  $('start-best-val').textContent = GameState.best.toLocaleString();
  $('target-desc').textContent = GameState.targetLevel === 'endless' ? t.descEndless : t.descTarget;
  $('wp-btn-text').textContent = GameState.wallpapers.length > 0
    ? t.wallpapersCount(GameState.wallpapers.length)
    : t.changeWallpapers;
  $('btn-mute-toggle').textContent = GameState.muted ? t.soundOff : t.soundOn;
  $('input-runner-name').placeholder = t.namePlaceholder;
  applyRunnerNameUI();
  updateHudLevel();
  renderWallpaperGrid();
  applyChallengeUI();
  updateReviveButton();
  if (GameState.screen === 'gameover') updateGameOverTitle();
  refreshResumeUI();
}

// ================= STEP 3: STAGE BIOME (dawn → sunset → neon → cosmos) =================
const BIOMES = ['dawn', 'sunset', 'neon', 'cosmos'];
function setBiome(level) {
  const idx = Math.min(BIOMES.length - 1, Math.max(0, (level || 1) - 1));
  const biome = BIOMES[idx];
  GameState.biome = biome;
  document.documentElement.setAttribute('data-biome', biome);
}

// ================= STEP 4: CHALLENGE (beat / who) =================
function applyChallengeUI() {
  if (!challengeBar) return;
  challengeBar.classList.toggle('active', !!GameState.challengeActive);
  if (!GameState.challengeActive) return;
  const t = I18N[GameState.lang];
  challengeLabel.textContent = t.challengeLabel(GameState.challengeWho, GameState.challengeBeat.toLocaleString());
  challengeWin.textContent = t.challengeWin(GameState.challengeWho);
  challengeBar.classList.toggle('broken', !!GameState.challengeBroken);
  updateChallengeBar();
}

function updateChallengeBar() {
  if (!GameState.challengeActive || !challengeFill) return;
  const pct = Math.max(0, Math.min(100, (GameState.score / GameState.challengeBeat) * 100));
  challengeFill.style.width = pct.toFixed(1) + '%';
}

function triggerChallengeBroken() {
  const t = I18N[GameState.lang];
  if (challengeWin) {
    challengeWin.textContent = t.challengeWin(GameState.challengeWho);
    challengeWin.classList.add('show');
  }
  if (challengeBar) challengeBar.classList.add('broken');
  SFX.challengeBreak();
  const rx = getRunnerX();
  const cy = getGroundY() - RUNNER_H - runnerY - 26;
  spawnSparkBurst(rx - 12, cy, '#ffdd46');
  spawnSparkBurst(rx + 14, cy - 14, '#ff6b9a');
  spawnSparkBurst(rx, cy - 30, '#75f94c');
  showFloatPop(rx, cy - 10, '👑 RECORD BREAK!', '#ffdd46');
  if (triggerChallengeBroken._timer) clearTimeout(triggerChallengeBroken._timer);
  triggerChallengeBroken._timer = setTimeout(() => {
    if (challengeWin) challengeWin.classList.remove('show');
  }, 2600);
}

function buildChallengeUrl(score) {
  const raw = (GameState.runnerName || 'Joshua').trim() || 'Joshua';
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('beat', String(Math.max(0, Math.round(score))));
  url.searchParams.set('who', raw);
  return url.toString();
}

function showToast(msg) {
  if (!jrToast) return;
  jrToast.textContent = msg;
  jrToast.classList.add('show');
  if (showToast._t) clearTimeout(showToast._t);
  showToast._t = setTimeout(() => jrToast.classList.remove('show'), 2200);
}

async function copyChallengeLink() {
  SFX.click();
  const score = (GameState.lastRun && typeof GameState.lastRun.score === 'number') ? GameState.lastRun.score : GameState.score;
  const link = buildChallengeUrl(score);
  const t = I18N[GameState.lang];
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(link);
      ok = true;
    }
  } catch { ok = false; }
  if (!ok) {
    try {
      const ta = document.createElement('textarea');
      ta.value = link;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand('copy');
      ta.remove();
    } catch { ok = false; }
  }
  showToast(ok ? t.challengeCopied : link);
}

function applyRunnerNameUI() {
  const raw = (GameState.runnerName || 'Joshua').trim() || 'Joshua';
  const titlePart = /[a-zA-Z]/.test(raw) ? raw.toUpperCase() : raw;
  const fullTitle = `${titlePart} RUN`;
  $('game-title').textContent = fullTitle;
  document.title = fullTitle;

  const koName = raw.toLowerCase() === 'joshua' ? '조슈아' : raw;
  const hypeBanner = $('hype-banner');
  if (hypeBanner) {
    hypeBanner.textContent = GameState.lang === 'ko'
      ? `🔥 우쭈쭈 우리 ${koName}님 최고!! 완벽 클리어!! 🔥`
      : `🔥 WOOHOO!! ${titlePart} IS UNSTOPPABLE!! 🔥`;
  }

  const nameInput = $('input-runner-name');
  if (nameInput && document.activeElement !== nameInput) {
    nameInput.value = raw.toLowerCase() === 'joshua' ? '' : raw;
  }
  const resetVisible = (GameState.faceImage && GameState.faceImage !== DEFAULT_FACE) || raw.toLowerCase() !== 'joshua';
  $('btn-reset-face').style.display = resetVisible ? 'inline-block' : 'none';
}

function applyFaceUI() {
  const src = GameState.faceImage || DEFAULT_FACE;
  $('start-face-img').src = src;
  $('runner-face-img').src = src;
  $('cheer-face-img').src = src;
  $('btn-reset-face').style.display = (src !== DEFAULT_FACE) ? 'inline-block' : 'none';
}

function applyTargetUI() {
  const val = String(GameState.targetLevel);
  document.querySelectorAll('.target-pill').forEach((btn) => {
    btn.classList.toggle('selected', btn.getAttribute('data-target') === val);
  });
  const t = I18N[GameState.lang];
  $('target-desc').textContent = GameState.targetLevel === 'endless' ? t.descEndless : t.descTarget;
}

function setLang(lang) {
  GameState.lang = lang;
  localStorage.setItem(STORAGE.LANG, lang);
  const url = new URL(window.location);
  url.searchParams.set('lang', lang);
  window.history.replaceState({}, '', url);
  applyLang();
}

// ================= IMAGE COMPRESSION HELPERS =================
function compressFaceImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = 0; // top-center square crop
        const outSize = Math.min(512, size);
        const canvas = document.createElement('canvas');
        canvas.width = outSize;
        canvas.height = outSize;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, size, size, 0, 0, outSize, outSize);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function compressWallpaperImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ================= WALLPAPER MODAL & PLAY CROSSFADE =================
let activeWpSlot = 'a';
function updateStageWallpaper(levelNum, immediate = false) {
  if (GameState.screen === 'start' || GameState.wallpapers.length === 0) {
    wpLayerA.classList.remove('active');
    wpLayerB.classList.remove('active');
    wpScrim.classList.remove('visible');
    return;
  }
  const idx = (levelNum - 1) % GameState.wallpapers.length;
  const url = GameState.wallpapers[idx];
  wpScrim.classList.add('visible');

  if (immediate) {
    wpLayerA.style.backgroundImage = `url("${url}")`;
    wpLayerA.classList.add('active');
    wpLayerB.classList.remove('active');
    activeWpSlot = 'a';
    return;
  }

  if (activeWpSlot === 'a') {
    wpLayerB.style.backgroundImage = `url("${url}")`;
    wpLayerB.classList.add('active');
    wpLayerA.classList.remove('active');
    activeWpSlot = 'b';
  } else {
    wpLayerA.style.backgroundImage = `url("${url}")`;
    wpLayerA.classList.add('active');
    wpLayerB.classList.remove('active');
    activeWpSlot = 'a';
  }
}

function saveWallpapers() {
  try {
    localStorage.setItem(STORAGE.WALLPAPERS, JSON.stringify(GameState.wallpapers));
  } catch {
    // ignore quota error
  }
  applyLang();
}

function renderWallpaperGrid() {
  const container = $('wp-grid-container');
  const t = I18N[GameState.lang];
  const removeAllBtn = $('btn-wp-remove-all');
  if (GameState.wallpapers.length === 0) {
    removeAllBtn.style.display = 'none';
    container.innerHTML = `<div class="empty-wp">${t.wpEmpty}</div>`;
    return;
  }
  removeAllBtn.style.display = 'inline-block';
  const grid = document.createElement('div');
  grid.className = 'thumb-grid';
  GameState.wallpapers.forEach((src, idx) => {
    const item = document.createElement('div');
    item.className = 'thumb-item';
    const img = document.createElement('img');
    img.src = src;
    img.alt = `Wallpaper ${idx + 1}`;
    const num = document.createElement('span');
    num.className = 'thumb-num';
    num.textContent = String(idx + 1);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'thumb-del';
    del.textContent = '×';
    del.onclick = () => {
      SFX.click();
      GameState.wallpapers.splice(idx, 1);
      saveWallpapers();
    };
    item.appendChild(img);
    item.appendChild(num);
    item.appendChild(del);
    grid.appendChild(item);
  });
  container.innerHTML = '';
  container.appendChild(grid);
}

// ================= STEP 4: FACE SCORE CARD (1080×1350 PNG SHARE) =================
function loadCardImage(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawCardText(ctx, text, x, y, font, fill, stroke, lineWidth) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (stroke && lineWidth) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

async function buildScoreCardCanvas() {
  const W = 1080, H = 1350;
  const run = GameState.lastRun || {
    mode: 'gameover',
    score: GameState.score,
    level: GameState.level,
    bestCombo: GameState.bestCombo,
    nearMissCount: GameState.nearMissCount,
    isNewBest: false
  };
  const t = I18N[GameState.lang];
  const rawName = (GameState.runnerName || 'Joshua').trim() || 'Joshua';
  const titleName = /[a-zA-Z]/.test(rawName) ? rawName.toUpperCase() : rawName;

  try {
    if (document.fonts && document.fonts.load) {
      await Promise.race([
        Promise.all([
          document.fonts.load('900 120px "Luckiest Guy"'),
          document.fonts.load('900 44px "Noto Sans KR"'),
          document.fonts.load('700 30px "Space Grotesk"')
        ]),
        new Promise((r) => setTimeout(r, 1200))
      ]);
    }
  } catch { /* fall back to system fonts */ }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1) Background gradient + warm glow
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a1e5c');
  bg.addColorStop(0.55, '#231c52');
  bg.addColorStop(1, '#10162f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 545, 40, W / 2, 545, 560);
  glow.addColorStop(0, 'rgba(255, 221, 70, 0.32)');
  glow.addColorStop(0.6, 'rgba(83, 181, 249, 0.12)');
  glow.addColorStop(1, 'rgba(83, 181, 249, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Sunburst rays behind the face
  ctx.save();
  ctx.translate(W / 2, 545);
  ctx.globalAlpha = 0.11;
  for (let i = 0; i < 18; i++) {
    ctx.rotate((Math.PI * 2) / 18);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1200, -170);
    ctx.lineTo(1200, 170);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#ffdd46' : '#53b5f9';
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // Deterministic star field
  let seed = 7 + (Math.abs(run.score) % 997);
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let i = 0; i < 46; i++) {
    const sx = rnd() * W;
    const sy = rnd() * H;
    const sr = 3 + rnd() * 6;
    ctx.globalAlpha = 0.22 + rnd() * 0.55;
    ctx.fillStyle = i % 4 === 0 ? '#ffdd46' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 2) Title + mode badge
  drawCardText(ctx, `${titleName} RUN`, W / 2, 118, '900 104px "Luckiest Guy", "Noto Sans KR", sans-serif', '#FFDD46', '#000000', 14);

  const modeText = run.mode === 'success' ? t.cardTargetClear : t.cardGameOver;
  const modeBg = run.mode === 'success' ? '#75F94C' : '#FF6B6B';
  ctx.font = '900 38px "Noto Sans KR", "Space Grotesk", sans-serif';
  const modeW = Math.max(300, ctx.measureText(modeText).width + 84);
  drawRoundRect(ctx, W / 2 - modeW / 2, 186, modeW, 70, 35);
  ctx.fillStyle = modeBg;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000';
  ctx.stroke();
  drawCardText(ctx, modeText, W / 2, 223, '900 38px "Noto Sans KR", "Space Grotesk", sans-serif', '#000000', null, 0);

  // 3) Face medallion (current runner face: custom jr_face_v1 or default asset)
  const faceCx = W / 2;
  const faceCy = 545;
  const faceR = 168;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowOffsetX = 12;
  ctx.shadowOffsetY = 12;
  ctx.beginPath();
  ctx.arc(faceCx, faceCy, faceR + 20, 0, Math.PI * 2);
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.restore();

  const ringGrad = ctx.createLinearGradient(faceCx - faceR, faceCy - faceR, faceCx + faceR, faceCy + faceR);
  ringGrad.addColorStop(0, '#FFDD46');
  ringGrad.addColorStop(0.5, '#75F94C');
  ringGrad.addColorStop(1, '#53B5F9');
  ctx.beginPath();
  ctx.arc(faceCx, faceCy, faceR + 18, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#000';
  ctx.stroke();

  const faceImg = await loadCardImage(GameState.faceImage || DEFAULT_FACE);
  ctx.save();
  ctx.beginPath();
  ctx.arc(faceCx, faceCy, faceR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#53B5F9';
  ctx.fillRect(faceCx - faceR, faceCy - faceR, faceR * 2, faceR * 2);
  if (faceImg && faceImg.width > 0 && faceImg.height > 0) {
    const sz = Math.min(faceImg.width, faceImg.height);
    const sx = (faceImg.width - sz) / 2;
    ctx.drawImage(faceImg, sx, 0, sz, sz, faceCx - faceR, faceCy - faceR, faceR * 2, faceR * 2);
  } else {
    drawCardText(ctx, titleName.slice(0, 1), faceCx, faceCy + 10, '900 180px "Luckiest Guy", sans-serif', '#ffffff', '#000000', 14);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(faceCx, faceCy, faceR, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#000';
  ctx.stroke();

  // Runner name under face
  drawCardText(ctx, rawName, W / 2, 780, '900 52px "Noto Sans KR", "Luckiest Guy", sans-serif', '#ffffff', '#000000', 10);

  // 4) Final score
  drawCardText(ctx, t.cardScoreLabel, W / 2, 846, '900 34px "Noto Sans KR", "Space Grotesk", sans-serif', '#FFDD46', '#000000', 7);
  drawCardText(ctx, run.score.toLocaleString(), W / 2, 946, '900 158px "Luckiest Guy", "Noto Sans KR", sans-serif', '#ffffff', '#000000', 16);

  if (run.isNewBest) {
    drawCardText(ctx, t.newBest, W / 2, 1040, '900 32px "Noto Sans KR", sans-serif', '#FFC400', '#000000', 6);
  }

  // 5) Stat boxes: Level / Best Combo / Near Miss
  const boxY = 1066;
  const boxH = 102;
  const boxW = 280;
  const boxGap = 26;
  const startX = W / 2 - (boxW * 3 + boxGap * 2) / 2;
  const stats = [
    { k: t.cardLevel, v: String(run.level), color: '#FFDD46' },
    { k: t.cardCombo, v: '×' + run.bestCombo, color: '#75F94C' },
    { k: t.cardNearMiss, v: String(run.nearMissCount), color: '#53B5F9' }
  ];
  stats.forEach((st, i) => {
    const bx = startX + i * (boxW + boxGap);
    drawRoundRect(ctx, bx, boxY, boxW, boxH, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#000000';
    ctx.stroke();
    drawCardText(ctx, st.k, bx + boxW / 2, boxY + 30, '900 24px "Noto Sans KR", "Space Grotesk", sans-serif', 'rgba(255,255,255,0.78)', null, 0);
    drawCardText(ctx, st.v, bx + boxW / 2, boxY + 70, '900 44px "Luckiest Guy", "Noto Sans KR", sans-serif', st.color, '#000000', 8);
  });

  // 6) Taunt line + URL pill + date
  const taunt = run.mode === 'success' ? t.cardTauntClear : t.cardTauntOver;
  drawCardText(ctx, taunt, W / 2, 1216, '900 32px "Noto Sans KR", sans-serif', '#ffffff', '#000000', 7);

  const url = 'githubjoshuapark.github.io/JoshuaRun';
  const urlFont = '700 25px "Space Grotesk", sans-serif';
  ctx.font = urlFont;
  const uw = ctx.measureText(url).width + 56;
  drawRoundRect(ctx, W / 2 - uw / 2, 1252, uw, 46, 23);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.stroke();
  drawCardText(ctx, url, W / 2, 1276, urlFont, '#ffffff', null, 0);

  const d = new Date();
  const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  ctx.globalAlpha = 0.6;
  drawCardText(ctx, `JOSHUA RUN · ${dateStr}`, W / 2, 1326, '700 22px "Space Grotesk", sans-serif', '#ffffff', null, 0);
  ctx.globalAlpha = 1;

  return canvas;
}

let cardBusy = false;
async function shareScoreCard() {
  if (cardBusy) return;
  cardBusy = true;
  try {
    SFX.click();
    const canvas = await buildScoreCardCanvas();
    const blob = await new Promise((resolve) => {
      try { canvas.toBlob(resolve, 'image/png'); } catch { resolve(null); }
    });
    if (!blob) return;
    const run = GameState.lastRun || { score: GameState.score };
    const safeName = ((GameState.runnerName || 'Joshua').trim() || 'Joshua').replace(/[^\w\-]+/g, '') || 'runner';
    const filename = `joshua-run-scorecard-${safeName}-${run.score}.png`;
    const file = new File([blob], filename, { type: 'image/png' });
    const t = I18N[GameState.lang];
    const shareText = `${t.cardScoreLabel} ${Number(run.score).toLocaleString()} · ${t.scoreShareCta}`;
    let handled = false;
    try {
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'JOSHUA RUN', text: shareText });
        handled = true;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') handled = true; // user closed the share sheet
    }
    if (!handled) {
      // PNG download fallback
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch { /* ignore */ } }, 5000);
    }
  } catch {
    // keep quiet if rendering or sharing is unavailable
  } finally {
    cardBusy = false;
  }
}
