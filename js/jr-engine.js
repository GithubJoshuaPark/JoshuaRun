// ===== Joshua Run · jr-engine.js — physics & runner · 322-node object pools · zombie chase · stomp/smash · game lifecycle · jr_resume_v1 auto-save =====
'use strict';

// ================= PHYSICS & RUNNER ENGINE =================

let runnerY = 0; // height above ground
let runnerVy = 0;
let jumpsUsed = 0;
let bobPhase = 0;
let landShakeTimer = 0;
let stripeOffset = 0;
let invulnTimer = 0;      // post-hit / shield-break invulnerability (1.1s)
let fastFallActive = false; // true between fast-fall input and landing spark
let magnetTimer = 0;       // remaining magnet duration (6s)
let powerupTimer = 9;      // next powerup spawn countdown (9~13s)
let swipeStart = null;     // swipe-down gesture tracker
// 3.0 — zombie chase, boost dash, freeze, auto-save
let zombieDistance = 100;  // 0 = caught (game over), 100 = safe far behind
let boostTimer = 0;        // boost dash remaining (2.5s)
let freezeTimer = 0;       // zombie freeze remaining (4.0s)
let zombieWarnTimer = 0;   // periodic zombieWarn growl cadence
let saveTimer = 0;         // periodic auto-save cadence (~1s)
let zombieDangerOn = false;
let zombiesFrozenOn = false;

let entities = []; // { id, kind, x, y, w, h, el, passed, collected }
let spawnTimer = 0;
let itemTimer = 0;
// Step 3 — Gold Rush state (4.5s bonus rush starting 10.5s into each level)
let goldRushActive = false;
let goldRushDoneForLevel = false;
let goldRushTimer = 0;
let goldRushSpawnTimer = 0;
let rafId = null;
let lastTime = 0;
let countdownTimerId = null;

// Step 1: cached stage metrics — avoids per-frame clientWidth/clientHeight forced layout reads
const stageMetrics = { w: 0, h: 0, groundY: 0, runnerX: 0 };
let stageMetricsObserver = null;

function syncStageMetrics() {
  stageMetrics.w = stageEl.clientWidth;
  stageMetrics.h = stageEl.clientHeight;
  stageMetrics.groundY = Math.round(stageMetrics.h * 0.82);
  stageMetrics.runnerX = Math.round(stageMetrics.w * 0.22);
  resizeZCanvases();
  return stageMetrics;
}

function getGroundY() {
  return stageMetrics.groundY;
}

function getRunnerX() {
  return stageMetrics.runnerX;
}

function refreshEntitiesForStage() {
  if (GameState.viewMode !== 'z3d') {
    const groundY = stageMetrics.groundY;
    for (let i = 0; i < entities.length; i++) {
      const ent = entities[i];
      const top = groundY - (ent.y || 0) - ent.h;
      ent.el.style.transform = `translate3d(${(ent.x - ent.w * 0.5).toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
    }
  }
  if (GameState.screen === 'playing' || GameState.screen === 'paused' || GameState.screen === 'countdown') {
    renderRunner(0);
    updateComboPop();
    if (GameState.viewMode === 'z3d') renderZ3d(performance.now());
    else if (typeof renderSide3d === 'function') renderSide3d(0);
  }
}

function initStageMetricsSync() {
  syncStageMetrics();
  const onResize = () => {
    syncStageMetrics();
    refreshEntitiesForStage();
  };
  if (typeof ResizeObserver !== 'undefined') {
    stageMetricsObserver = new ResizeObserver(onResize);
    stageMetricsObserver.observe(stageEl);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
}

// ================= OBJECT POOLS (Step 1~4) =================
const pools = {
  coin: { free: [], all: [] },
  star: { free: [], all: [] },
  spark: { free: [], all: [] },
  pop: { free: [], all: [] },
  obs: {
    squirrel: { free: [], all: [] },
    cone: { free: [], all: [] },
    crate: { free: [], all: [] },
    tallCrate: { free: [], all: [] },
    barrier: { free: [], all: [] },
    bomb: { free: [], all: [] },
    drone: { free: [], all: [] },
    bird: { free: [], all: [] },
    walker: { free: [], all: [] }
  },
  powerup: {
    magnet: { free: [], all: [] },
    shield: { free: [], all: [] },
    boost: { free: [], all: [] },
    freeze: { free: [], all: [] },
    bomb: { free: [], all: [] },
    heart: { free: [], all: [] }
  }
};
const zombieChasers = []; // 4 fixed sprites, created once at boot (zero DOM creation during play)
let zombiePhase = 0;
const activeEffects = []; // active spark/pop entries, each with expiry + release timer

function hidePoolEl(el) {
  if (el.getAnimations) {
    const anims = el.getAnimations();
    for (let i = 0; i < anims.length; i++) {
      try { anims[i].cancel(); } catch { /* ignore */ }
    }
  }
  el.style.display = 'none';
}

function createTokenEntry(isStar) {
  const pool = isStar ? pools.star : pools.coin;
  const el = document.createElement('div');
  el.className = isStar ? 'item-star' : 'item-coin';
  if (isStar) {
    const glyph = document.createElement('span');
    glyph.className = 'star-glyph';
    glyph.textContent = '⭐';
    el.appendChild(glyph);
  } else {
    el.textContent = 'C';
  }
  el.style.display = 'none';
  entitiesLayer.appendChild(el);
  const entry = { el, isStar, w: isStar ? 28 : 24, h: isStar ? 28 : 24 };
  pool.all.push(entry);
  pool.free.push(entry);
  return entry;
}

function createObstacleEntry(kind) {
  const def = OBS_DEFS[kind];
  const pool = pools.obs[kind];
  const el = document.createElement('div');
  el.className = 'obs ' + def.cls;
  if (def.html) el.innerHTML = def.html;
  el.style.display = 'none';
  entitiesLayer.appendChild(el);
  const entry = { el, kind, w: def.w, h: def.h };
  pool.all.push(entry);
  pool.free.push(entry);
  return entry;
}

function createEffectEntry(kind) {
  const pool = pools[kind];
  const el = document.createElement('div');
  el.className = kind === 'pop' ? 'float-pop' : 'spark-dot';
  el.style.display = 'none';
  entitiesLayer.appendChild(el);
  const entry = { el, kind, active: false, expiresAt: 0, timerId: null };
  pool.all.push(entry);
  pool.free.push(entry);
  return entry;
}

function initPools() {
  for (let i = 0; i < POOL_SIZES.coin; i++) createTokenEntry(false);
  for (let i = 0; i < POOL_SIZES.star; i++) createTokenEntry(true);
  Object.keys(OBS_DEFS).forEach((kind) => {
    for (let i = 0; i < POOL_SIZES.obsPerKind; i++) createObstacleEntry(kind);
  });
  Object.keys(POWERUP_DEFS).forEach((kind) => {
    for (let i = 0; i < POOL_SIZES.powerupPerKind; i++) createPowerupEntry(kind);
  });
  for (let i = 0; i < POOL_SIZES.spark; i++) createEffectEntry('spark');
  for (let i = 0; i < POOL_SIZES.pop; i++) createEffectEntry('pop');
}

// 3.0 — 4 fixed zombie chaser sprites (stylized DOM stickers, boot-allocated inside #entities-layer)
function initZombieChasers() {
  for (let i = 0; i < ZOMBIE_CHASER_COUNT; i++) {
    const el = document.createElement('div');
    el.className = 'zombie-chaser';
    el.innerHTML = '<div class="zc-hair"></div><div class="zc-head"></div><div class="zc-eye"></div><div class="zc-mouth"></div><div class="zc-body"></div><div class="zc-arm"></div><div class="zc-arm b"></div><div class="zc-leg l"></div><div class="zc-leg r"></div>';
    el.style.display = 'none';
    entitiesLayer.appendChild(el);
    zombieChasers.push({ el, w: 40, h: 42, lag: i * 0.085, xOff: i * 7, phase: i * 1.37, scale: 1 - i * 0.045 });
  }
}

function createPowerupEntry(kind) {
  const def = POWERUP_DEFS[kind];
  const pool = pools.powerup[kind];
  const el = document.createElement('div');
  el.className = 'item-powerup ' + def.cls;
  el.textContent = def.emoji;
  el.style.display = 'none';
  entitiesLayer.appendChild(el);
  const entry = { el, kind, w: def.w, h: def.h };
  pool.all.push(entry);
  pool.free.push(entry);
  return entry;
}

function acquirePowerup(kind) {
  const pool = pools.powerup[kind];
  if (pool.free.length === 0) {
    for (let i = 0; i < 2; i++) createPowerupEntry(kind);
  }
  const entry = pool.free.pop();
  entry.el.style.display = '';
  return entry;
}

function releasePowerup(ent) {
  if (!ent || !ent.entry) return;
  const entry = ent.entry;
  hidePoolEl(entry.el);
  pools.powerup[entry.kind].free.push(entry);
  ent.entry = null;
}

function acquireToken(isStar) {
  const pool = isStar ? pools.star : pools.coin;
  if (pool.free.length === 0) {
    // Safety expansion only if the pool is ever exhausted
    for (let i = 0; i < 8; i++) createTokenEntry(isStar);
  }
  const entry = pool.free.pop();
  entry.el.style.display = '';
  return entry;
}

function releaseToken(ent) {
  if (!ent || !ent.entry) return;
  const entry = ent.entry;
  hidePoolEl(entry.el);
  (entry.isStar ? pools.star : pools.coin).free.push(entry);
  ent.entry = null;
}

function acquireObstacle(kind) {
  const pool = pools.obs[kind] || pools.obs.crate;
  if (pool.free.length === 0) {
    // Safety expansion only if the pool is ever exhausted
    const realKind = pools.obs[kind] ? kind : 'crate';
    for (let i = 0; i < 2; i++) createObstacleEntry(realKind);
  }
  const entry = pool.free.pop();
  entry.el.style.display = '';
  return entry;
}

function releaseObstacle(ent) {
  if (!ent || !ent.entry) return;
  const entry = ent.entry;
  hidePoolEl(entry.el);
  pools.obs[entry.kind].free.push(entry);
  ent.entry = null;
}

function acquireEffect(kind) {
  const pool = pools[kind];
  if (pool.free.length === 0) {
    const extra = kind === 'spark' ? 8 : 4;
    for (let i = 0; i < extra; i++) createEffectEntry(kind);
  }
  const entry = pool.free.pop();
  entry.el.style.display = '';
  return entry;
}

function releaseEffect(entry) {
  if (!entry || !entry.active) return;
  entry.active = false;
  if (entry.timerId) {
    clearTimeout(entry.timerId);
    entry.timerId = null;
  }
  hidePoolEl(entry.el);
  entry.el.style.opacity = '';
  entry.el.style.transform = '';
  entry.el.style.transition = '';
  const idx = activeEffects.indexOf(entry);
  if (idx >= 0) activeEffects.splice(idx, 1);
  pools[entry.kind].free.push(entry);
}

function scheduleEffectRelease(entry, ms) {
  entry.active = true;
  entry.expiresAt = performance.now() + ms;
  activeEffects.push(entry);
  entry.timerId = setTimeout(() => {
    entry.timerId = null;
    releaseEffect(entry);
  }, ms);
}

function getCurrentSpeed() {
  // Speed ramps up over 60 seconds (around level 5) and caps
  const tNorm = Math.min(1, GameState.elapsedActive / 60);
  const base = 240 + tNorm * 230;
  let speed = GameState.turboActive ? base * 1.12 : base;
  if (boostTimer > 0) speed *= 1.45; // 3.0 — ⚡ Boost speed dash
  return speed;
}

function updateHudLevel() {
  const t = I18N[GameState.lang];
  const modeTag = GameState.viewMode === 'z3d' ? ' · 3D' : '';
  if (GameState.targetLevel === 'endless') {
    hudLevel.textContent = t.hudLevelEndless(GameState.level) + modeTag;
  } else {
    hudLevel.textContent = t.hudLevelTarget(GameState.level, GameState.targetLevel) + modeTag;
  }
}

function updateHudScore() {
  hudScore.textContent = GameState.score.toLocaleString();
  if (GameState.challengeActive) {
    updateChallengeBar();
    if (!GameState.challengeBroken && GameState.score > GameState.challengeBeat) {
      GameState.challengeBroken = true;
      triggerChallengeBroken();
    }
  }
}

function updateTurboLine() {
  turboEdgeFill.style.width = `${Math.min(100, Math.max(0, GameState.turbo))}%`;
  turboEdgeWrap.classList.toggle('turbo-active', GameState.turboActive);
}

function addTurbo(amount) {
  if (GameState.turboActive) return;
  GameState.turbo = Math.min(100, GameState.turbo + amount);
  if (GameState.turbo >= 100) {
    GameState.turboActive = true;
    GameState.turboTimer = 6.0;
    GameState.turboCount += 1;
    SFX.turbo();
    addZombieDistance(30); // Turbo pushes the zombie pack back
  }
  updateTurboLine();
}

// 3.0 — Zombie chase meter helpers
function addZombieDistance(delta) {
  zombieDistance = Math.max(0, Math.min(100, zombieDistance + delta));
  GameState.zombieDistance = zombieDistance;
}

function getZombieChaseRate() {
  return Math.min(3.0, 1.35 + (GameState.level - 1) * 0.18);
}

function renderZombies(dt) {
  const frozen = freezeTimer > 0;
  if (frozen !== zombiesFrozenOn) {
    zombiesFrozenOn = frozen;
    for (let i = 0; i < zombieChasers.length; i++) zombieChasers[i].el.classList.toggle('frozen', frozen);
  }
  if (!frozen) zombiePhase += dt * 9.5;
  const p = Math.max(0, Math.min(1, (55 - zombieDistance) / 55));
  const rx = getRunnerX();
  const groundY = getGroundY();
  for (let i = 0; i < zombieChasers.length; i++) {
    const z = zombieChasers[i];
    const lag = z.lag;
    const pi = Math.max(0, Math.min(1, (p - lag) / (1 - lag)));
    if (pi <= 0.002) {
      if (z.el.style.display !== 'none') z.el.style.display = 'none';
      continue;
    }
    if (z.el.style.display === 'none') z.el.style.display = '';
    const baseX = -76 + pi * (rx - 20 + 76) - z.xOff;
    const bob = frozen ? 0 : Math.abs(Math.sin(zombiePhase + z.phase)) * 3.6;
    const sway = frozen ? 0 : Math.sin(zombiePhase * 0.5 + z.phase) * 1.2;
    const top = groundY - z.h - bob + sway;
    z.el.style.transform = `translate3d(${baseX.toFixed(1)}px, ${top.toFixed(1)}px, 0) scale(${z.scale.toFixed(3)})`;
  }
  const danger = zombieDistance <= 30;
  if (danger !== zombieDangerOn) {
    zombieDangerOn = danger;
    if (zombieVignetteEl) zombieVignetteEl.classList.toggle('active', danger);
    if (zombieWarningEl) zombieWarningEl.classList.toggle('active', danger);
  }
}

function resetZombies() {
  zombieDangerOn = false;
  zombiesFrozenOn = false;
  if (zombieVignetteEl) zombieVignetteEl.classList.remove('active');
  if (zombieWarningEl) zombieWarningEl.classList.remove('active');
  for (let i = 0; i < zombieChasers.length; i++) {
    zombieChasers[i].el.classList.remove('frozen');
    zombieChasers[i].el.style.display = 'none';
  }
}

function showFloatPop(x, y, text, color = '#FFDD46') {
  const entry = acquireEffect('pop');
  const el = entry.el;
  const tx = Math.round(x);
  const ty = Math.round(y);
  el.textContent = text;
  el.style.color = color;
  el.style.opacity = '1';
  el.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, 0) scale(0.9)`;
  if (el.animate) {
    el.animate([
      { transform: `translate3d(${tx}px, ${ty}px, 0) translate(-50%, 0) scale(0.9)`, opacity: 1 },
      { transform: `translate3d(${tx}px, ${ty - 32}px, 0) translate(-50%, 0) scale(1.1)`, opacity: 0 }
    ], { duration: FX_TIMING.pop, easing: 'ease-out', fill: 'forwards' });
  } else {
    el.style.transition = `transform ${FX_TIMING.pop}ms ease-out, opacity ${FX_TIMING.pop}ms ease-out`;
    el.style.transform = `translate3d(${tx}px, ${ty - 32}px, 0) translate(-50%, 0) scale(1.1)`;
    el.style.opacity = '0';
  }
  scheduleEffectRelease(entry, FX_TIMING.popRelease);
}

function updateComboPop() {
  if (GameState.combo >= 2) {
    comboPopEl.textContent = `×${GameState.combo}`;
    if (GameState.viewMode === 'z3d') {
      comboPopEl.style.left = zPlayerScreenX() + 'px';
      comboPopEl.style.top = (getGroundY() - RUNNER_H - runnerY - 22) + 'px';
    } else {
      comboPopEl.style.left = '';
      comboPopEl.style.top = (getGroundY() - RUNNER_H - runnerY - 22) + 'px';
    }
    comboPopEl.classList.add('show');
  } else {
    comboPopEl.classList.remove('show');
  }
}

function spawnObstacle() {
  const kinds = ['squirrel', 'cone', 'crate', 'walker'];
  if (GameState.level >= 2) kinds.push('barrier', 'bomb', 'drone', 'bird');
  if (GameState.level >= 3) kinds.push('tallCrate');

  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const entry = acquireObstacle(kind);
  const { el, w, h } = entry;
  const startX = stageMetrics.w + 60;
  const groundY = getGroundY();
  // Aerial obstacles (Level 2+) hover 76~100px above the ground: run under, dive under, or leap over
  const aerial = kind === 'drone' || kind === 'bird';
  const airY = aerial ? 76 + Math.random() * 24 : 0;

  el.style.transform = `translate3d(${(startX - w * 0.5).toFixed(1)}px, ${(groundY - airY - h).toFixed(1)}px, 0)`;

  // Keep existing collectibles clear of this obstacle so it is never hidden
  for (const ent of entities) {
    if (ent.type === 'obs' || ent.type === 'powerup' || ent.collected) continue;
    if (ent.x >= startX - w * 0.5 - 40 && ent.x <= startX + w * 0.5 + 40) {
      if (aerial) {
        const tokTop = ent.y + ent.h;
        if (tokTop > airY - 8 && ent.y < airY + h + 8) {
          const lifted = airY + h + 30;
          if (lifted <= 170) {
            ent.y = lifted;
          } else if (ent.y > 12) {
            ent.y = Math.max(8, airY - ent.h - 22);
          }
          ent.el.style.transform = `translate3d(${(ent.x - ent.w * 0.5).toFixed(1)}px, ${(groundY - ent.y - ent.h).toFixed(1)}px, 0)`;
        }
      } else if (ent.y < h + 30) {
        ent.y = h + 38;
        ent.el.style.transform = `translate3d(${(ent.x - ent.w * 0.5).toFixed(1)}px, ${(groundY - ent.y - ent.h).toFixed(1)}px, 0)`;
      }
    }
  }

  entities.push({
    type: 'obs',
    kind,
    x: startX,
    y: airY, // bottom edge height above ground
    w,
    h,
    el,
    entry,
    passed: false,
    minGap: Infinity
  });
  // Step 2 — pair each ground obstacle with a jump-guide coin parabola
  if (!aerial && !goldRushActive) spawnGuideArc(entities[entities.length - 1]);
}

function spawnPowerup() {
  // 3.0 — 6 powerup kinds (magnet, shield, boost, freeze, bomb, heart)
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
  const entry = acquirePowerup(kind);
  const { el, w, h } = entry;
  const startX = stageMetrics.w + 50;
  const groundY = getGroundY();
  let y = 14 + Math.random() * 28; // 14~42px: reachable while running
  for (const ent of entities) {
    if (ent.type === 'obs' && Math.abs(ent.x - startX) < 70) {
      if (ent.y > 0) y = Math.min(y, Math.max(6, ent.y - h - 18));
      else y = Math.max(y, ent.h + 40);
    }
  }
  y = Math.max(8, Math.min(140, y));
  el.style.transform = `translate3d(${(startX - w * 0.5).toFixed(1)}px, ${(groundY - y - h).toFixed(1)}px, 0)`;
  entities.push({ type: 'powerup', kind, x: startX, y, w, h, el, entry });
}

function spawnSparkBurst(x, y, color) {
  const dirs = [[-18, -18], [18, -18], [-20, 12], [20, 12]];
  const sx = Math.round(x);
  const sy = Math.round(y);
  dirs.forEach(([dx, dy]) => {
    const entry = acquireEffect('spark');
    const el = entry.el;
    el.style.background = color;
    el.style.opacity = '1';
    el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%) scale(1.1)`;
    if (el.animate) {
      el.animate([
        { transform: `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%) scale(1.1)`, opacity: 1 },
        { transform: `translate3d(${sx + dx}px, ${sy + dy}px, 0) translate(-50%, -50%) scale(0.3)`, opacity: 0 }
      ], { duration: FX_TIMING.spark, easing: 'ease-out', fill: 'forwards' });
    } else {
      el.style.transition = `transform ${FX_TIMING.spark}ms ease-out, opacity ${FX_TIMING.spark}ms ease-out`;
      el.style.transform = `translate3d(${sx + dx}px, ${sy + dy}px, 0) translate(-50%, -50%) scale(0.3)`;
      el.style.opacity = '0';
    }
    scheduleEffectRelease(entry, FX_TIMING.sparkRelease);
  });
}

function addTokenEntity(x, heightAboveGround, isStar) {
  const groundY = getGroundY();
  let safeY = heightAboveGround;
  const tokH = isStar ? 28 : 24;
  for (const ent of entities) {
    if (ent.type !== 'obs') continue;
    if (x >= ent.x - ent.w * 0.5 - 42 && x <= ent.x + ent.w * 0.5 + 42) {
      if (ent.y > 0) {
        // Aerial obstacle: never let a token hide it
        if (safeY + tokH > ent.y - 8 && safeY < ent.y + ent.h + 8) {
          const above = ent.y + ent.h + 34;
          if (above <= 170) safeY = above;
          else return;
        }
      } else if (safeY < ent.h + 30) {
        safeY = Math.max(safeY, ent.h + 38);
      }
    }
  }
  if (safeY > 170) return;

  const entry = acquireToken(isStar);
  const { el, w, h } = entry;
  el.style.transform = `translate3d(${(x - w * 0.5).toFixed(1)}px, ${(groundY - safeY - h).toFixed(1)}px, 0)`;

  entities.push({
    type: isStar ? 'star' : 'coin',
    x,
    y: safeY,
    w,
    h,
    el,
    entry,
    collected: false
  });
}

// Step 2 — Coin 'Rhythm Guide' spawner: clean 5-token arcs (jump-guide / double-jump / zigzag)
// Jump-guide parabola paired with a ground obstacle (spawned together with the obstacle)
function spawnGuideArc(obsEnt) {
  const top = obsEnt.y + obsEnt.h;
  const peak = Math.min(146, top + 64);
  const arc = [Math.min(146, top + 30), Math.min(150, top + 52), peak, Math.min(150, top + 52), Math.min(146, top + 30)];
  const offsets = [-64, -32, 0, 32, 64];
  for (let i = 0; i < 5; i++) {
    addTokenEntity(obsEnt.x + offsets[i], arc[i], i === 2);
  }
}

function spawnGoldRushLine() {
  const startX = stageMetrics.w + 44;
  // All Gold Rush lines float above running reach (height >= 58) so they must be jumped for
  const bases = [58, 90, 122];
  const base = bases[Math.floor(Math.random() * bases.length)];
  for (let i = 0; i < 5; i++) {
    const h = Math.min(164, base + (i % 2 === 0 ? 0 : 14));
    addTokenEntity(startX + i * 30, h, i === 2 || i === 4);
  }
}

function spawnCollectible() {
  const startX = stageMetrics.w + 40;
  const pattern = Math.floor(Math.random() * 3);

  if (pattern === 0) {
    // Jump-guide parabola: 5 tokens, center star (all above running reach)
    const arc = [56, 84, 106, 84, 56];
    arc.forEach((h, i) => addTokenEntity(startX + i * 30, h, i === 2));
  } else if (pattern === 1) {
    // Air double-jump line: compact high arc around the 2nd-jump apex
    const line = [104, 130, 148, 130, 104];
    line.forEach((h, i) => addTokenEntity(startX + i * 28, h, i === 2));
  } else {
    // Clean 5-token zigzag
    const zig = [20, 58, 20, 58, 20];
    zig.forEach((h, i) => addTokenEntity(startX + i * 30, h, i === 4));
  }
}

// Step 3 — Gold Rush events
function startGoldRush() {
  goldRushActive = true;
  goldRushDoneForLevel = true;
  goldRushTimer = GOLD_RUSH_DURATION;
  goldRushSpawnTimer = 0.05;
  GameState.goldRushCount += 1;
  GameState.goldRushActive = true;
  if (goldRushBanner) {
    goldRushBanner.classList.remove('active');
    void goldRushBanner.offsetWidth;
    goldRushBanner.classList.add('active');
  }
  if (goldRushGlow) goldRushGlow.classList.add('active');
  SFX.goldRush();
  if (startGoldRush._t) clearTimeout(startGoldRush._t);
  startGoldRush._t = setTimeout(() => {
    if (goldRushBanner) goldRushBanner.classList.remove('active');
  }, 2000);
}

function endGoldRush() {
  if (!goldRushActive) return;
  goldRushActive = false;
  goldRushTimer = 0;
  GameState.goldRushActive = false;
  if (startGoldRush._t) { clearTimeout(startGoldRush._t); startGoldRush._t = null; }
  if (goldRushBanner) goldRushBanner.classList.remove('active');
  if (goldRushGlow) goldRushGlow.classList.remove('active');
}

function clearEntities() {
  for (let i = entities.length - 1; i >= 0; i--) {
    const ent = entities[i];
    if (ent.type === 'obs') releaseObstacle(ent);
    else if (ent.type === 'powerup') releasePowerup(ent);
    else releaseToken(ent);
  }
  entities = [];
  // Return every active effect (spark / float-pop) to its pool and cancel its timer
  const active = activeEffects.slice();
  for (let i = 0; i < active.length; i++) releaseEffect(active[i]);
}

function renderRunner(dt) {
  if (GameState.viewMode === 'z3d') {
    // 3D Z-run: the runner is drawn on <canvas>; only keep the shared bob/stride phase ticking
    if (GameState.screen === 'playing') {
      bobPhase += dt * (runnerY > 0 ? 6 : 15);
      if (landShakeTimer > 0) landShakeTimer -= dt;
    }
    return;
  }
  const groundY = getGroundY();
  const runnerTop = groundY - RUNNER_H - runnerY;
  runnerEl.style.top = runnerTop + 'px';

  // Shadow shrinks when jumping
  const shadowScale = Math.max(0.35, 1 - runnerY / 180);
  runnerShadowEl.style.top = (groundY - 3) + 'px';
  runnerShadowEl.style.transform = `translateX(-50%) scale(${shadowScale.toFixed(2)})`;
  runnerShadowEl.style.opacity = (0.42 * shadowScale).toFixed(2);

  // Head-shake synced to running bob (only head/face rotates, body does not)
  if (GameState.screen === 'playing') {
    bobPhase += dt * (runnerY > 0 ? 6 : 15);
    const legSwing = runnerY > 0 ? 18 : Math.sin(bobPhase) * 28;
    runnerLegL.style.transform = `rotate(${legSwing}deg)`;
    runnerLegR.style.transform = `rotate(${-legSwing}deg)`;
    runnerArm.style.transform = `rotate(${-legSwing * 0.8}deg)`;

    let headDeg = Math.sin(bobPhase) * 6;
    if (landShakeTimer > 0) {
      landShakeTimer -= dt;
      headDeg = Math.sin(bobPhase * 2.4) * 13;
    }
    if (invulnTimer > 0) {
      headDeg = Math.sin(bobPhase * 3.6) * 15;
    }
    const bobY = runnerY === 0 ? Math.abs(Math.sin(bobPhase)) * -2.2 : 0;
    runnerHeadWrap.style.transform = `translateY(${bobY.toFixed(1)}px) rotate(${headDeg.toFixed(1)}deg)`;
  } else {
    runnerHeadWrap.style.transform = 'rotate(0deg)';
    runnerLegL.style.transform = 'rotate(0deg)';
    runnerLegR.style.transform = 'rotate(0deg)';
    runnerArm.style.transform = 'rotate(0deg)';
  }
}

function jumpAction() {
  if (GameState.screen !== 'playing') return;
  ensureAudio();
  if (runnerY <= 1) {
    runnerVy = JUMP_VEL;
    jumpsUsed = 1;
    fastFallActive = false;
    SFX.jump();
  } else if (jumpsUsed < 2) {
    runnerVy = DOUBLE_JUMP_VEL;
    jumpsUsed = 2;
    fastFallActive = false;
    SFX.doubleJump();
  }
}

// ================= STEP 1~3 HELPERS (hearts, fast fall, reactions, powerups) =================
function updateHudHearts(hitFlash) {
  for (let i = 0; i < heartEls.length; i++) {
    heartEls[i].classList.toggle('lost', i >= GameState.hearts);
  }
  if (hitFlash && hudHearts) {
    hudHearts.classList.remove('hit');
    void hudHearts.offsetWidth;
    hudHearts.classList.add('hit');
    if (updateHudHearts._t) clearTimeout(updateHudHearts._t);
    updateHudHearts._t = setTimeout(() => hudHearts.classList.remove('hit'), 320);
  }
}

function updateShieldUI() {
  if (runnerShieldEl) runnerShieldEl.classList.toggle('active', !!GameState.shieldActive);
}

function updateRunnerVisuals() {
  const playing = GameState.screen === 'playing';
  const boosted = playing && boostTimer > 0;
  const fever = playing && (GameState.turboActive || GameState.combo >= 8 || boosted);
  const hurt = playing && invulnTimer > 0 && !boosted && !GameState.turboActive;
  const air = playing && !hurt && !fever && runnerY > 1;
  runnerEl.classList.toggle('fever', fever);
  runnerEl.classList.toggle('boosted', boosted);
  runnerEl.classList.toggle('hurt', hurt);
  runnerEl.classList.toggle('air', air);
  if (feverNeonEl) feverNeonEl.classList.toggle('active', fever);
  const speedOn = playing && (GameState.turboActive || GameState.combo >= 8 || boosted);
  if (speedLinesEl) speedLinesEl.classList.toggle('active', speedOn);
  if (fastfallWrap) fastfallWrap.classList.toggle('air', playing && runnerY > 1);
  const emoji = hurt ? '😵' : air ? '😮' : '';
  if (runnerEmojiEl && runnerEmojiEl.textContent !== emoji) runnerEmojiEl.textContent = emoji;
}

function addScreenShake() {
  if (!stageEl || !stageEl.animate) return;
  try {
    stageEl.animate([
      { transform: 'translate3d(0, 0, 0)' },
      { transform: 'translate3d(-6px, 3px, 0)' },
      { transform: 'translate3d(5px, -3px, 0)' },
      { transform: 'translate3d(-3px, 2px, 0)' },
      { transform: 'translate3d(0, 0, 0)' }
    ], { duration: 220, easing: 'ease-out' });
  } catch { /* ignore */ }
}

function fastFallAction() {
  if (GameState.screen !== 'playing') return;
  if (runnerY <= 1) return;
  runnerVy = Math.min(runnerVy, -980);
  fastFallActive = true;
  SFX.fastFall();
  if (fastfallPad) {
    fastfallPad.classList.add('glow');
    if (fastFallAction._t) clearTimeout(fastFallAction._t);
    fastFallAction._t = setTimeout(() => fastfallPad.classList.remove('glow'), 180);
  }
}

function handleObstacleHit() {
  const rx = getRunnerX();
  const cy = getGroundY() - runnerY - RUNNER_H * 0.5;
  const tNow = I18N[GameState.lang];
  if (GameState.shieldActive) {
    GameState.shieldActive = false;
    updateShieldUI();
    invulnTimer = 1.1;
    addZombieDistance(-15); // stumbling with shield break pulls zombies closer
    SFX.shieldBreak();
    addScreenShake();
    spawnSparkBurst(rx, cy, '#2df0c8');
    showFloatPop(rx, getGroundY() - RUNNER_H - runnerY - 12, tNow.shieldBreakPop, '#2df0c8');
    if (zombieDistance <= 0) { triggerGameOver('zombie'); return true; }
    return false;
  }
  GameState.hearts = Math.max(0, GameState.hearts - 1);
  updateHudHearts(true);
  addScreenShake();
  addZombieDistance(-30); // taking damage pulls the zombie pack 30 closer
  if (GameState.hearts <= 0) {
    SFX.hit();
    triggerGameOver('crash');
    return true;
  }
  if (zombieDistance <= 0) {
    SFX.hit();
    spawnSparkBurst(rx, cy, '#e93323');
    triggerGameOver('zombie');
    return true;
  }
  invulnTimer = 1.1;
  SFX.hit();
  spawnSparkBurst(rx, cy, '#e93323');
  return false;
}

// ================= STEP 1: STOMP / SMASH =================
function launchObstacleAway(ent, dx, dy, rotDeg, ms) {
  const el = ent.el;
  const groundY = getGroundY();
  const x0 = ent.x - ent.w * 0.5;
  const y0 = groundY - ent.y - ent.h;
  if (el && el.animate) {
    try {
      el.animate([
        { transform: `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0) rotate(0deg) scale(1)`, opacity: 1 },
        { transform: `translate3d(${(x0 + dx).toFixed(1)}px, ${(y0 + dy).toFixed(1)}px, 0) rotate(${rotDeg}deg) scale(0.55)`, opacity: 0 }
      ], { duration: ms, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' });
    } catch { /* ignore */ }
  }
  setTimeout(() => { releaseObstacle(ent); }, ms + 20);
}

// Stomp: descending onto the obstacle top (top 16px band) crushes it and bounces back up
// 3.0 — front zombie (walker) gives STOMP! +350; all stomps push the zombie pack back (+18)
function triggerStomp(ent, groundY, rx) {
  const pts = ent.kind === 'walker' ? 350 : 300;
  GameState.stompCount += 1;
  GameState.score += pts;
  GameState.combo += 1;
  if (GameState.combo > GameState.bestCombo) GameState.bestCombo = GameState.combo;
  addTurbo(18);
  addZombieDistance(18);
  runnerVy = 540;
  jumpsUsed = 1; // one more double jump available after the bounce
  fastFallActive = false;
  landShakeTimer = 0.12;
  SFX.stomp();
  const cx = ent.x;
  const cy = groundY - ent.y - ent.h * 0.5;
  spawnSparkBurst(cx, cy, '#FFDD46');
  spawnSparkBurst(cx, groundY - ent.y - ent.h, '#75F94C');
  showFloatPop(cx, groundY - ent.y - ent.h - 12, `STOMP! +${pts}`, '#FFDD46');
  updateHudScore();
  launchObstacleAway(ent, 70 + Math.random() * 40, -120, 320, 280);
}

// Smash: during Turbo/Boost, obstacles are smashed on contact with no heart/shield loss
function triggerSmash(ent, groundY, rx) {
  const pts = 200;
  GameState.smashCount += 1;
  GameState.score += pts;
  addTurbo(10);
  addZombieDistance(20);
  addScreenShake();
  SFX.smash();
  const cx = ent.x;
  const cy = groundY - ent.y - ent.h * 0.5;
  spawnSparkBurst(cx, cy, '#FF6B6B');
  spawnSparkBurst(cx, groundY - ent.y - ent.h, '#FFDD46');
  showFloatPop(cx, groundY - ent.y - ent.h - 12, `SMASH! +${pts}`, '#FF9F43');
  updateHudScore();
  launchObstacleAway(ent, 150, -90, 380, 300);
}

// 3.0 — new powerup effects (Boost / Freeze / Bomb / Heart)
function activateBoost(entX, groundY, groundH) {
  const tNow = I18N[GameState.lang];
  boostTimer = 2.5;
  invulnTimer = Math.max(invulnTimer, 2.5);
  addZombieDistance(35);
  SFX.boost();
  showFloatPop(entX, groundY - groundH - 8, tNow.boostPop, '#FFC400');
  spawnSparkBurst(entX, groundY - groundH * 0.5, '#FFC400');
  updateRunnerVisuals();
}

function activateFreeze(entX, groundY, groundH) {
  const tNow = I18N[GameState.lang];
  freezeTimer = 4.0;
  SFX.freeze();
  showFloatPop(entX, groundY - groundH - 8, tNow.freezePop, '#7FE3FF');
  spawnSparkBurst(entX, groundY - groundH * 0.5, '#7FE3FF');
}

function detonateBomb(entX, groundY, groundH, beforeIndex) {
  const tNow = I18N[GameState.lang];
  let cleared = 0;
  for (let j = entities.length - 1; j >= 0; j--) {
    const e = entities[j];
    if (e.type !== 'obs') continue;
    const cx = e.x;
    const cy = groundY - e.y - e.h * 0.5;
    spawnSparkBurst(cx, cy, '#FF9F43');
    spawnSparkBurst(cx, groundY - e.y - e.h, '#FFDD46');
    launchObstacleAway(e, (Math.random() - 0.5) * 140 + 60, -150, 380, 320);
    entities.splice(j, 1);
    if (j < beforeIndex) cleared += 1;
  }
  GameState.score += 400;
  addTurbo(20);
  addScreenShake();
  SFX.bomb();
  showFloatPop(entX, groundY - groundH - 8, tNow.bombPop, '#FF9F43');
  spawnSparkBurst(entX, groundY - groundH * 0.5, '#FF6B6B');
  updateHudScore();
  return cleared;
}

function healHeart(entX, groundY, groundH) {
  const tNow = I18N[GameState.lang];
  if (GameState.hearts < GameState.maxHearts) {
    GameState.hearts = Math.min(GameState.maxHearts, GameState.hearts + 1);
    updateHudHearts(false);
    showFloatPop(entX, groundY - groundH - 8, tNow.heartPop, '#FF5470');
  } else {
    GameState.score += 250;
    updateHudScore();
    showFloatPop(entX, groundY - groundH - 8, tNow.heartFullPop, '#FF5470');
  }
  SFX.heal();
  spawnSparkBurst(entX, groundY - groundH * 0.5, '#FF5470');
}

// ================= GAME LIFECYCLE =================
function resetRunState() {
  syncStageMetrics();
  GameState.level = 1;
  GameState.elapsedActive = 0;
  GameState.score = 0;
  GameState.coins = 0;
  GameState.stars = 0;
  GameState.bestCombo = 1;
  GameState.combo = 1;
  GameState.turbo = 0;
  GameState.turboActive = false;
  GameState.turboTimer = 0;
  GameState.turboCount = 0;
  GameState.distance = 0;
  GameState.hearts = GameState.maxHearts;
  GameState.nearMissCount = 0;
  GameState.stompCount = 0;
  GameState.smashCount = 0;
  GameState.goldRushCount = 0;
  GameState.goldRushActive = false;
  GameState.challengeBroken = false;
  GameState.shieldActive = false;
  GameState.magnetTimer = 0;
  GameState.zombieDistance = 100;
  GameState.reviveUsed = false;
  GameState.gameOverReason = 'crash';
  GameState.lastRun = null;

  runnerY = 0;
  runnerVy = 0;
  jumpsUsed = 0;
  bobPhase = 0;
  landShakeTimer = 0;
  invulnTimer = 0;
  fastFallActive = false;
  magnetTimer = 0;
  powerupTimer = 9 + Math.random() * 2;
  swipeStart = null;
  spawnTimer = 0.65;
  itemTimer = 0.4;
  coinStreak = 0;
  lastCollectTime = 0;
  // 3.0 resets
  zombieDistance = 100;
  boostTimer = 0;
  freezeTimer = 0;
  zombieWarnTimer = 0;
  saveTimer = 0;
  zombiePhase = 0;
  resetZombies();

  // Step 3/4 reset: end any rush, clear banners, restore dawn biome & challenge bar
  endGoldRush();
  goldRushDoneForLevel = false;
  goldRushTimer = 0;
  goldRushSpawnTimer = 0;
  if (challengeWin) challengeWin.classList.remove('show');
  if (challengeBar) challengeBar.classList.remove('broken');
  if (speedLinesEl) speedLinesEl.classList.remove('active');
  setBiome(1);

  clearEntities();
  // 4.0 reset: back to 2D side-run, day/clear, center lane
  GameState.lane = 1;
  laneX = 1;
  GameState.laneX = 1;
  zRoadDist = 0;
  if (viewShiftBanner) viewShiftBanner.classList.remove('active');
  if (viewShiftFlash) viewShiftFlash.classList.remove('on');
  if (stageEl) stageEl.classList.remove('view-shift-zoom');
  applyEnvironment(1);
  applyViewMode('2d', { clear: false, resetTimers: false, invuln: 0 });
  invulnTimer = 0;
  clearZCanvas();
  updateHudScore();
  updateHudLevel();
  updateHudHearts();
  updateShieldUI();
  updateTurboLine();
  applyChallengeUI();
  comboPopEl.classList.remove('show');
  renderRunner(0);
  updateRunnerVisuals();
}

function showScreen(name) {
  GameState.screen = name;
  startScreen.classList.toggle('active', name === 'start');
  playScreen.classList.toggle('active', name !== 'start');
  pauseOverlay.classList.toggle('active', name === 'paused');
  gameoverOverlay.classList.toggle('active', name === 'gameover');
  successOverlay.classList.toggle('active', name === 'success');
  updateRunnerVisuals();
  syncBgm();
  // side3d-1.0 — 2D 횡스크롤 3D 렌더 펌프(카운트다운 idle rAF · 일시정지/게임오버 1프레임 갱신)
  if (typeof onScreenChangeSide3d === 'function') onScreenChangeSide3d(name);
}

// ================= 3.0 AUTO-SAVE & RESUME (jr_resume_v1) =================
function saveActiveRun() {
  if (!(GameState.screen === 'playing' || GameState.screen === 'paused')) return;
  // ?view=z3d QA preview runs with an in-memory targetLevel 'endless' — never persist the preview run to jr_resume_v1
  if (typeof z3dPreviewActive !== 'undefined' && z3dPreviewActive) return;
  const data = {
    v: 1,
    score: GameState.score,
    level: GameState.level,
    elapsed: GameState.elapsedActive,
    hearts: GameState.hearts,
    combo: GameState.combo,
    bestCombo: GameState.bestCombo,
    turbo: GameState.turbo,
    turboActive: GameState.turboActive,
    turboTimer: GameState.turboTimer,
    zombieDistance: Math.round(zombieDistance * 10) / 10,
    activePowerups: {
      shield: !!GameState.shieldActive,
      magnet: Math.round(magnetTimer * 10) / 10,
      boost: Math.round(boostTimer * 10) / 10,
      freeze: Math.round(freezeTimer * 10) / 10
    },
    targetLevel: GameState.targetLevel,
    targetScore: GameState.challengeActive ? GameState.challengeBeat : 0,
    challengeBeat: GameState.challengeActive ? GameState.challengeBeat : 0,
    challengeWho: GameState.challengeActive ? GameState.challengeWho : '',
    coins: GameState.coins,
    stars: GameState.stars,
    turboCount: GameState.turboCount,
    distance: Math.round(GameState.distance * 10) / 10,
    nearMissCount: GameState.nearMissCount,
    stompCount: GameState.stompCount,
    smashCount: GameState.smashCount,
    reviveUsed: !!GameState.reviveUsed,
    // 4.0 — view cycle, environment, weather & Z-axis lane
    viewMode: GameState.viewMode,
    biomeEnv: GameState.biomeEnv,
    weatherType: GameState.weatherType,
    lane: GameState.lane,
    savedAt: Date.now()
  };
  storageSet(STORAGE.RESUME, JSON.stringify(data));
}

function clearSavedRun() {
  storageRemove(STORAGE.RESUME);
}

function readSavedRun() {
  try {
    const raw = storageGet(STORAGE.RESUME);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    if (!Number.isFinite(Number(d.score)) || Number(d.score) < 0) return null;
    if (!Number.isFinite(Number(d.level)) || Number(d.level) < 1) return null;
    if (!Number.isFinite(Number(d.hearts)) || Number(d.hearts) < 1) return null;
    return d;
  } catch { return null; }
}

function refreshResumeUI() {
  if (!btnResume) return;
  const t = I18N[GameState.lang];
  const onStart = GameState.screen === 'start';
  const saved = onStart ? readSavedRun() : null;
  if (saved) {
    const lv = Math.max(1, Math.round(Number(saved.level) || 1));
    const sc = Math.max(0, Math.round(Number(saved.score) || 0));
    if (btnResumeText) btnResumeText.textContent = t.resumeBtn(lv, sc);
    btnResume.style.display = '';
    btnResume.dataset.hasRun = '1';
  } else {
    btnResume.style.display = 'none';
    delete btnResume.dataset.hasRun;
    if (onStart) {
      if (storageGet(STORAGE.RESUME) && !readSavedRun()) storageRemove(STORAGE.RESUME);
    }
  }
}

function beginQuickGo() {
  const tq = I18N[GameState.lang];
  countdownOverlay.classList.add('active');
  countdownNum.textContent = tq.quickGo || 'GO!';
  countdownNum.style.animation = 'none';
  void countdownNum.offsetWidth;
  countdownNum.style.animation = '';
  SFX.go();
  countdownTimerId = setTimeout(() => {
    countdownTimerId = null;
    countdownOverlay.classList.remove('active');
    GameState.screen = 'playing';
    lastTime = performance.now();
    updateRunnerVisuals();
    syncBgm();
    rafId = requestAnimationFrame(gameLoop);
  }, 500);
}

function startResume(saved) {
  if (!saved) return;
  if (countdownTimerId) { clearInterval(countdownTimerId); clearTimeout(countdownTimerId); countdownTimerId = null; }
  if (rafId) cancelAnimationFrame(rafId);
  showScreen('countdown');
  syncStageMetrics();
  resetRunState();

  GameState.score = Math.max(0, Math.round(Number(saved.score) || 0));
  GameState.level = Math.max(1, Math.round(Number(saved.level) || 1));
  GameState.elapsedActive = Math.max(0, Number(saved.elapsed) || 0);
  GameState.hearts = Math.min(GameState.maxHearts, Math.max(1, Math.round(Number(saved.hearts) || 1)));
  GameState.combo = Math.max(1, Math.round(Number(saved.combo) || 1));
  GameState.bestCombo = Math.max(GameState.combo, Math.round(Number(saved.bestCombo) || 1));
  GameState.coins = Math.max(0, Math.round(Number(saved.coins) || 0));
  GameState.stars = Math.max(0, Math.round(Number(saved.stars) || 0));
  GameState.turbo = Math.max(0, Math.min(100, Number(saved.turbo) || 0));
  GameState.turboActive = !!saved.turboActive && (Number(saved.turboTimer) || 0) > 0;
  GameState.turboTimer = GameState.turboActive ? Math.max(0.5, Number(saved.turboTimer) || 0) : 0;
  if (!GameState.turboActive) GameState.turbo = Math.min(GameState.turbo, 99);
  GameState.turboCount = Math.max(0, Math.round(Number(saved.turboCount) || 0));
  GameState.distance = Math.max(0, Number(saved.distance) || 0);
  GameState.nearMissCount = Math.max(0, Math.round(Number(saved.nearMissCount) || 0));
  GameState.stompCount = Math.max(0, Math.round(Number(saved.stompCount) || 0));
  GameState.smashCount = Math.max(0, Math.round(Number(saved.smashCount) || 0));
  GameState.reviveUsed = !!saved.reviveUsed;
  GameState.gameOverReason = 'crash';

  const ap = saved.activePowerups || {};
  GameState.shieldActive = !!ap.shield;
  magnetTimer = Math.max(0, Number(ap.magnet) || 0);
  GameState.magnetTimer = magnetTimer;
  boostTimer = Math.max(0, Number(ap.boost) || 0);
  freezeTimer = Math.max(0, Number(ap.freeze) || 0);
  const zdRaw = Number(saved.zombieDistance);
  zombieDistance = Number.isFinite(zdRaw) ? Math.max(1, Math.min(100, zdRaw)) : 100;
  GameState.zombieDistance = zombieDistance;
  invulnTimer = 1.0; // brief safety window right after resuming

  const savedTL = saved.targetLevel;
  if (savedTL === 'endless' || [3, 5, 10, 15, 20].includes(Number(savedTL))) {
    // Restore into the live run only — the user's saved target preference (jr_target_v1) must not be overwritten by a resume.
    GameState.targetLevel = savedTL === 'endless' ? 'endless' : Number(savedTL);
    applyTargetUI();
  }
  const cb = Number(saved.challengeBeat || saved.targetScore) || 0;
  if (cb > 0) {
    GameState.challengeActive = true;
    GameState.challengeBeat = cb;
    GameState.challengeWho = saved.challengeWho || (GameState.lang === 'ko' ? '도전자' : 'Rival');
  } else {
    GameState.challengeActive = false;
    GameState.challengeBeat = 0;
    GameState.challengeWho = '';
  }

  setBiome(GameState.level);
  updateStageWallpaper(GameState.level, true);

  // 4.0 — restore viewMode / biomeEnv / weatherType / lane from jr_resume_v1
  {
    const savedLaneRaw = Number(saved.lane);
    GameState.lane = Number.isFinite(savedLaneRaw) ? Math.max(0, Math.min(2, Math.round(savedLaneRaw))) : 1;
    laneX = GameState.lane;
    GameState.laneX = laneX;
    let wantMode = viewModeForLevel(GameState.level);
    if (!zRunEnabled()) wantMode = '2d';
    else if (saved.viewMode === 'z3d' || saved.viewMode === '2d') wantMode = saved.viewMode;
    applyViewMode(wantMode, { clear: true, resetTimers: true });
    const envSaved = ENV_CYCLE.includes(saved.biomeEnv) ? saved.biomeEnv : envForLevel(GameState.level);
    const wSaved = WEATHER_CYCLE.includes(saved.weatherType) ? saved.weatherType : weatherForLevel(GameState.level);
    applyEnvWeather(envSaved, wSaved);
  }

  updateHudScore();
  updateHudLevel();
  updateHudHearts(false);
  updateShieldUI();
  updateTurboLine();
  applyChallengeUI();
  comboPopEl.classList.remove('show');
  renderRunner(0);
  updateRunnerVisuals();
  renderZombies(0);
  if (GameState.viewMode === 'z3d') renderZ3d(performance.now());
  showToast(I18N[GameState.lang].resumeRestored);
  beginQuickGo();
}

function startRun(quick = false) {
  if (countdownTimerId) { clearInterval(countdownTimerId); clearTimeout(countdownTimerId); countdownTimerId = null; }
  if (rafId) cancelAnimationFrame(rafId);

  clearSavedRun();
  refreshResumeUI();
  showScreen('countdown');
  syncStageMetrics();
  resetRunState();
  updateStageWallpaper(1, true);

  // Step 4 — 0.5s instant restart: 'GO!' then run (only from game over / success "다시 하기")
  if (quick) {
    beginQuickGo();
    return;
  }

  const steps = GameState.lang === 'ko' ? ['3', '2', '1', '출발!'] : ['3', '2', '1', 'RUN!'];
  let idx = 0;
  countdownOverlay.classList.add('active');
  countdownNum.textContent = steps[0];
  SFX.tick();

  countdownTimerId = setInterval(() => {
    idx += 1;
    if (idx < steps.length) {
      countdownNum.textContent = steps[idx];
      countdownNum.style.animation = 'none';
      void countdownNum.offsetWidth;
      countdownNum.style.animation = '';
      if (idx === steps.length - 1) {
        SFX.go();
      } else {
        SFX.tick();
      }
    } else {
      clearInterval(countdownTimerId);
      countdownTimerId = null;
      countdownOverlay.classList.remove('active');
      GameState.screen = 'playing';
      lastTime = performance.now();
      updateRunnerVisuals();
      syncBgm();
      rafId = requestAnimationFrame(gameLoop);
    }
  }, 612); // ~2.45s total
}

function renderStatsGrid(elId) {
  const t = I18N[GameState.lang];
  const items = [
    [t.statDist, `${Math.floor(GameState.distance)}m`],
    [t.statCoins, String(GameState.coins)],
    [t.statCombo, `×${GameState.bestCombo}`],
    [t.statTurbo, String(GameState.turboCount)],
    [t.statLevel, String(GameState.level)],
    [t.statBest, GameState.best.toLocaleString()]
  ];
  $(elId).innerHTML = items.map(([k, v]) => `
    <div class="stat-box">
      <div class="stat-k">${k}</div>
      <div class="stat-v">${v}</div>
    </div>
  `).join('');
}

function updateGameOverTitle() {
  if (!goTitleEl) return;
  const t = I18N[GameState.lang];
  goTitleEl.textContent = GameState.gameOverReason === 'zombie' ? t.zombieCaught : t.wipeout;
}

function updateReviveButton() {
  if (!btnGoRevive) return;
  const t = I18N[GameState.lang];
  btnGoRevive.textContent = GameState.reviveUsed ? t.reviveUsed : t.reviveBtn;
  btnGoRevive.disabled = !!GameState.reviveUsed;
  btnGoRevive.classList.toggle('used', !!GameState.reviveUsed);
}

function triggerGameOver(reason = 'crash') {
  if (rafId) cancelAnimationFrame(rafId);
  endGoldRush();
  SFX.crash();
  landShakeTimer = 0.35;
  GameState.gameOverReason = reason === 'zombie' ? 'zombie' : 'crash';
  // Normal game over clears the auto-save (revive resumes from live state and re-saves)
  clearSavedRun();
  refreshResumeUI();

  const isNewBest = GameState.score > GameState.best;
  if (isNewBest) {
    GameState.best = GameState.score;
    storageSet(STORAGE.BEST, String(GameState.best));
  }

  const t = I18N[GameState.lang];
  if (GameState.gameOverReason === 'zombie') {
    SFX.zombieWarn();
    showFloatPop(getRunnerX(), getGroundY() - RUNNER_H - runnerY - 24, t.zombieCaught, '#ff5470');
  }
  const rankIdx = GameState.score >= 1500 ? 3 : GameState.score >= 700 ? 2 : GameState.score >= 250 ? 1 : 0;
  $('go-rank').textContent = t.ranks[rankIdx];
  $('go-score').textContent = GameState.score.toLocaleString();
  $('go-new-best').style.display = isNewBest ? 'inline-block' : 'none';

  GameState.lastRun = {
    mode: 'gameover',
    score: GameState.score,
    level: GameState.level,
    bestCombo: GameState.bestCombo,
    nearMissCount: GameState.nearMissCount,
    isNewBest
  };

  const missedPill = $('go-missed-pill');
  if (GameState.targetLevel !== 'endless') {
    missedPill.textContent = t.missedTarget(GameState.level, GameState.targetLevel);
    missedPill.style.display = 'inline-block';
  } else {
    missedPill.style.display = 'none';
  }

  renderStatsGrid('go-stats');
  updateGameOverTitle();
  updateReviveButton();
  showScreen('gameover');
}

// 3.0 — Game Over revive: 1 per run, restores 2 hearts, zombieDistance = 65, 2s invulnerability
function reviveRun() {
  if (GameState.screen !== 'gameover' || GameState.reviveUsed) return;
  SFX.click();
  ensureAudio();
  GameState.reviveUsed = true;
  GameState.hearts = Math.min(GameState.maxHearts, 2);
  zombieDistance = 65;
  GameState.zombieDistance = zombieDistance;
  boostTimer = 0;
  freezeTimer = 0;
  magnetTimer = 0;
  GameState.magnetTimer = 0;
  GameState.shieldActive = false;
  invulnTimer = 2.0;
  GameState.gameOverReason = 'crash';
  GameState.lastRun = null;
  landShakeTimer = 0;
  clearEntities();
  syncStageMetrics();
  setBiome(GameState.level);
  updateStageWallpaper(GameState.level, true);
  // 4.0 — revive keeps the current view mode; refresh env/weather + soft respawn window
  applyEnvironment(GameState.level);
  laneX = GameState.lane;
  spawnTimer = 1.15;
  itemTimer = 0.55;
  powerupTimer = Math.max(powerupTimer, 2.5);
  if (GameState.viewMode === 'z3d') { resizeZCanvases(); renderZ3d(performance.now()); }
  updateHudScore();
  updateHudLevel();
  updateHudHearts(false);
  updateShieldUI();
  updateTurboLine();
  updateReviveButton();
  renderRunner(0);
  renderZombies(0);
  showScreen('countdown');
  updateRunnerVisuals();
  const t = I18N[GameState.lang];
  showFloatPop(getRunnerX(), getGroundY() - RUNNER_H - runnerY - 26, t.revivePop, '#ff5470');
  SFX.heal();
  saveTimer = 0;
  beginQuickGo();
}

function spawnFirework(layer, cxPct, cyPct, colors, delayMs) {
  setTimeout(() => {
    if (GameState.screen !== 'success') return;
    const count = 22;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() * 0.2);
      const dist = 65 + Math.random() * 95;
      const fx = Math.round(Math.cos(ang) * dist);
      const fy = Math.round(Math.sin(ang) * dist);
      const sp = document.createElement('div');
      sp.className = 'fw-spark';
      sp.style.left = cxPct + '%';
      sp.style.top = cyPct + '%';
      sp.style.background = colors[i % colors.length];
      layer.appendChild(sp);
      if (sp.animate) {
        sp.animate([
          { transform: 'translate3d(-50%, -50%, 0) scale(0.4)', opacity: 1 },
          { transform: `translate3d(${fx * 0.72}px, ${fy * 0.72}px, 0) scale(1.05)`, opacity: 1, offset: 0.65 },
          { transform: `translate3d(${fx}px, ${fy}px, 0) scale(0.2)`, opacity: 0 }
        ], { duration: 760, easing: 'cubic-bezier(0.12, 0.82, 0.22, 1)', fill: 'forwards' });
      } else {
        sp.style.setProperty('--fx', fx + 'px');
        sp.style.setProperty('--fy', fy + 'px');
      }
      setTimeout(() => sp.remove(), 780);
    }
  }, delayMs);
}

function spawnConfetti() {
  const layer = $('confetti-layer');
  layer.innerHTML = '';
  const colors = ['#FFDD46', '#75F94C', '#53B5F9', '#E93323', '#FFC400', '#ffffff'];
  const emojis = ['★', '✨', '🎉', '🏆', '🔥'];

  // 100 confetti + emoji pieces
  for (let i = 0; i < 100; i++) {
    const p = document.createElement('div');
    if (i % 5 === 0) {
      p.className = 'confetti-emoji';
      p.textContent = emojis[i % emojis.length];
    } else {
      p.className = 'confetti-piece';
      p.style.background = colors[i % colors.length];
    }
    p.style.left = Math.random() * 100 + '%';
    p.style.animationDuration = (1.5 + Math.random() * 1.7).toFixed(2) + 's';
    p.style.animationDelay = (Math.random() * 0.9).toFixed(2) + 's';
    layer.appendChild(p);
  }

  // 4 firework bursts across the screen
  spawnFirework(layer, 22, 24, colors, 60);
  spawnFirework(layer, 78, 22, colors, 280);
  spawnFirework(layer, 50, 16, colors, 520);
  spawnFirework(layer, 32, 34, colors, 820);

  setTimeout(() => { layer.innerHTML = ''; }, 4400);
}

function triggerSuccess() {
  if (rafId) cancelAnimationFrame(rafId);
  endGoldRush();
  clearSavedRun();
  refreshResumeUI();
  SFX.fanfare();
  spawnConfetti();

  const isNewBest = GameState.score > GameState.best;
  if (isNewBest) {
    GameState.best = GameState.score;
    storageSet(STORAGE.BEST, String(GameState.best));
  }

  renderStatsGrid('suc-stats');
  $('suc-new-best').style.display = isNewBest ? 'inline-block' : 'none';
  GameState.lastRun = {
    mode: 'success',
    score: GameState.score,
    level: GameState.level,
    bestCombo: GameState.bestCombo,
    nearMissCount: GameState.nearMissCount,
    isNewBest
  };
  const sucScoreEl = $('suc-score');
  sucScoreEl.classList.remove('pop-finish');
  showScreen('success');

  // Count-up final score + pop finish
  const targetScore = GameState.score;
  const start = performance.now();
  const dur = 750;
  function tickCount(now) {
    const p = Math.min(1, (now - start) / dur);
    sucScoreEl.textContent = Math.floor(targetScore * p).toLocaleString();
    if (p < 1) {
      requestAnimationFrame(tickCount);
    } else {
      sucScoreEl.classList.add('pop-finish');
    }
  }
  requestAnimationFrame(tickCount);
}

function gameLoop(now) {
  if (GameState.screen !== 'playing') return;
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Active timer & Level (= 1 + floor(elapsedActive / 15))
  GameState.elapsedActive += dt;
  const newLevel = 1 + Math.floor(GameState.elapsedActive / 15);
  if (newLevel !== GameState.level) {
    GameState.level = newLevel;
    updateHudLevel();
    if (GameState.targetLevel !== 'endless' && GameState.level >= GameState.targetLevel) {
      GameState.level = GameState.targetLevel;
      updateHudLevel();
      triggerSuccess();
      return;
    }
    endGoldRush();
    goldRushDoneForLevel = false;
    setBiome(GameState.level);
    updateStageWallpaper(GameState.level, false);
    // 4.0 — environment/weather cycle + 5-level 2D ↔ 3D Z-axis view shift
    applyEnvironment(GameState.level);
    if (zRunEnabled()) {
      const nextMode = viewModeForLevel(GameState.level);
      if (nextMode !== GameState.viewMode) switchViewMode(nextMode);
    }
  }

  // Step 3 — Gold Rush: 4.5s bonus rush right before the level completes (10.5s into the level)
  const inLevelT = GameState.elapsedActive - (GameState.level - 1) * 15;
  if (!goldRushActive && !goldRushDoneForLevel && inLevelT >= GOLD_RUSH_START) {
    startGoldRush();
  }
  if (goldRushActive) {
    goldRushTimer -= dt;
    if (goldRushTimer <= 0) endGoldRush();
  }

  // Turbo timer
  if (GameState.turboActive) {
    GameState.turboTimer -= dt;
    GameState.turbo = Math.max(0, (GameState.turboTimer / 6.0) * 100);
    if (GameState.turboTimer <= 0) {
      GameState.turboActive = false;
      GameState.turbo = 0;
    }
    updateTurboLine();
  }

  // 3.0 — Boost dash (2.5s) & zombie freeze (4.0s) timers
  if (boostTimer > 0) {
    boostTimer = Math.max(0, boostTimer - dt);
    if (boostTimer <= 0) updateRunnerVisuals();
  }
  if (freezeTimer > 0) {
    freezeTimer = Math.max(0, freezeTimer - dt);
  }

  // Invulnerability blink (1.1s) & Magnet duration (6s)
  if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
  if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
  GameState.magnetTimer = magnetTimer;

  // 3.0 — Zombie pack chase: closes in unless the pack is Frozen solid
  if (freezeTimer <= 0) {
    zombieDistance = Math.max(0, zombieDistance - getZombieChaseRate() * dt);
  }
  GameState.zombieDistance = zombieDistance;
  if (zombieDistance <= 0) {
    renderZombies(dt);
    triggerGameOver('zombie');
    return;
  }
  if (zombieDistance <= 30) {
    zombieWarnTimer -= dt;
    if (zombieWarnTimer <= 0) {
      SFX.zombieWarn();
      zombieWarnTimer = 1.9;
    }
  } else {
    zombieWarnTimer = 0;
  }
  renderZombies(dt);

  // 3.0 — periodic auto-save (~1s)
  saveTimer += dt;
  if (saveTimer >= 1) {
    saveTimer = 0;
    saveActiveRun();
  }

  const speed = getCurrentSpeed();
  GameState.distance += (speed * dt) / 28;
  stripeOffset = (stripeOffset + speed * dt) % 64;
  if (GameState.viewMode !== 'z3d') groundStripes.style.transform = `translateX(${-stripeOffset}px)`;

  // Runner vertical physics
  const rBotBeforeFall = runnerY + 3; // swept-stomp reference (feet before this frame's fall)
  if (runnerY > 0 || runnerVy !== 0) {
    runnerY += runnerVy * dt;
    runnerVy -= GRAVITY * dt;
    if (runnerY <= 0) {
      runnerY = 0;
      runnerVy = 0;
      jumpsUsed = 0;
      landShakeTimer = 0.16;
      if (fastFallActive) {
        // Fast fall landing sparks
        fastFallActive = false;
        const gx = GameState.viewMode === 'z3d' ? zPlayerScreenX() : getRunnerX();
        spawnSparkBurst(gx, getGroundY() - 2, '#53b5f9');
        spawnSparkBurst(gx + 9, getGroundY() - 2, '#ffdd46');
      }
    }
  }
  renderRunner(dt);
  updateComboPop();

  // 4.0 — 3D Z-axis racing lane branch (same physics, timers, zombies, turbo, powerups)
  if (GameState.viewMode === 'z3d') {
    const ended = updateZ3d(dt, speed, now);
    if (ended) return;
    updateRunnerVisuals();
    drawWeather(dt, now);
    rafId = requestAnimationFrame(gameLoop);
    return;
  }

  // Spawners
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    if (goldRushActive) {
      // Obstacles briefly eased during Gold Rush
      spawnTimer = 0.35;
    } else {
      spawnObstacle();
      const minGap = Math.max(0.78, 1.45 - (GameState.level - 1) * 0.1);
      spawnTimer = minGap + Math.random() * 0.72;
    }
  }
  if (goldRushActive) {
    // Step 3 — concentrated star/coin lines during Gold Rush
    goldRushSpawnTimer -= dt;
    if (goldRushSpawnTimer <= 0) {
      spawnGoldRushLine();
      goldRushSpawnTimer = 0.42;
    }
    if (itemTimer < 0.45) itemTimer = 0.45;
  } else {
    itemTimer -= dt * (GameState.turboActive ? 1.15 : 1);
    if (itemTimer <= 0) {
      // Step 2 — rhythm-guide cadence: 0.68~1.05s (no more 0.28~0.50s coin barrage)
      spawnCollectible();
      itemTimer = 0.68 + Math.random() * 0.37;
    }
  }
  powerupTimer -= dt;
  if (powerupTimer <= 0) {
    spawnPowerup();
    powerupTimer = 9 + Math.random() * 4;
  }

  // Runner hitbox (forgiving slightly inside visual bounds)
  const rx = getRunnerX();
  const rLeft = rx - RUNNER_W * 0.34;
  const rRight = rx + RUNNER_W * 0.34;
  const rBot = runnerY + 3;
  const rTop = runnerY + RUNNER_H - 6;
  const visTop = runnerY + RUNNER_H;
  const visBot = runnerY;

  const mult = GameState.turboActive ? 2 : 1;
  const groundY = getGroundY();
  const tNow = I18N[GameState.lang];
  const magnetOn = magnetTimer > 0;

  for (let i = entities.length - 1; i >= 0; i--) {
    const ent = entities[i];
    let attracted = false;

    // Magnet: pull uncollected coins & stars within 200px smoothly toward the runner
    if (magnetOn && ent.type !== 'obs' && ent.type !== 'powerup' && !ent.collected) {
      const tx = ent.x;
      const ty = ent.y + ent.h * 0.5;
      const ryC = runnerY + RUNNER_H * 0.5;
      const dx = rx - tx;
      const dy = ryC - ty;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 200) {
        const f = Math.min(1, dt * (5 + (1 - dist / 200) * 10));
        ent.x += dx * f;
        ent.y = Math.max(0, ent.y + dy * f);
        attracted = true;
      }
    }
    if (!attracted) ent.x -= speed * dt;

    const entTop = groundY - ent.y - ent.h;
    ent.el.style.transform = `translate3d(${(ent.x - ent.w * 0.5).toFixed(1)}px, ${entTop.toFixed(1)}px, 0)`;

    const pad = ent.type === 'powerup' ? 12 : ent.type === 'obs' ? 0 : 10;
    const eLeft = ent.x - ent.w * (ent.type === 'obs' ? 0.42 : 0.72);
    const eRight = ent.x + ent.w * (ent.type === 'obs' ? 0.42 : 0.72);
    const eBot = ent.y - pad;
    const eTop = ent.y + ent.h + pad;

    const overlap = rRight > eLeft && rLeft < eRight && rTop > eBot && rBot < eTop;

    if (ent.type === 'obs') {
      // Track the closest vertical gap while passing (for Near Miss, <= 22px)
      if (!ent.passed && eRight > rLeft && eLeft < rRight) {
        let gap;
        if (visTop <= ent.y) gap = ent.y - visTop;
        else if (visBot >= ent.y + ent.h) gap = visBot - (ent.y + ent.h);
        else gap = 0;
        if (gap < ent.minGap) ent.minGap = gap;
      }
      if (overlap) {
        // Step 1 — Stomp: descending onto the obstacle top (rBot >= eTop - 16, swept) crushes it
        if (runnerVy < 0 && (rBot >= eTop - 16 || rBotBeforeFall >= eTop - 16)) {
          ent.passed = true;
          triggerStomp(ent, groundY, rx);
          entities.splice(i, 1);
          continue;
        }
        // Step 1 — Turbo/Boost invincible dash smashes obstacles without losing hearts/shield
        if (GameState.turboActive || boostTimer > 0) {
          ent.passed = true;
          triggerSmash(ent, groundY, rx);
          entities.splice(i, 1);
          continue;
        }
        if (invulnTimer <= 0) {
          ent.passed = true;
          const over = handleObstacleHit();
          if (over) return;
        }
        continue;
      }
      if (!ent.passed && eRight < rLeft) {
        ent.passed = true;
        const pts = 10 * mult;
        GameState.score += pts;
        GameState.combo += 1;
        if (GameState.combo > GameState.bestCombo) GameState.bestCombo = GameState.combo;
        addTurbo(12);
        SFX.clear();
        const isNearMiss = ent.minGap > 0 && ent.minGap <= 22 && invulnTimer <= 0;
        if (isNearMiss) {
          GameState.nearMissCount += 1;
          GameState.score += 150;
          addTurbo(18);
          SFX.nearMiss();
          showFloatPop(rx, groundY - RUNNER_H - runnerY - 16, 'NEAR MISS! +150', '#FFC400');
        } else {
          showFloatPop(rx, groundY - RUNNER_H - runnerY - 12, `+${pts}`, '#75F94C');
        }
        updateHudScore();
      }
    } else if (ent.type === 'powerup') {
      if (overlap) {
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
    } else if (!ent.collected && overlap) {
      ent.collected = true;
      const nowMs = performance.now();
      if (nowMs - lastCollectTime < 850) {
        coinStreak = Math.min(STREAK_PITCHES.length - 1, coinStreak + 1);
      } else {
        coinStreak = 0;
      }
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

    if (ent.x < -80) {
      if (ent.type === 'obs') releaseObstacle(ent);
      else if (ent.type === 'powerup') releasePowerup(ent);
      else releaseToken(ent);
      entities.splice(i, 1);
    }
  }

  updateRunnerVisuals();
  if (typeof renderSide3d === 'function') renderSide3d(now);
  drawWeather(dt, now);
  rafId = requestAnimationFrame(gameLoop);
}

