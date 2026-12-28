// ===== Joshua Run · jr-zrun-weather.js — 4.0 5-level 2D↔3D Z-axis racing · 4 environments · weather particle engine =====
'use strict';

// ================= 4.0 — 5-LEVEL 2D ↔ 3D Z-AXIS ENGINE · ENV · WEATHER =================
const ENV_CYCLE = ['day', 'night', 'desert', 'winter'];
const WEATHER_CYCLE = ['clear', 'rain', 'hail', 'snow'];
const Z_FAR = 85;
const Z_CAM = 14;
const Z_BEHIND = -4.5;
const Z_PLANE = 0.8;
const Z_HIT_LANE = 0.55;
const Z_SPEED_FACTOR = 0.21;
let laneX = 1;
let zRoadDist = 0;
let zCanvasDpr = 1;
const zPalette = { hair: '#231813', jacket: '#53b5f9', accent: '#ffdd46', cap: '#ffd23f' };
let zFaceReady = false;

const ENV_PALETTES = {
  day: {
    skyTop: '#3aa2ff', skyMid: '#8fd4ff', skyBot: '#e6f8ff', groundTop: '#58c95c', groundBot: '#1d7a3a',
    roadA: '#3d4463', roadB: '#313852', rail: '#ffdd46', rail2: '#ffffff',
    stripe: 'rgba(255,255,255,0.88)', cloud: 'rgba(255,255,255,0.9)', bandAlpha: 0.15
  },
  night: {
    skyTop: '#050a26', skyMid: '#101d55', skyBot: '#25397f', groundTop: '#1d2852', groundBot: '#070b20',
    roadA: '#222a52', roadB: '#191f3f', rail: '#53f9e6', rail2: '#ff5ea8',
    stripe: 'rgba(160,220,255,0.9)', cloud: 'rgba(120,150,255,0.22)', bandAlpha: 0.22
  },
  desert: {
    skyTop: '#ff8f3d', skyMid: '#ffc36b', skyBot: '#fff0b8', groundTop: '#e8b063', groundBot: '#8d5422',
    roadA: '#6d4c34', roadB: '#5a3c28', rail: '#ffe066', rail2: '#ff7b1c',
    stripe: 'rgba(255,246,214,0.9)', cloud: 'rgba(255,230,180,0.6)', bandAlpha: 0.18
  },
  winter: {
    skyTop: '#6fb9ff', skyMid: '#b7e0ff', skyBot: '#f2fbff', groundTop: '#f2faff', groundBot: '#9bc6df',
    roadA: '#5c6f8e', roadB: '#4b5d7b', rail: '#7fe3ff', rail2: '#ffffff',
    stripe: 'rgba(255,255,255,0.94)', cloud: 'rgba(255,255,255,0.95)', bandAlpha: 0.14
  }
};

// ---------- Weather particle system (fixed object pool — zero allocations/DOM during play) ----------
const WEATHER_MAX = 140;
const weatherParticles = [];
const splashRipples = [];
const SPLASH_MAX = 30;

function initWeatherSystem() {
  for (let i = 0; i < WEATHER_MAX; i++) {
    weatherParticles.push({ x: 0, y: 0, baseX: 0, vx: 0, vy: 0, r: 2, phase: 0, freq: 1, bounces: 0, active: false });
  }
  for (let i = 0; i < SPLASH_MAX; i++) {
    splashRipples.push({ x: 0, y: 0, r: 1.5, life: 0, max: 0.34, active: false });
  }
}

function initWeatherParticles(type) {
  const w = Math.max(1, stageMetrics.w || 390);
  const h = Math.max(1, stageMetrics.h || 844);
  for (let i = 0; i < weatherParticles.length; i++) {
    const p = weatherParticles[i];
    p.active = false;
    p.bounces = 0;
    if (type === 'clear') continue;
    if (type === 'rain') {
      p.active = i < 98;
      p.x = Math.random() * (w * 1.35) - w * 0.05;
      p.y = Math.random() * h;
      p.vx = -(200 + Math.random() * 110);
      p.vy = 900 + Math.random() * 420;
      p.r = 1.4 + Math.random() * 1.2;
      p.phase = Math.random() * 6.283;
      p.freq = 1;
    } else if (type === 'hail') {
      p.active = i < 74;
      p.x = Math.random() * (w * 1.3) - w * 0.05;
      p.y = -Math.random() * h * 0.7 - 8;
      p.vx = -(30 + Math.random() * 80);
      p.vy = 620 + Math.random() * 260;
      p.r = 2.0 + Math.random() * 1.9;
      p.phase = Math.random() * 6.283;
      p.freq = 1;
    } else if (type === 'snow') {
      p.active = i < 98;
      p.baseX = Math.random() * w;
      p.x = p.baseX;
      p.y = Math.random() * h;
      p.vx = 0;
      p.vy = 34 + Math.random() * 58;
      p.r = 1.4 + Math.random() * 3.1;
      p.phase = Math.random() * 6.283;
      p.freq = 0.6 + Math.random() * 1.2;
    }
  }
  for (let i = 0; i < splashRipples.length; i++) splashRipples[i].active = false;
}

function spawnRipple(x, y) {
  for (let i = 0; i < splashRipples.length; i++) {
    const r = splashRipples[i];
    if (!r.active) {
      r.active = true;
      r.x = x;
      r.y = y;
      r.life = 0;
      r.max = 0.34;
      return;
    }
  }
}

function clearWeatherCanvas() {
  if (!weatherCtx) return;
  weatherCtx.clearRect(0, 0, stageMetrics.w || 390, stageMetrics.h || 844);
}

function drawWeather(dt, now) {
  if (!weatherCtx || !weatherCanvas) return;
  const w = stageMetrics.w || 390;
  const h = stageMetrics.h || 844;
  weatherCtx.clearRect(0, 0, w, h);
  if (GameState.screen !== 'playing') return;
  const type = GameState.weatherType;
  if (type === 'clear') return;
  const t = now * 0.001;
  const gMin = Math.round(h * 0.82) - 8;
  const gMax = h - 4;

  // expanding ground splash ripples
  for (let i = 0; i < splashRipples.length; i++) {
    const r = splashRipples[i];
    if (!r.active) continue;
    r.life += dt;
    if (r.life >= r.max) { r.active = false; continue; }
    const k = r.life / r.max;
    weatherCtx.globalAlpha = (1 - k) * 0.72;
    weatherCtx.strokeStyle = type === 'hail' ? 'rgba(220,245,255,0.95)' : 'rgba(190,225,255,0.9)';
    weatherCtx.lineWidth = 1.3;
    weatherCtx.beginPath();
    weatherCtx.ellipse(r.x, r.y, 3 + k * 11, 1.2 + k * 4.2, 0, 0, Math.PI * 2);
    weatherCtx.stroke();
  }
  weatherCtx.globalAlpha = 1;

  for (let i = 0; i < weatherParticles.length; i++) {
    const p = weatherParticles[i];
    if (!p.active) continue;
    const landY = gMin + (p.phase / 6.283) * (gMax - gMin);

    if (type === 'rain') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      weatherCtx.strokeStyle = 'rgba(175,215,255,0.62)';
      weatherCtx.lineWidth = p.r * 0.85;
      weatherCtx.beginPath();
      weatherCtx.moveTo(p.x, p.y);
      weatherCtx.lineTo(p.x - p.vx * 0.036, p.y - p.vy * 0.036);
      weatherCtx.stroke();
      if (p.y >= landY) {
        if (p.x > -8 && p.x < w + 8) spawnRipple(p.x, landY);
        p.y = -12 - ((p.phase * 7) % 48);
        p.x = Math.random() * (w * 1.35) - w * 0.05;
      } else if (p.x < -40) {
        p.x += w * 1.35;
      }
    } else if (type === 'hail') {
      p.vy += 1500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y >= landY) {
        if (p.bounces === 0) {
          // visibly bounce off the ground
          p.y = landY - 1;
          p.vy = -Math.abs(p.vy) * 0.48;
          p.bounces = 1;
          if (p.x > 0 && p.x < w) spawnRipple(p.x, landY);
        } else if (p.vy >= 0) {
          p.bounces = 0;
          p.y = -10 - ((p.phase * 6) % 44);
          p.x = Math.random() * (w * 1.25) - w * 0.05;
          p.vy = 620 + Math.random() * 260;
        }
      } else if (p.x < -30) {
        p.x += w * 1.25;
      }
      weatherCtx.fillStyle = 'rgba(234,247,255,0.96)';
      weatherCtx.strokeStyle = 'rgba(127,208,255,0.95)';
      weatherCtx.lineWidth = 1;
      weatherCtx.beginPath();
      weatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      weatherCtx.fill();
      weatherCtx.stroke();
      weatherCtx.fillStyle = 'rgba(255,255,255,0.9)';
      weatherCtx.beginPath();
      weatherCtx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.35, 0, Math.PI * 2);
      weatherCtx.fill();
    } else if (type === 'snow') {
      p.y += p.vy * dt;
      p.x = p.baseX + Math.sin(t * p.freq + p.phase) * (18 + p.r * 4);
      if (p.y > h + 6) {
        p.y = -6;
        p.baseX = Math.random() * w;
      }
      const a = 0.55 + 0.4 * Math.min(1, p.r / 3.5);
      weatherCtx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      weatherCtx.beginPath();
      weatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      weatherCtx.fill();
    }
  }
}

// ---------- View mode & environment mapping ----------
function zRunEnabled() {
  return GameState.targetLevel === 'endless' || Number(GameState.targetLevel) >= 10;
}
function viewModeForLevel(level) {
  if (!zRunEnabled()) return '2d';
  const idx = Math.floor((Math.max(1, level) - 1) / 5);
  return (idx % 2 === 1) ? 'z3d' : '2d';
}
function envForLevel(level) {
  return ENV_CYCLE[(Math.max(1, Math.floor(level || 1)) - 1) % ENV_CYCLE.length];
}
function weatherForLevel(level) {
  return WEATHER_CYCLE[(Math.max(1, Math.floor(level || 1)) - 1) % WEATHER_CYCLE.length];
}

// ---------- Phase 1 preview: ?view=z3d[&env=snow|ice|night|sunset|desert|day] (QA / review shortcut; normal flow untouched) ----------
let z3dPreviewActive = false;
let z3dPreviewPrevTarget = 3;
function parseZ3dPreviewQuery() {
  try {
    const qs = new URLSearchParams(window.location.search);
    if ((qs.get('view') || '').toLowerCase() !== 'z3d') return null;
    const raw = (qs.get('env') || 'snow').toLowerCase();
    const envAlias = {
      snow: 'winter', winter: 'winter', ice: 'night', night: 'night',
      sunset: 'desert', desert: 'desert', day: 'day', grass: 'day'
    };
    const weatherAlias = {
      snow: 'snow', winter: 'snow', ice: 'clear', night: 'rain',
      sunset: 'clear', desert: 'clear', day: 'clear', grass: 'clear'
    };
    const env = envAlias[raw] || 'winter';
    let weather = weatherAlias[raw] || 'clear';
    const qw = (qs.get('weather') || '').toLowerCase();
    if (WEATHER_CYCLE.includes(qw)) weather = qw;
    return { env, weather, rawEnv: raw };
  } catch (e) {
    return null;
  }
}
function startZ3dPreview() {
  const p = parseZ3dPreviewQuery();
  if (!p) return;
  z3dPreviewPrevTarget = GameState.targetLevel;
  z3dPreviewActive = true;
  GameState.targetLevel = 'endless';
  startRun(true); // quick 'GO!' (0.5s) → playing; bypasses wallpaper prompt
  // Jump straight to the 3D Z-Run band (levels 6~10) with the requested preview environment
  GameState.level = 6;
  GameState.elapsedActive = 76.5; // safe margin inside level 6 (75~90) against the first rAF timestamp delta
  setBiome(6);
  updateStageWallpaper(6, true);
  applyEnvWeather(p.env, p.weather);
  applyViewMode('z3d', { clear: true, resetTimers: true });
  updateHudLevel();
  updateHudScore();
  renderZ3d(performance.now());
}

function applyEnvWeather(env, weather) {
  const validEnv = ENV_CYCLE.includes(env) ? env : 'day';
  const validW = WEATHER_CYCLE.includes(weather) ? weather : 'clear';
  GameState.biomeEnv = validEnv;
  GameState.weatherType = validW;
  document.documentElement.setAttribute('data-env', validEnv);
  document.documentElement.setAttribute('data-weather', validW);
  initWeatherParticles(validW);
}

function applyEnvironment(level) {
  applyEnvWeather(envForLevel(level), weatherForLevel(level));
}

function applyViewMode(mode, opts = {}) {
  const m = mode === 'z3d' ? 'z3d' : '2d';
  GameState.viewMode = m;
  document.documentElement.setAttribute('data-view', m);
  if (stageEl) stageEl.classList.toggle('mode-z3d', m === 'z3d');
  document.body.classList.toggle('view-z3d', m === 'z3d');
  if (m === 'z3d') {
    laneX = Math.max(0, Math.min(2, Number(GameState.lane)));
    if (!Number.isFinite(laneX)) laneX = 1;
    GameState.laneX = laneX;
  }
  if (opts.clear !== false) clearEntities();
  if (opts.resetTimers !== false) {
    spawnTimer = 0.95;
    itemTimer = 0.5;
    powerupTimer = Math.max(powerupTimer, 2.4);
  }
  if (opts.invuln) invulnTimer = Math.max(invulnTimer, opts.invuln);
  if (m === 'z3d') {
    resizeZCanvases();
    renderZ3d(performance.now());
  }
  updateHudLevel();
}

function switchViewMode(newMode) {
  if (newMode === GameState.viewMode) return;
  applyViewMode(newMode, { invuln: 1.5, clear: true, resetTimers: true });
  const to3d = newMode === 'z3d';
  if (viewShiftBanner) {
    viewShiftBanner.textContent = to3d ? '🌀 VIEW SHIFT! 3D Z-RUN!' : '🌀 VIEW SHIFT! 2D SIDE-RUN!';
    viewShiftBanner.classList.remove('active');
    void viewShiftBanner.offsetWidth;
    viewShiftBanner.classList.add('active');
    if (switchViewMode._t) clearTimeout(switchViewMode._t);
    switchViewMode._t = setTimeout(() => { viewShiftBanner.classList.remove('active'); }, 2400);
  }
  if (viewShiftFlash) {
    viewShiftFlash.classList.remove('on');
    void viewShiftFlash.offsetWidth;
    viewShiftFlash.classList.add('on');
    if (switchViewMode._f) clearTimeout(switchViewMode._f);
    switchViewMode._f = setTimeout(() => viewShiftFlash.classList.remove('on'), 700);
  }
  if (stageEl) {
    stageEl.classList.remove('view-shift-zoom');
    void stageEl.offsetWidth;
    stageEl.classList.add('view-shift-zoom');
    if (switchViewMode._z) clearTimeout(switchViewMode._z);
    switchViewMode._z = setTimeout(() => stageEl.classList.remove('view-shift-zoom'), 700);
  }
  SFX.viewShift();
}

function clearZCanvas() {
  if (zrunCtx) zrunCtx.clearRect(0, 0, stageMetrics.w || 390, stageMetrics.h || 844);
  clearWeatherCanvas();
}

function resizeZCanvases() {
  const w = Math.max(1, stageMetrics.w || (stageEl ? stageEl.clientWidth : 390));
  const h = Math.max(1, stageMetrics.h || (stageEl ? stageEl.clientHeight : 844));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (zrunCanvas) {
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (zrunCanvas.width !== pw || zrunCanvas.height !== ph) { zrunCanvas.width = pw; zrunCanvas.height = ph; }
  }
  if (weatherCanvas) {
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (weatherCanvas.width !== pw || weatherCanvas.height !== ph) { weatherCanvas.width = pw; weatherCanvas.height = ph; }
  }
  zCanvasDpr = dpr;
  if (zrunCtx) zrunCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (weatherCtx) weatherCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ---------- Face palette sampling (for the back-view runner colors) ----------
function refreshZPalette() {
  if (!runnerFaceImg || !zrunPaletteCanvas) return;
  const sample = () => {
    try {
      const pctx = zrunPaletteCanvas.getContext('2d', { willReadFrequently: true });
      pctx.clearRect(0, 0, 32, 32);
      pctx.drawImage(runnerFaceImg, 0, 0, 32, 32);
      const d = pctx.getImageData(0, 0, 32, 32).data;
      let dr = 0, dg = 0, db = 0, dn = 0;
      let mr = 0, mg = 0, mb = 0, mn = 0;
      let br = 0, bg = 0, bb = 0, bn = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 95) { dr += r; dg += g; db += b; dn++; }
        else if (lum > 170) { br += r; bg += g; bb += b; bn++; }
        else { mr += r; mg += g; mb += b; mn++; }
      }
      if (dn > 12) zPalette.hair = `rgb(${Math.round(dr / dn)},${Math.round(dg / dn)},${Math.round(db / dn)})`;
      if (mn > 12) zPalette.jacket = `rgb(${Math.round(mr / mn)},${Math.round(mg / mn)},${Math.round(mb / mn)})`;
      if (bn > 12) {
        const r = br / bn, g = bg / bn, b = bb / bn;
        const spread = Math.max(r, g, b) - Math.min(r, g, b);
        zPalette.accent = (spread < 34 && (r + g + b) / 3 > 205) ? '#ffdd46' : `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
      }
      // cap = chosen-color blend (sampled accent + game yellow) for a vivid, readable back-view cap
      {
        const cr = Math.round(br && bn ? br / bn : 255), cg = Math.round(bg && bn ? bg / bn : 221), cb = Math.round(bb && bn ? bb / bn : 70);
        const mix = (a, b) => Math.round(a * 0.55 + b * 0.45);
        zPalette.cap = `rgb(${mix(cr, 255)},${mix(cg, 210)},${mix(cb, 63)})`;
      }
      zFaceReady = true;
    } catch (e) {
      // keep fallback palette
    }
  };
  if (runnerFaceImg.complete && runnerFaceImg.naturalWidth) sample();
  else runnerFaceImg.addEventListener('load', sample, { once: true });
}

// ---------- Phase 5 — side3d-1.0: 좌>>우 횡스크롤(2D) 모드 3D 렌더 브리지 (jr-zrun-three.js 모듈이 실제 렌더) ----------
// WebGL 불가·실패·컨텍스트 상실 시 false → 기존 flat DOM 2D가 그대로 보인다(배경 사진 + 지면 + 스티커 러너).
let side3dIdleRaf = null;
function renderSide3d(now) {
  const jrGL = (typeof window !== 'undefined') ? window.JoshuaRunGL : null;
  if (jrGL && typeof jrGL.isAvailable === 'function' && jrGL.isAvailable() && typeof jrGL.renderSide === 'function') {
    return jrGL.renderSide((typeof now === 'number' && now > 0) ? now : performance.now());
  }
  return false;
}
function stopSide3dIdle() {
  if (side3dIdleRaf) { cancelAnimationFrame(side3dIdleRaf); side3dIdleRaf = null; }
}
function startSide3dIdle() {
  stopSide3dIdle();
  const tick = () => {
    side3dIdleRaf = null;
    if (GameState.screen !== 'countdown') return; // playing → gameLoop(renderSide3d), 그 외 화면은 1프레임 갱신
    renderSide3d(performance.now());
    side3dIdleRaf = requestAnimationFrame(tick);
  };
  renderSide3d(performance.now());
  side3dIdleRaf = requestAnimationFrame(tick);
}
function onScreenChangeSide3d(name) {
  if (name === 'countdown') startSide3dIdle();
  else if (name === 'playing' || name === 'start') stopSide3dIdle();
  else if (name === 'paused' || name === 'gameover' || name === 'success') { stopSide3dIdle(); renderSide3d(performance.now()); }
}

// ---------- Z-axis projection helpers ----------
function zHorizonY() { return (stageMetrics.h || 844) * 0.32; }
function zBaseY() {
  const w = stageMetrics.w || 390, h = stageMetrics.h || 844;
  // landscape: lift the runner plane above the bottom touch controls
  return (h < w || h <= 500) ? Math.round(h * 0.77) : getGroundY();
}
function zRoadHalfW() {
  const w = stageMetrics.w || 390, h = stageMetrics.h || 844;
  return Math.min(w * 0.46, h * 0.80, 330);
}
function zLaneSpacing() { return zRoadHalfW() * 0.58; }
function zSpriteScale() { return Math.max(0.95, Math.min(1.45, zRoadHalfW() / 150)); }
function zProject(z) { return Z_CAM / Math.max(0.55, Z_CAM + z); }
function zZoom() {
  if (GameState.screen !== 'playing') return 1;
  let z = 1;
  if (GameState.turboActive) z += 0.045;
  if (boostTimer > 0) z += 0.055;
  return z;
}
function zPlayerScreenX() {
  return (stageMetrics.w || 390) * 0.5 + (laneX - 1) * zLaneSpacing();
}

function changeLane(dir) {
  if (GameState.screen !== 'playing' || GameState.viewMode !== 'z3d') return;
  const next = Math.max(0, Math.min(2, GameState.lane + dir));
  if (next === GameState.lane) return;
  GameState.lane = next;
  SFX.lane();
  const btn = dir < 0 ? btnZLeft : btnZRight;
  if (btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 110);
  }
}

// ---------- Z-axis spawners (reuse the fixed 322-node DOM pools; elements stay hidden) ----------
function zAcquireToken(lane, z, y, isStar) {
  const entry = acquireToken(isStar);
  entry.el.style.display = 'none';
  const ent = {
    type: isStar ? 'star' : 'coin', x: 0, y, z, prevZ: z, lane,
    w: entry.w, h: entry.h, el: entry.el, entry, collected: false, resolved: false, minGap: Infinity
  };
  entities.push(ent);
  return ent;
}

function zSpawnGuideArc(obs) {
  const base = obs.y + obs.h;
  const heights = [
    Math.min(150, base + 26), Math.min(156, base + 52), Math.min(162, base + 74),
    Math.min(156, base + 52), Math.min(150, base + 26)
  ];
  const dzs = [-5.2, -2.6, 0, 2.6, 5.2];
  for (let i = 0; i < 5; i++) {
    zAcquireToken(obs.lane, obs.z + dzs[i], heights[i], i === 2);
  }
}

function zSpawnObstacle() {
  const lane = Math.floor(Math.random() * 3);
  const kinds = ['cone', 'crate', 'walker', 'squirrel'];
  if (GameState.level >= 6) kinds.push('barrier', 'bomb');
  if (GameState.level >= 7) kinds.push('drone', 'bird');
  if (GameState.level >= 8) kinds.push('tallCrate');
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  for (let k = 0; k < entities.length; k++) {
    const e = entities[k];
    if (e.type === 'obs' && e.z > Z_FAR - 14 && Math.abs(e.lane - lane) < 0.5) return;
  }
  const entry = acquireObstacle(kind);
  entry.el.style.display = 'none';
  const aerial = kind === 'drone' || kind === 'bird';
  const y = aerial ? 70 + Math.random() * 24 : 0;
  const ent = {
    type: 'obs', kind, lane, z: Z_FAR, prevZ: Z_FAR, y, x: 0,
    w: entry.w, h: entry.h, el: entry.el, entry, passed: false, resolved: false, minGap: Infinity
  };
  entities.push(ent);
  if (!aerial && !goldRushActive) zSpawnGuideArc(ent);
}

function zSpawnCollectible() {
  const pattern = Math.floor(Math.random() * 3);
  const lane = Math.floor(Math.random() * 3);
  if (pattern === 0) {
    // ground coin line along one lane
    for (let i = 0; i < 5; i++) zAcquireToken(lane, Z_FAR - i * 3.2, 8, i === 2);
  } else if (pattern === 1) {
    // high airborne double-jump arc
    const hs = [62, 92, 116, 92, 62];
    for (let i = 0; i < 5; i++) zAcquireToken(lane, Z_FAR - i * 2.8, hs[i], i === 2 || i === 4);
  } else {
    // low/high zigzag line — jump rhythm
    const hs = [10, 46, 10, 46, 10];
    for (let i = 0; i < 5; i++) zAcquireToken(lane, Z_FAR - i * 3.0, hs[i], i === 2);
  }
}

function zSpawnGoldRushLine() {
  const lane = Math.floor(Math.random() * 3);
  const base = 58 + Math.floor(Math.random() * 3) * 20;
  for (let i = 0; i < 5; i++) {
    const h = Math.min(152, base + (i % 2 === 0 ? 0 : 12));
    zAcquireToken(lane, Z_FAR - i * 2.4, h, i === 2 || i === 4);
  }
}

function zSpawnPowerup() {
  const weighted = [
    ['magnet', 1.0], ['shield', 1.0], ['boost', 1.15],
    ['freeze', 1.0], ['bomb', 1.05], ['heart', 0.9]
  ];
  let total = 0;
  for (let i = 0; i < weighted.length; i++) total += weighted[i][1];
  let roll = Math.random() * total;
  let kind = 'magnet';
  for (let i = 0; i < weighted.length; i++) {
    roll -= weighted[i][1];
    if (roll <= 0) { kind = weighted[i][0]; break; }
  }
  const pool = pools.powerup[kind];
  if (!pool || pool.free.length === 0) return;
  const lane = Math.floor(Math.random() * 3);
  const airborne = Math.random() < 0.55; // jump-only rare airborne powerup
  const y = airborne ? 76 + Math.random() * 18 : 8 + Math.random() * 14;
  let useLane = lane;
  for (let attempt = 0; attempt < 3; attempt++) {
    const l = (lane + attempt) % 3;
    let blocked = false;
    for (let k = 0; k < entities.length; k++) {
      const e = entities[k];
      if (e.type === 'obs' && e.z > Z_FAR - 18 && Math.abs(e.lane - l) < 0.5) { blocked = true; break; }
    }
    if (!blocked) { useLane = l; break; }
  }
  const entry = acquirePowerup(kind);
  entry.el.style.display = 'none';
  entities.push({
    type: 'powerup', kind, lane: useLane, z: Z_FAR - 6, prevZ: Z_FAR - 6, y, x: 0,
    w: entry.w, h: entry.h, el: entry.el, entry, airborne, collected: false, resolved: false
  });
}

// ---------- Z-axis update & collisions ----------
function updateZ3d(dt, speed, now) {
  const w = stageMetrics.w || 390;
  const cx = w * 0.5;
  const groundY = zBaseY();
  const spacing = zLaneSpacing();

  laneX += (GameState.lane - laneX) * Math.min(1, dt * 13);
  if (Math.abs(laneX - GameState.lane) < 0.002) laneX = GameState.lane;
  GameState.laneX = laneX;

  // Spawners
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    if (goldRushActive) {
      spawnTimer = 0.5;
    } else {
      zSpawnObstacle();
      const minGap = Math.max(0.70, 1.32 - (GameState.level - 6) * 0.08);
      spawnTimer = minGap + Math.random() * 0.55;
    }
  }
  if (goldRushActive) {
    goldRushSpawnTimer -= dt;
    if (goldRushSpawnTimer <= 0) {
      zSpawnGoldRushLine();
      goldRushSpawnTimer = 0.5;
    }
    if (itemTimer < 0.45) itemTimer = 0.45;
  } else {
    itemTimer -= dt * (GameState.turboActive ? 1.15 : 1);
    if (itemTimer <= 0) {
      zSpawnCollectible();
      itemTimer = 0.78 + Math.random() * 0.36;
    }
  }
  powerupTimer -= dt;
  if (powerupTimer <= 0) {
    zSpawnPowerup();
    powerupTimer = 9 + Math.random() * 4;
  }

  const zMove = speed * Z_SPEED_FACTOR * dt;
  const mult = GameState.turboActive ? 2 : 1;
  const tNow = I18N[GameState.lang];
  const magnetOn = magnetTimer > 0;
  const rx = zPlayerScreenX();
  const zoom = zZoom();

  for (let i = entities.length - 1; i >= 0; i--) {
    const ent = entities[i];
    ent.prevZ = ent.z;

    if (magnetOn && (ent.type === 'coin' || ent.type === 'star') && !ent.collected && ent.z < 46) {
      const f = Math.min(1, dt * (5 + (1 - Math.max(0, ent.z) / 46) * 12));
      ent.lane += (laneX - ent.lane) * f;
      ent.y += (runnerY + RUNNER_H * 0.5 - ent.y) * f;
    }
    ent.z -= zMove;
    const pNow = zProject(ent.z);
    ent.x = cx + (ent.lane - 1) * spacing * pNow * zoom;

    if (!ent.resolved && ent.prevZ > Z_PLANE && ent.z <= Z_PLANE) {
      ent.resolved = true;
      const laneHit = Math.abs(laneX - ent.lane) < Z_HIT_LANE;
      const rBot = runnerY + 2;
      const rTop = runnerY + RUNNER_H - 4;
      if (ent.type === 'obs') {
        const eBot = ent.y;
        const eTop = ent.y + ent.h;
        const vOverlap = rTop > eBot && rBot < eTop;
        // Stomp in 3D: descending with feet in the obstacle's top band (before edge-band overlap check)
        if (laneHit && runnerVy < 0 && runnerY <= eTop + 26 && runnerY >= eTop - 36) {
          triggerStomp(ent, groundY, rx);
          entities.splice(i, 1);
          continue;
        }
        if (laneHit && vOverlap) {
          if (GameState.turboActive || boostTimer > 0) {
            // Smash in 3D: Turbo/Boost dash
            triggerSmash(ent, groundY, rx);
            entities.splice(i, 1);
            continue;
          }
          if (invulnTimer <= 0) {
            const over = handleObstacleHit();
            if (over) return true;
            continue;
          }
        }
        // cleared (jump / lane-dodge / invulnerable pass)
        const pts = 10 * mult;
        GameState.score += pts;
        GameState.combo += 1;
        if (GameState.combo > GameState.bestCombo) GameState.bestCombo = GameState.combo;
        addTurbo(12);
        SFX.clear();
        let gap = 0;
        if (laneHit) {
          if (rBot >= eTop) gap = rBot - eTop;
          else if (rTop <= eBot) gap = eBot - rTop;
        }
        const isNearMiss = laneHit && gap > 0 && gap <= 22 && invulnTimer <= 0;
        if (isNearMiss) {
          GameState.nearMissCount += 1;
          GameState.score += 150;
          addTurbo(18);
          SFX.nearMiss();
          showFloatPop(rx, groundY - RUNNER_H - runnerY - 16, 'NEAR MISS! +150', '#FFC400');
        } else {
          showFloatPop(ent.x, groundY - ent.y - ent.h - 10, `+${pts}`, '#75F94C');
        }
        ent.passed = true;
        updateHudScore();
      } else if (ent.type === 'powerup') {
        const eBot = ent.y - 10;
        const eTop = ent.y + ent.h + 10;
        const vOverlap = rTop > eBot && rBot < eTop;
        if (laneHit && vOverlap) {
          const gh = groundY - ent.y - ent.h;
          let clearedByBomb = 0;
          if (ent.kind === 'magnet') {
            magnetTimer = 6.0;
            GameState.magnetTimer = magnetTimer;
            SFX.magnet();
            showFloatPop(ent.x, gh - 8, tNow.magnetPop, '#53b5f9');
            spawnSparkBurst(ent.x, groundY - ent.y - ent.h * 0.5, '#53b5f9');
          } else if (ent.kind === 'shield') {
            GameState.shieldActive = true;
            updateShieldUI();
            SFX.shield();
            showFloatPop(ent.x, gh - 8, tNow.shieldPop, '#2df0c8');
            spawnSparkBurst(ent.x, groundY - ent.y - ent.h * 0.5, '#2df0c8');
          } else if (ent.kind === 'boost') {
            activateBoost(ent.x, groundY, ent.h);
          } else if (ent.kind === 'freeze') {
            activateFreeze(ent.x, groundY, ent.h);
          } else if (ent.kind === 'bomb') {
            releasePowerup(ent);
            entities.splice(i, 1);
            clearedByBomb = detonateBomb(ent.x, groundY, ent.h, i);
            i -= clearedByBomb;
            continue;
          } else if (ent.kind === 'heart') {
            healHeart(ent.x, groundY, ent.h);
          }
          releasePowerup(ent);
          entities.splice(i, 1);
          if (clearedByBomb) i -= clearedByBomb;
          continue;
        }
      } else if (!ent.collected) {
        // coin / star — ground lines & (double-)jump airborne arcs
        const eBot = ent.y - 10;
        const eTop = ent.y + ent.h + 10;
        const vOverlap = rTop > eBot && rBot < eTop;
        if (laneHit && vOverlap) {
          ent.collected = true;
          const nowMs = performance.now();
          if (nowMs - lastCollectTime < 850) coinStreak = Math.min(STREAK_PITCHES.length - 1, coinStreak + 1);
          else coinStreak = 0;
          lastCollectTime = nowMs;
          const pitch = STREAK_PITCHES[coinStreak];
          const basePts = ent.type === 'star' ? 100 : 30;
          const pts = basePts * mult;
          GameState.score += pts;
          if (ent.type === 'star') {
            GameState.stars += 1;
            addTurbo(24);
            SFX.star(pitch);
            spawnSparkBurst(ent.x, groundY - ent.y - ent.h * 0.5, '#75F94C');
          } else {
            GameState.coins += 1;
            addTurbo(12);
            SFX.coin(pitch);
            spawnSparkBurst(ent.x, groundY - ent.y - ent.h * 0.5, '#FFDD46');
          }
          updateHudScore();
          showFloatPop(ent.x, groundY - ent.y - ent.h - 8, `+${pts}`, ent.type === 'star' ? '#75F94C' : '#FFDD46');
          releaseToken(ent);
          entities.splice(i, 1);
          continue;
        }
      }
    }

    if (ent.z < Z_BEHIND) {
      if (ent.type === 'obs') releaseObstacle(ent);
      else if (ent.type === 'powerup') releasePowerup(ent);
      else releaseToken(ent);
      entities.splice(i, 1);
    }
  }

  zRoadDist = (zRoadDist + zMove) % 100000;
  renderZ3d(now);
  return false;
}

// ---------- Z-axis canvas drawing helpers ----------
function zRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function zDrawStar(ctx, cx0, cy0, R, rot, fill, stroke, lw) {
  ctx.save();
  ctx.translate(cx0, cy0);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? R : R * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function zDrawEntity(ctx, ent, pal, now, hY, bY, cx, spacing, zoom) {
  const p = zProject(ent.z) * zoom;
  if (p <= 0.012) return;
  // soft fade-in at spawn distance so far entities appear smoothly instead of popping
  const fadeIn = Math.max(0, Math.min(1, (Z_FAR + 6 - ent.z) / 14));
  ctx.save();
  ctx.globalAlpha = fadeIn;
  const gy = hY + (bY - hY) * p;
  const sx = cx + (ent.lane - 1) * spacing * p;
  const ss = p * zSpriteScale();
  const bottom = gy - ent.y * ss;
  const t = now * 0.001;

  // ground shadow (shrinks for airborne entities)
  const airShrink = ent.y > 10 ? Math.max(0.35, 1 - ent.y / 170) : 1;
  ctx.save();
  ctx.globalAlpha = 0.3 * airShrink * Math.min(1, p * 2.2);
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(sx, gy, ent.w * 0.42 * ss * airShrink, Math.max(1.5, 5 * ss * airShrink), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const lw = Math.max(1.1, 2.4 * ss);
  if (ent.type === 'coin') {
    const R = 12 * ss;
    const spin = 0.42 + 0.58 * Math.abs(Math.cos(t * 5 + ent.z * 0.6));
    ctx.save();
    ctx.translate(sx, bottom - ent.h * 0.5 * ss);
    ctx.scale(spin, 1);
    const g = ctx.createRadialGradient(-R * 0.3, -R * 0.3, 1, 0, 0, R);
    g.addColorStop(0, '#fff3a8');
    g.addColorStop(0.6, '#ffc400');
    g.addColorStop(1, '#d98a00');
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = '#000';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.55, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1, 1.5 * ss);
    ctx.strokeStyle = 'rgba(120,70,0,0.55)';
    ctx.stroke();
    ctx.restore();
  } else if (ent.type === 'star') {
    const R = (14 + Math.sin(t * 5 + ent.z) * 1.2) * ss;
    ctx.save();
    ctx.shadowColor = '#ffdd46';
    ctx.shadowBlur = 12 * ss;
    zDrawStar(ctx, sx, bottom - ent.h * 0.5 * ss, R, Math.sin(t * 3 + ent.z) * 0.2, '#ffdd46', '#000', lw);
    ctx.restore();
  } else if (ent.type === 'powerup') {
    const R = 16 * ss;
    const cyP = bottom - ent.h * 0.5 * ss + Math.sin(t * 4 + ent.z) * 2.2 * ss;
    const cols = { magnet: '#53b5f9', shield: '#2df0c8', boost: '#ffc400', freeze: '#7fe3ff', bomb: '#ff9f43', heart: '#ff6b95' };
    const base = cols[ent.kind] || '#ffc400';
    if (ent.y > 30) {
      // airborne jump-only powerup: pulsing dashed halo + light beam
      const pulse = 0.5 + 0.5 * Math.sin(t * 6 + ent.z);
      ctx.save();
      ctx.globalAlpha = 0.6 + pulse * 0.3;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.1, 2 * ss);
      ctx.setLineDash([5 * ss, 4 * ss]);
      ctx.beginPath();
      ctx.arc(sx, cyP, R * 1.45 + pulse * 2 * ss, t * 1.5, t * 1.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.2 + pulse * 0.1;
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(sx - R * 0.78, cyP + R);
      ctx.lineTo(sx + R * 0.78, cyP + R);
      ctx.lineTo(sx + R * 0.5, gy);
      ctx.lineTo(sx - R * 0.5, gy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const pg = ctx.createRadialGradient(sx - R * 0.35, cyP - R * 0.35, 1, sx, cyP, R);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.45, base);
    pg.addColorStop(1, base);
    ctx.beginPath();
    ctx.arc(sx, cyP, R, 0, Math.PI * 2);
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = '#000';
    ctx.stroke();
    ctx.font = `${Math.round(18 * ss)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(POWERUP_DEFS[ent.kind] ? POWERUP_DEFS[ent.kind].emoji : '⭐', sx, cyP + 1);
  } else if (ent.type === 'obs') {
    const wD = ent.w * ss;
    const hD = ent.h * ss;
    const left = sx - wD / 2;
    ctx.lineWidth = lw;
    ctx.strokeStyle = '#000';
    ctx.lineJoin = 'round';
    switch (ent.kind) {
      case 'cone': {
        ctx.beginPath();
        ctx.moveTo(sx, bottom - hD);
        ctx.lineTo(sx + wD * 0.5, bottom);
        ctx.lineTo(sx - wD * 0.5, bottom);
        ctx.closePath();
        ctx.fillStyle = '#ff7b1c';
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(left + wD * 0.24, bottom - hD * 0.62, wD * 0.52, Math.max(2, hD * 0.16));
        ctx.fillStyle = '#c94e00';
        ctx.fillRect(left - wD * 0.06, bottom - Math.max(2, 4 * ss), wD * 1.12, Math.max(2, 4 * ss));
        break;
      }
      case 'barrier': {
        ctx.fillStyle = '#ffdd46';
        zRoundRect(ctx, left, bottom - hD * 0.74, wD, hD * 0.42, 4 * ss);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#000';
        for (let k = 0; k < 3; k++) ctx.fillRect(left + wD * (0.12 + k * 0.3), bottom - hD * 0.69, wD * 0.12, hD * 0.32);
        ctx.fillStyle = '#9aa3b5';
        ctx.fillRect(left + wD * 0.1, bottom - hD * 0.34, wD * 0.12, hD * 0.34);
        ctx.fillRect(left + wD * 0.78, bottom - hD * 0.34, wD * 0.12, hD * 0.34);
        break;
      }
      case 'crate':
      case 'tallCrate': {
        ctx.fillStyle = '#c98a4b';
        zRoundRect(ctx, left, bottom - hD, wD, hD, 3 * ss);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#8a5626';
        ctx.lineWidth = Math.max(1, 2 * ss);
        ctx.beginPath();
        ctx.moveTo(left + 2, bottom - hD + 2);
        ctx.lineTo(left + wD - 2, bottom - 2);
        ctx.moveTo(left + wD - 2, bottom - hD + 2);
        ctx.lineTo(left + 2, bottom - 2);
        ctx.stroke();
        break;
      }
      case 'squirrel': {
        ctx.fillStyle = '#c96b2b';
        ctx.beginPath();
        ctx.ellipse(sx, bottom - hD * 0.4, wD * 0.42, hD * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0823d';
        ctx.beginPath();
        ctx.ellipse(sx + wD * 0.36, bottom - hD * 0.55, wD * 0.28, hD * 0.45, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(sx - wD * 0.1, bottom - hD * 0.55, Math.max(1, 1.6 * ss), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'walker': {
        ctx.fillStyle = '#5f9e4a';
        zRoundRect(ctx, left + wD * 0.16, bottom - hD * 0.62, wD * 0.68, hD * 0.62, 4 * ss);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx, bottom - hD * 0.78, wD * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff3b3b';
        ctx.beginPath();
        ctx.arc(sx - wD * 0.16, bottom - hD * 0.82, Math.max(1, 2.2 * ss), 0, Math.PI * 2);
        ctx.arc(sx + wD * 0.16, bottom - hD * 0.82, Math.max(1, 2.2 * ss), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = Math.max(1, 1.6 * ss);
        ctx.beginPath();
        ctx.moveTo(sx - wD * 0.18, bottom - hD * 0.66);
        ctx.lineTo(sx + wD * 0.18, bottom - hD * 0.66);
        ctx.stroke();
        ctx.strokeStyle = '#3f7a2e';
        ctx.lineWidth = Math.max(2, 4 * ss);
        ctx.beginPath();
        ctx.moveTo(left + wD * 0.14, bottom - hD * 0.5);
        ctx.lineTo(left - wD * 0.18, bottom - hD * 0.58);
        ctx.moveTo(left + wD * 0.86, bottom - hD * 0.5);
        ctx.lineTo(left + wD * 1.18, bottom - hD * 0.58);
        ctx.stroke();
        break;
      }
      case 'bomb': {
        ctx.fillStyle = '#1b1b2b';
        ctx.beginPath();
        ctx.arc(sx, bottom - hD * 0.42, wD * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#c98a4b';
        ctx.lineWidth = Math.max(1.2, 2.2 * ss);
        ctx.beginPath();
        ctx.moveTo(sx + wD * 0.15, bottom - hD * 0.82);
        ctx.quadraticCurveTo(sx + wD * 0.4, bottom - hD * 1.0, sx + wD * 0.28, bottom - hD * 1.05);
        ctx.stroke();
        ctx.fillStyle = (Math.sin(t * 12) > 0) ? '#ffdd46' : '#ff6b1c';
        ctx.beginPath();
        ctx.arc(sx + wD * 0.28, bottom - hD * 1.06, Math.max(1.5, 3 * ss), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'drone': {
        ctx.fillStyle = '#9aa8c7';
        zRoundRect(ctx, left + wD * 0.15, bottom - hD * 0.72, wD * 0.7, hD * 0.46, 5 * ss);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff3b3b';
        ctx.beginPath();
        ctx.arc(sx, bottom - hD * 0.5, Math.max(1.5, 2.6 * ss), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#333';
        ctx.lineWidth = Math.max(1.2, 2 * ss);
        const rot = Math.sin(t * 30) * 0.5 + 1;
        ctx.beginPath();
        ctx.moveTo(left, bottom - hD * 0.78);
        ctx.lineTo(left + wD * 0.36, bottom - hD * 0.78);
        ctx.moveTo(left + wD * 0.64, bottom - hD * 0.78);
        ctx.lineTo(left + wD, bottom - hD * 0.78);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(left + wD * 0.16, bottom - hD * 0.82, wD * 0.2 * rot, Math.max(1, 2 * ss), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(left + wD * 0.84, bottom - hD * 0.82, wD * 0.2 * rot, Math.max(1, 2 * ss), 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'bird': {
        const flap = Math.sin(t * 14) * 0.6;
        ctx.fillStyle = '#4a6cf7';
        ctx.beginPath();
        ctx.ellipse(sx, bottom - hD * 0.5, wD * 0.32, hD * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7f9bff';
        ctx.beginPath();
        ctx.moveTo(sx - wD * 0.1, bottom - hD * 0.55);
        ctx.lineTo(sx - wD * 0.62, bottom - hD * (0.55 + 0.35 * flap));
        ctx.lineTo(sx - wD * 0.06, bottom - hD * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx + wD * 0.1, bottom - hD * 0.55);
        ctx.lineTo(sx + wD * 0.62, bottom - hD * (0.55 + 0.35 * flap));
        ctx.lineTo(sx + wD * 0.06, bottom - hD * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffdd46';
        ctx.beginPath();
        ctx.moveTo(sx + wD * 0.3, bottom - hD * 0.52);
        ctx.lineTo(sx + wD * 0.5, bottom - hD * 0.46);
        ctx.lineTo(sx + wD * 0.3, bottom - hD * 0.42);
        ctx.closePath();
        ctx.fill();
        break;
      }
      default: {
        ctx.fillStyle = '#c98a4b';
        zRoundRect(ctx, left, bottom - hD, wD, hD, 3 * ss);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function zDrawZombies(ctx, pal, now, cx, w, h, hY, bY, spacing, zoom) {
  if (GameState.screen !== 'playing' && GameState.screen !== 'paused' && GameState.screen !== 'countdown') return;
  const p = Math.max(0, Math.min(1, (55 - zombieDistance) / 55));
  if (p <= 0.002) return;
  const rx = cx + (laneX - 1) * spacing * zoom;
  const baseY = hY + (bY - hY) * zoom;
  const frozen = freezeTimer > 0;
  const phase = zombiePhase;
  for (let i = 0; i < 4; i++) {
    const lag = i * 0.085;
    const pi = Math.max(0, Math.min(1, (p - lag) / (1 - lag)));
    if (pi <= 0.002) continue;
    const bx = -52 + pi * (rx - 18 + 52) - i * 8;
    const bob = frozen ? 0 : Math.abs(Math.sin(phase + i * 1.37)) * 3.6;
    const by = baseY + 18 + i * 3 - bob;
    const sc = (0.95 + i * 0.04) * Math.max(0.8, Math.min(1.15, w / 390));
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = frozen ? '#7fd0e8' : '#5a9a46';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2.2;
    zRoundRect(ctx, -10, -30, 20, 30, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -38, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = frozen ? '#bfefff' : '#ff3b3b';
    ctx.beginPath();
    ctx.arc(3, -40, 2.2, 0, Math.PI * 2);
    ctx.arc(7.5, -40, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(1, -34);
    ctx.lineTo(8, -34);
    ctx.stroke();
    ctx.strokeStyle = frozen ? '#7fd0e8' : '#4b8738';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, -22);
    ctx.lineTo(22 + (frozen ? 0 : Math.sin(phase * 0.5 + i) * 2), -24);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -17);
    ctx.lineTo(20, -15);
    ctx.stroke();
    ctx.strokeStyle = '#2f3f68';
    ctx.lineWidth = 4;
    const lg = frozen ? 0 : Math.sin(phase * 0.9 + i) * 3;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(-4 + lg, 4);
    ctx.moveTo(4, 0);
    ctx.lineTo(4 - lg, 4);
    ctx.stroke();
    if (frozen) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#bfefff';
      zRoundRect(ctx, -12, -49, 26, 52, 6);
      ctx.fill();
    }
    ctx.restore();
  }
}

function zDrawPlayer(ctx, pal, now, hY, bY, cx, spacing, zoom) {
  const ss = zSpriteScale();
  const sx = cx + (laneX - 1) * spacing * zoom;
  const groundScreenY = hY + (bY - hY) * zoom;
  const feetY = groundScreenY - runnerY * zoom;
  const t = now * 0.001;

  // ground shadow that shrinks as the player jumps
  const shrink = Math.max(0.32, 1 - runnerY / 170);
  ctx.save();
  ctx.globalAlpha = 0.42 * shrink;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(sx, groundScreenY, 21 * ss * shrink, 7 * ss * shrink, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  let alpha = 1;
  if (invulnTimer > 0 && boostTimer <= 0 && !GameState.turboActive) alpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 22));
  const airborne = runnerY > 1;
  const stride = airborne ? 0.45 : Math.sin(bobPhase) * 0.85;
  const tilt = Math.max(-0.32, Math.min(0.32, (GameState.lane - laneX) * -0.22));
  const pants = '#2f3f68';
  const skin = '#ffd7b0';
  const lw = 2.4;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(sx, feetY);
  ctx.rotate(tilt);
  ctx.scale(ss, ss);
  ctx.lineJoin = 'round';

  // Turbo / Boost flame streaks
  if ((GameState.turboActive || boostTimer > 0) && GameState.screen === 'playing') {
    ctx.save();
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 3; i++) {
      const fx = (i - 1) * 10;
      const len = 16 + Math.sin(t * 26 + i * 1.7) * 6;
      ctx.fillStyle = i === 1 ? 'rgba(255,221,70,0.85)' : 'rgba(83,181,249,0.8)';
      ctx.beginPath();
      ctx.moveTo(fx - 4, -14);
      ctx.lineTo(fx + 4, -14);
      ctx.lineTo(fx, -14 + len + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Legs (animated running stride)
  const legH = airborne ? 17 : 22;
  ctx.save();
  ctx.translate(-6, -24);
  ctx.rotate(stride * 0.6);
  ctx.fillStyle = pants;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = lw;
  zRoundRect(ctx, -3.5, 0, 7, legH, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  zRoundRect(ctx, -4, legH - 5, 8, 5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(6, -24);
  ctx.rotate(-stride * 0.6);
  ctx.fillStyle = pants;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = lw;
  zRoundRect(ctx, -3.5, 0, 7, legH, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  zRoundRect(ctx, -4, legH - 5, 8, 5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Arms (opposite swing)
  ctx.save();
  ctx.translate(-11, -42);
  ctx.rotate(-stride * 0.75);
  ctx.fillStyle = zPalette.jacket;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = lw;
  zRoundRect(ctx, -3.2, 0, 6.4, 17, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 18, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(11, -42);
  ctx.rotate(stride * 0.75);
  ctx.fillStyle = zPalette.jacket;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = lw;
  zRoundRect(ctx, -3.2, 0, 6.4, 17, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 18, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso — back view jacket in the runner's sampled colors
  ctx.fillStyle = zPalette.jacket;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = lw;
  zRoundRect(ctx, -13, -45, 26, 24, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffdd46';
  ctx.fillRect(-11, -29, 22, 3.2);

  // Face emblem on the jacket back (the runner's own face)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -36, 6.2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();
  if (zFaceReady && runnerFaceImg) {
    try { ctx.drawImage(runnerFaceImg, -8, -44, 16, 16); } catch (e) { /* ignore */ }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, -36, 6.2, 0, Math.PI * 2);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#000';
  ctx.stroke();

  // Head — back view: hair + cap in the chosen face/hat colors
  ctx.fillStyle = skin;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(-13.5, -55, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(13.5, -55, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = zPalette.hair;
  ctx.beginPath();
  ctx.arc(0, -56, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -52, 7, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // Cap dome (back view) in the blended chosen-face / hat color
  ctx.fillStyle = zPalette.cap;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(0, -58, 14, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, -58);
  ctx.quadraticCurveTo(0, -64, 14, -58);
  ctx.stroke();
  // back adjustment strap + notch (shows hair through the cap opening)
  ctx.fillStyle = zPalette.hair;
  ctx.beginPath();
  ctx.ellipse(0, -57, 6.5, 3.4, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8, -56.5);
  ctx.lineTo(8, -56.5);
  ctx.stroke();
  ctx.fillStyle = zPalette.accent;
  ctx.fillRect(-2.4, -58.5, 4.8, 3);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  ctx.strokeRect(-2.4, -58.5, 4.8, 3);
  // hair tufts at the nape
  ctx.fillStyle = zPalette.hair;
  ctx.beginPath();
  ctx.moveTo(-8, -45);
  ctx.lineTo(-10, -40);
  ctx.lineTo(-4, -44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -45);
  ctx.lineTo(10, -40);
  ctx.lineTo(4, -44);
  ctx.closePath();
  ctx.fill();

  // Shield bubble
  if (GameState.shieldActive) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = '#2df0c8';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = '#2df0c8';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, -32, 34 + Math.sin(t * 6) * 1.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Turbo / combo fever ground ring
  if (GameState.screen === 'playing' && (GameState.turboActive || GameState.combo >= 8 || boostTimer > 0)) {
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 18);
    ctx.strokeStyle = boostTimer > 0 ? '#53b5f9' : '#ffdd46';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 24, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function renderZ3d(now) {
  // Phase 1 — Three.js WebGL path. Falls through to the Canvas 2D renderer below when WebGL is unavailable,
  // the context is lost, or a frame throws (automatic fallback → zero black screen).
  const jrGL = (typeof window !== 'undefined') ? window.JoshuaRunGL : null;
  if (jrGL && typeof jrGL.isAvailable === 'function' && jrGL.isAvailable() && typeof jrGL.renderFrame === 'function') {
    if (jrGL.renderFrame(now)) return;
  }
  if (!zrunCtx || !zrunCanvas) return;
  const w = stageMetrics.w || 390;
  const h = stageMetrics.h || 844;
  if (w <= 0 || h <= 0) return;
  const ctx = zrunCtx;
  const nowMs = now || performance.now();
  const t = nowMs * 0.001;
  const pal = ENV_PALETTES[GameState.biomeEnv] || ENV_PALETTES.day;
  const zoom = zZoom();
  const hY = h * 0.32;
  const bY = zBaseY();
  const cx = w / 2;
  const roadHalf = Math.min(w * 0.46, h * 0.80, 330);
  const spacing = roadHalf * 0.58;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Sky gradient
  const skyG = ctx.createLinearGradient(0, 0, 0, hY + 10);
  skyG.addColorStop(0, pal.skyTop);
  skyG.addColorStop(0.6, pal.skyMid);
  skyG.addColorStop(1, pal.skyBot);
  ctx.fillStyle = skyG;
  ctx.fillRect(0, 0, w, hY + 10);

  // Ground base
  const gndG = ctx.createLinearGradient(0, hY, 0, h);
  gndG.addColorStop(0, pal.groundTop);
  gndG.addColorStop(1, pal.groundBot);
  ctx.fillStyle = gndG;
  ctx.fillRect(0, hY, w, h - hY);
  // soft horizon glow line
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = pal.skyBot;
  ctx.fillRect(0, hY - 3, w, 5);
  ctx.restore();

  // Environment accents
  const env = GameState.biomeEnv;
  if (env === 'day') {
    const sunX = w * 0.8, sunY = h * 0.13;
    const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 70);
    sg.addColorStop(0, 'rgba(255,252,200,0.98)');
    sg.addColorStop(0.35, 'rgba(255,235,120,0.55)');
    sg.addColorStop(1, 'rgba(255,235,120,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.cloud;
    for (let i = 0; i < 3; i++) {
      const cw = 54 + i * 16;
      const x = ((t * (5 + i * 2) + i * 190) % (w + cw * 2)) - cw;
      const y = h * (0.11 + i * 0.05);
      ctx.beginPath();
      ctx.ellipse(x, y, cw * 0.5, 11 + i * 2, 0, 0, Math.PI * 2);
      ctx.ellipse(x - cw * 0.22, y - 6, cw * 0.3, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(x + cw * 0.2, y - 4, cw * 0.28, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (env === 'night') {
    for (let i = 0; i < 34; i++) {
      const sx = ((i * 73 + 13) % 97) / 97 * w;
      const sy = ((i * 37 + 7) % 89) / 89 * hY * 0.92;
      const tw = 0.4 + 0.5 * Math.abs(Math.sin(t * 1.8 + i * 1.3));
      ctx.fillStyle = `rgba(235,242,255,${tw.toFixed(2)})`;
      const r = 1 + (i % 3) * 0.5;
      ctx.fillRect(sx, sy, r * 1.6, r * 1.6);
    }
    const mx = w * 0.82, my = h * 0.12;
    ctx.fillStyle = '#f5f8ff';
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.skyTop;
    ctx.beginPath();
    ctx.arc(mx + 9, my - 5, 19, 0, Math.PI * 2);
    ctx.fill();
  } else if (env === 'desert') {
    const sunX = w * 0.26, sunY = hY - h * 0.03;
    const sg = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 110);
    sg.addColorStop(0, 'rgba(255,250,210,0.98)');
    sg.addColorStop(0.4, 'rgba(255,200,110,0.6)');
    sg.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(205,130,58,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.28, hY + 8, w * 0.42, 34, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,108,45,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx + w * 0.32, hY + 10, w * 0.46, 40, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5f7d3a';
    const cacti = [[w * 0.1, hY + 30, 16], [w * 0.9, hY + 26, 13]];
    for (let i = 0; i < cacti.length; i++) {
      const cx0 = cacti[i][0], cy0 = cacti[i][1], hh = cacti[i][2];
      ctx.fillRect(cx0 - 3, cy0 - hh, 6, hh);
      ctx.fillRect(cx0 - 9, cy0 - hh * 0.6, 5, 4);
      ctx.fillRect(cx0 - 9, cy0 - hh * 0.6 - 6, 4, 10);
    }
  } else if (env === 'winter') {
    const sunX = w * 0.8, sunY = h * 0.14;
    const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 60);
    sg.addColorStop(0, 'rgba(255,255,255,0.95)');
    sg.addColorStop(0.5, 'rgba(215,240,255,0.5)');
    sg.addColorStop(1, 'rgba(215,240,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 60, 0, Math.PI * 2);
    ctx.fill();
    const mt = [[w * 0.16, 70, 110], [w * 0.4, 56, 86], [w * 0.68, 64, 100]];
    for (let i = 0; i < mt.length; i++) {
      const mx = mt[i][0], mh2 = mt[i][1], mw = mt[i][2];
      ctx.fillStyle = '#c7e3f7';
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.5, hY + 6);
      ctx.lineTo(mx, hY - mh2);
      ctx.lineTo(mx + mw * 0.5, hY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(mx, hY - mh2);
      ctx.lineTo(mx + mw * 0.2, hY - mh2 * 0.6);
      ctx.lineTo(mx + mw * 0.06, hY - mh2 * 0.66);
      ctx.lineTo(mx - mw * 0.05, hY - mh2 * 0.56);
      ctx.lineTo(mx - mw * 0.16, hY - mh2 * 0.64);
      ctx.closePath();
      ctx.fill();
    }
  }

  // === PERSPECTIVE 3-LANE ROAD ===
  const bottomHalf = roadHalf * ((h - hY) / (bY - hY));
  const roadG = ctx.createLinearGradient(0, hY, 0, h);
  roadG.addColorStop(0, pal.roadB);
  roadG.addColorStop(1, pal.roadA);
  ctx.beginPath();
  ctx.moveTo(cx - roadHalf * 0.015, hY + 2);
  ctx.lineTo(cx + roadHalf * 0.015, hY + 2);
  ctx.lineTo(cx + bottomHalf, h);
  ctx.lineTo(cx - bottomHalf, h);
  ctx.closePath();
  ctx.fillStyle = roadG;
  ctx.fill();

  // animated road bands rushing toward camera
  const seg = 4;
  const off = zRoadDist % seg;
  for (let i = 0; i < 30; i++) {
    const zn = -Z_CAM + 0.9 + i * seg - off;
    const zf = zn + seg;
    if (zf <= -Z_CAM + 0.9) continue;
    const pn = Math.min(2.0, zProject(zn) * zoom);
    const pf = Math.min(2.0, zProject(zf) * zoom);
    const yN = hY + (bY - hY) * pn;
    const yF = hY + (bY - hY) * pf;
    const bandIdx = Math.floor((zn + zRoadDist) / seg) & 1;
    if (!bandIdx) continue;
    ctx.beginPath();
    ctx.moveTo(cx - roadHalf * pf, Math.max(hY + 1, yF));
    ctx.lineTo(cx + roadHalf * pf, Math.max(hY + 1, yF));
    ctx.lineTo(cx + roadHalf * pn, yN);
    ctx.lineTo(cx - roadHalf * pn, yN);
    ctx.closePath();
    ctx.fillStyle = `rgba(0,0,0,${pal.bandAlpha + 0.04})`;
    ctx.fill();
  }

  // lane dividers (animated dashes)
  ctx.save();
  ctx.strokeStyle = pal.stripe;
  ctx.shadowColor = pal.rail;
  ctx.shadowBlur = 8;
  for (let e = 0; e < 2; e++) {
    const edge = e === 0 ? -0.5 : 0.5;
    for (let j = 0; j < 16; j++) {
      let z1 = j * 8 + 1 - (zRoadDist % 8);
      let z2 = z1 + 4.2;
      if (z2 <= -Z_CAM + 1.0) continue;
      if (z1 < -Z_CAM + 1.0) z1 = -Z_CAM + 1.0;
      if (z1 > 96) continue;
      if (z2 > 98) z2 = 98;
      const p1 = Math.min(1.8, zProject(z1) * zoom);
      const p2 = zProject(z2) * zoom;
      if (p2 < 0.03) continue;
      const y1 = hY + (bY - hY) * p1;
      const y2 = hY + (bY - hY) * p2;
      ctx.lineWidth = Math.max(1, 5 * p1);
      ctx.beginPath();
      ctx.moveTo(cx + edge * spacing * p1, y1);
      ctx.lineTo(cx + edge * spacing * p2, y2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // neon side rails + posts
  for (let s = 0; s < 2; s++) {
    const side = s === 0 ? -1 : 1;
    const edgeLane = side * (roadHalf / spacing);
    ctx.save();
    ctx.strokeStyle = pal.rail;
    ctx.lineWidth = 3.4;
    ctx.shadowColor = pal.rail;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(cx + edgeLane * spacing * 0.02, hY + 2);
    ctx.lineTo(cx + side * bottomHalf, h);
    ctx.stroke();
    ctx.strokeStyle = pal.rail2;
    ctx.lineWidth = 1.4;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(cx + edgeLane * spacing * 0.02, hY + 2);
    ctx.lineTo(cx + side * bottomHalf, h);
    ctx.stroke();
    ctx.restore();
    for (let j = 0; j < 13; j++) {
      const z = j * 8 + 5 - (zRoadDist % 8);
      if (z < -Z_CAM + 1.4 || z > 90) continue;
      const p = Math.min(1.6, zProject(z) * zoom);
      if (p < 0.045) continue;
      const gy = hY + (bY - hY) * p;
      const x = cx + edgeLane * spacing * p;
      const ph = 30 * p * zSpriteScale();
      ctx.save();
      ctx.strokeStyle = pal.rail;
      ctx.lineWidth = Math.max(1, 3 * p);
      ctx.shadowColor = pal.rail;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x, gy - ph);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, gy - ph, Math.max(1, 3 * p), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Entities (far → near), zombies, player, then entities behind the player
  const drawList = entities.slice().sort((a, b) => b.z - a.z);
  for (let i = 0; i < drawList.length; i++) {
    const e = drawList[i];
    if (e.z > 0.05) zDrawEntity(ctx, e, pal, nowMs, hY, bY, cx, spacing, zoom);
  }
  zDrawZombies(ctx, pal, nowMs, cx, w, h, hY, bY, spacing, zoom);
  zDrawPlayer(ctx, pal, nowMs, hY, bY, cx, spacing, zoom);
  for (let i = 0; i < drawList.length; i++) {
    const e = drawList[i];
    if (e.z <= 0.05 && e.z > Z_BEHIND) zDrawEntity(ctx, e, pal, nowMs, hY, bY, cx, spacing, zoom);
  }

  // radial speed lines during Turbo / Boost
  if (GameState.screen === 'playing' && (GameState.turboActive || boostTimer > 0)) {
    const ccx = cx;
    const ccy = hY + (bY - hY) * 0.34;
    ctx.save();
    ctx.strokeStyle = boostTimer > 0 ? 'rgba(160,225,255,0.55)' : 'rgba(255,236,150,0.55)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const ang = (i * 2.399) % (Math.PI * 2);
      const seed = (i * 53) % 100;
      const r0 = 50 + ((seed * 7 + t * 900) % 330);
      const len = 30 + (i % 4) * 22;
      const r1 = r0 + len;
      ctx.lineWidth = 1.5 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.moveTo(ccx + Math.cos(ang) * r0, ccy + Math.sin(ang) * r0 * 1.15);
      ctx.lineTo(ccx + Math.cos(ang) * r1, ccy + Math.sin(ang) * r1 * 1.15);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function initZRunSystem() {
  initWeatherSystem();
  resizeZCanvases();
  applyEnvWeather(envForLevel(1), weatherForLevel(1));
  applyViewMode('2d', { clear: false, resetTimers: false });
  refreshZPalette();
  if (runnerFaceImg) runnerFaceImg.addEventListener('load', () => refreshZPalette());
  // Read-only state snapshot for diagnostics (no DOM creation)
  window.__jrState = function () {
    const ents = [];
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      ents.push({
        type: e.type, kind: e.kind || '',
        lane: Math.round((e.lane !== undefined ? e.lane : -1) * 100) / 100,
        z: Math.round((e.z !== undefined ? e.z : 0) * 10) / 10,
        x: Math.round(e.x || 0), y: Math.round((e.y || 0) * 10) / 10,
        w: e.w, h: e.h,
        resolved: !!e.resolved, passed: !!e.passed
      });
    }
    return {
      screen: GameState.screen, level: GameState.level, elapsed: Math.round(GameState.elapsedActive * 100) / 100,
      viewMode: GameState.viewMode, biomeEnv: GameState.biomeEnv, weatherType: GameState.weatherType,
      lane: GameState.lane, laneX: Math.round(laneX * 1000) / 1000,
      score: GameState.score, coins: GameState.coins, stars: GameState.stars,
      hearts: GameState.hearts, combo: GameState.combo, bestCombo: GameState.bestCombo,
      turbo: Math.round(GameState.turbo * 10) / 10, turboActive: GameState.turboActive,
      zombieDistance: Math.round(zombieDistance * 10) / 10,
      runnerY: Math.round(runnerY * 10) / 10, runnerVy: Math.round(runnerVy * 10) / 10,
      invuln: Math.round(invulnTimer * 100) / 100, boost: Math.round(boostTimer * 100) / 100,
      freeze: Math.round(freezeTimer * 100) / 100, magnet: Math.round(magnetTimer * 100) / 100,
      shield: !!GameState.shieldActive, targetLevel: GameState.targetLevel,
      stompCount: GameState.stompCount, smashCount: GameState.smashCount,
      nearMissCount: GameState.nearMissCount, goldRushActive: !!goldRushActive,
      entityCount: entities.length, entities: ents,
      weatherActive: weatherParticles.reduce((n, p) => n + (p.active ? 1 : 0), 0)
    };
  };
}
