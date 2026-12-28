// ===== Joshua Run · jr-zrun-three.js — Phase 1: Three.js WebGL core + procedural noise / normal / roughness (PBR) =====
// ES module (loaded with <script type="module"> after the 6 classic scripts). Provides window.JoshuaRunGL:
//   isAvailable() / isActive() / renderFrame(now) / getInfo() / simulateContextLoss() / forceFallback(reason)
// Phase 1 scope: ① procedural noise albedo/height (tileable fBM, offscreen canvas) · ② Sobel normal maps with
// 3-lane track grooves · ③ roughness map (ice 0.08–0.20 / snow 0.72–0.92 / tracks·road·rock 0.85–0.96).
// The existing 2D Canvas Z-run renderer stays intact and is the automatic fallback (zero black screen).

import * as THREE from 'three';

const JR_GL_VERSION = 'phase1-1.0';

// ---------- world mapping (read-only view over the classic global game state) ----------
const GL_ROAD_W = 5.0;
const GL_ROAD_HALF = GL_ROAD_W / 2;
const GL_LANE_W = GL_ROAD_W / 3;   // lane centers line up with the 3-lane groove pattern in the road texture (u = (lane+0.5)/3)
const GL_PX = 0.04;                // game px → world units for widths/depths/heights (RUNNER_H 50.4px → ~2.0 units)
const GL_Y = 0.028;                // vertical (jump / aerial) scale — keeps the 2.46× body-height jump readable in perspective
const GL_ROAD_LEN = 240;
const GL_ROAD_Z_CENTER = 12 - GL_ROAD_LEN / 2;
const GL_ROAD_TILE = 10;           // world units per road texture tile (repeat.y = 24)
const GL_TERRAIN_LEN = 260;
const GL_TERRAIN_TILE = 13;        // repeat.y = 20
const GL_PROP_SPAN = 120;
const GL_PROP_MIN_Z = -104;

// ---------- env themes: existing 4 environments (day / night / desert / winter) ----------
const ENV_CFG = {
  day: {
    label: '도로/아스팔트 · 초원',
    sky: ['#0d63d6', '#4fb2ff', '#c9edff'], horizon: '#c9edff', fog: '#b7e2fb',
    hemiSky: '#cfeaff', hemiGround: '#4f7a40', hemiInt: 0.9,
    dirColor: '#fff0c2', dirInt: 2.0, dirPos: [-7, 15, 7],
    ambient: '#ffffff', ambientInt: 0.12, exposure: 0.95,
    sunColor: '#fff2a0', sunPos: [34, 44, -140], sunSize: 5.5, sunHalo: true,
    stars: false, clouds: true, cloudColor: '#ffffff', cloudOpacity: 0.85,
    curb: '#7d859c', rail: '#ffdd46', rail2: '#ffffff', dash: '#ffffff',
    lamp: '#fff3b0', normalScale: 1.15, detailScale: 0.55,
    envMapIntensity: 0.5,
    propTint: null, terrain: 'grass',
    props: { trees: 16, lamps: 8, rocks: 12, cacti: 0, snow: false, posts: 24 },
    mountain: '#5f8fc4'
  },
  night: {
    label: '얼음/빙판 · 네온 야간',
    sky: ['#020518', '#0a1848', '#1b3a86'], horizon: '#122a66', fog: '#0a1640',
    hemiSky: '#4b78ff', hemiGround: '#0a0f2c', hemiInt: 0.75,
    dirColor: '#8fd8ff', dirInt: 2.1, dirPos: [6, 13, 9],
    ambient: '#6f90ff', ambientInt: 0.12, exposure: 1.05,
    sunColor: '#e8f1ff', sunPos: [28, 42, -140], sunSize: 5, sunHalo: true,
    stars: true, clouds: false, cloudColor: '#7f9bff', cloudOpacity: 0.25,
    curb: '#28346a', rail: '#53f9e6', rail2: '#ff5ea8', dash: '#53f9e6',
    lamp: '#53f9e6', normalScale: 1.45, detailScale: 0.72,
    envMapIntensity: 1.0,
    propTint: '#2a6a72', terrain: 'ice',
    props: { trees: 8, lamps: 14, rocks: 14, cacti: 0, snow: false, posts: 24 },
    mountain: '#1c2f6e'
  },
  desert: {
    label: '사막 · 황토 트랙',
    sky: ['#e2551b', '#ff9a3e', '#ffdf90'], horizon: '#ffc874', fog: '#ffc47a',
    hemiSky: '#ffd49a', hemiGround: '#7c4518', hemiInt: 0.9,
    dirColor: '#ffc46a', dirInt: 2.2, dirPos: [-12, 11, 8],
    ambient: '#ffcf94', ambientInt: 0.12, exposure: 0.93,
    sunColor: '#ffe9a0', sunPos: [-40, 20, -145], sunSize: 7.5, sunHalo: true,
    stars: false, clouds: false, cloudColor: '#ffe0b0', cloudOpacity: 0.4,
    curb: '#b07a3c', rail: '#ffe066', rail2: '#ff7b1c', dash: '#fff2c4',
    lamp: '#ffdd88', normalScale: 1.3, detailScale: 0.62,
    envMapIntensity: 0.55,
    propTint: null, terrain: 'sand',
    props: { trees: 0, lamps: 4, rocks: 14, cacti: 14, snow: false, posts: 24 },
    mountain: '#b05e2c'
  },
  winter: {
    label: '눈/설원 · 아이스 패치',
    sky: ['#1f74e0', '#6db9ff', '#dff4ff'], horizon: '#d6efff', fog: '#c2e5fb',
    hemiSky: '#d8f0ff', hemiGround: '#7ba3c4', hemiInt: 0.95,
    dirColor: '#fffaf0', dirInt: 2.15, dirPos: [-6, 15, 8],
    ambient: '#cfe8ff', ambientInt: 0.14, exposure: 0.93,
    sunColor: '#fff4c8', sunPos: [30, 40, -140], sunSize: 5.2, sunHalo: true,
    stars: false, clouds: true, cloudColor: '#ffffff', cloudOpacity: 0.9,
    curb: '#cfe6fa', rail: '#7fe3ff', rail2: '#ffffff', dash: '#ffffff',
    lamp: '#bfefff', normalScale: 1.35, detailScale: 0.68,
    envMapIntensity: 0.8,
    propTint: null, terrain: 'snow',
    props: { trees: 18, lamps: 10, rocks: 12, cacti: 0, snow: true, posts: 24 },
    mountain: '#9cc4e6'
  }
};

// ---------- procedural noise (tileable value-noise fBM on a wrapped lattice) ----------
function hash2(x, y, seed) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const px = ((xi % period) + period) % period, py = ((yi % period) + period) % period;
  const px1 = (px + 1) % period, py1 = (py + 1) % period;
  const a = hash2(px, py, seed), b = hash2(px1, py, seed);
  const c = hash2(px, py1, seed), d = hash2(px1, py1, seed);
  const ab = a + (b - a) * sx, cd = c + (d - c) * sx;
  return ab + (cd - ab) * sy;
}
function fbm(u, v, basePeriod, octaves, seed) {
  let amp = 1, sum = 0, norm = 0, p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(u * p, v * p, p, seed + o * 31);
    norm += amp; amp *= 0.5; p *= 2;
  }
  return sum / norm;
}
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function smoothstep(a, b, x) { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
function mix(a, b, t) { return a + (b - a) * t; }
function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

// Sobel normal conversion (wrapped 3×3) → RGBA Uint8ClampedArray
function heightToNormal(height, size, strength) {
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    const yU = (y - 1 + size) % size, yD = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xL = (x - 1 + size) % size, xR = (x + 1) % size;
      const tl = height[yU * size + xL], tc = height[yU * size + x], tr = height[yU * size + xR];
      const ml = height[y * size + xL], mr = height[y * size + xR];
      const bl = height[yD * size + xL], bc = height[yD * size + x], br = height[yD * size + xR];
      const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      let nx = -gx * strength, ny = gy * strength, nz = 1;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const o = (y * size + x) * 4;
      out[o] = (nx * 0.5 + 0.5) * 255;
      out[o + 1] = (ny * 0.5 + 0.5) * 255;
      out[o + 2] = (nz * 0.5 + 0.5) * 255;
      out[o + 3] = 255;
    }
  }
  return out;
}

function makeCanvasPixels(rgba, size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  img.data.set(rgba);
  ctx.putImageData(img, 0, 0);
  return c;
}

function statRange() { return { min: 1, max: 0 }; }
function feedStat(st, v) { if (v < st.min) st.min = v; if (v > st.max) st.max = v; }
function round3(v) { return Math.round(v * 1000) / 1000; }

// ---------- ① road albedo/height + ② normal + ③ roughness (3 lanes × 2 wheel ruts, ice patches, snow) ----------
const ROAD_TEX_CFG = {
  day: {
    seed: 11, base: [64, 70, 86], grain: 24, midVar: 20, patchVar: 22, patchMul: [1, 1, 1.08],
    groove: [36, 39, 50], rutDepth: 0.24, ice: false, iceColor: [170, 220, 246],
    roughBase: [0.85, 0.94], roughGroove: [0.85, 0.96],
    normalStrength: 3.4, sparkle: false, speckle: true, speckleHi: 0.7
  },
  night: {
    seed: 23, base: [28, 40, 84], grain: 16, midVar: 16, patchVar: 36, patchMul: [0.7, 1.1, 1.55],
    groove: [12, 16, 32], rutDepth: 0.34, ice: true, iceLo: 0.47, iceHi: 0.62, iceColor: [118, 190, 248],
    roughBase: [0.72, 0.92], roughGroove: [0.85, 0.96],
    normalStrength: 4.2, sparkle: true, speckle: false, speckleHi: 0.8
  },
  desert: {
    seed: 37, base: [168, 116, 68], grain: 20, midVar: 22, patchVar: 28, patchMul: [1.08, 1.0, 0.88],
    groove: [110, 72, 40], rutDepth: 0.30, ice: false, iceColor: [170, 220, 246],
    roughBase: [0.85, 0.94], roughGroove: [0.85, 0.96],
    normalStrength: 3.8, sparkle: false, speckle: false, speckleHi: 0.8
  },
  winter: {
    seed: 53, base: [208, 224, 244], grain: 12, midVar: 20, patchVar: 38, patchMul: [-1.05, -0.65, 0.06],
    groove: [98, 130, 176], rutDepth: 0.44, ice: true, iceLo: 0.51, iceHi: 0.62, iceColor: [112, 188, 246],
    roughBase: [0.72, 0.92], roughGroove: [0.85, 0.96],
    normalStrength: 4.0, sparkle: true, speckle: false, speckleHi: 0.8
  }
};

function generateRoadTextures(env) {
  const cfg = ROAD_TEX_CFG[env];
  const N = 256;
  const albedo = new Uint8ClampedArray(N * N * 4);
  const normalOnly = new Uint8ClampedArray(N * N * 4);
  const roughOnly = new Uint8ClampedArray(N * N * 4);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);
  const rutA = new Float32Array(N * N);
  const iceA = new Float32Array(N * N);
  const stAll = statRange(), stIce = statRange(), stGroove = statRange(), stBase = statRange();
  let iceCount = 0, grooveCount = 0;

  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N;
    for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / N;
      const i = y * N + x;
      // tuned octave counts: keeps the same visual character while halving boot-time noise work
      const nBig = fbm(u, v, 5, 3, cfg.seed);
      const nMid = fbm(u, v, 18, 2, cfg.seed + 101);
      const nFine = fbm(u, v, 64, 2, cfg.seed + 211);
      const wob = (nBig - 0.5) * 0.05;

      // 3 lanes × 2 wheel ruts (3-lane track grooves); lane centers at 1/6, 1/2, 5/6
      let rut = 0;
      for (let l = 0; l < 3; l++) {
        const c = (l + 0.5) / 3;
        for (let s = -1; s <= 1; s += 2) {
          const d = Math.abs(u - (c + s * 0.086 + wob));
          const g = 1 - smoothstep(0.014, 0.052, d);
          if (g > rut) rut = g;
        }
      }
      let ice = 0;
      if (cfg.ice) {
        const iceN = fbm(u, v, 4, 2, cfg.seed + 419);
        ice = smoothstep(cfg.iceLo, cfg.iceHi, iceN) * (1 - rut * 0.9);
        ice = smoothstep(0.25, 0.75, ice); // full-blend interior so ice pixels carry the 0.08–0.20 roughness
      }
      rutA[i] = rut; iceA[i] = ice;

      // ---- height (fBM + ruts carved + smooth ice patches) ----
      let h = 0.32 + nMid * 0.30 + nFine * 0.24 + nBig * 0.14;
      h -= rut * cfg.rutDepth;
      if (cfg.ice) {
        const cr = 1 - Math.abs(nMid - 0.5) * 2;
        const crack = Math.pow(clamp01(cr), 7) * 0.16;
        const iceH = 0.52 + crack - 0.04 * nFine;
        h = mix(h, iceH, ice);
      }
      height[i] = clamp01(h);

      // ---- albedo ----
      const grain = (nFine - 0.5) * cfg.grain + (nMid - 0.5) * cfg.midVar;
      let col = [cfg.base[0] + grain, cfg.base[1] + grain, cfg.base[2] + grain];
      const patch = (nBig - 0.5) * cfg.patchVar;
      col[0] += patch * cfg.patchMul[0]; col[1] += patch * cfg.patchMul[1]; col[2] += patch * cfg.patchMul[2];
      // ruts darken
      col = mix3(col, [cfg.groove[0] + (nFine - 0.5) * 10, cfg.groove[1] + (nFine - 0.5) * 10, cfg.groove[2] + (nFine - 0.5) * 10], rut * 0.88);
      // ice patch color
      if (cfg.ice) {
        const ic = [cfg.iceColor[0] + (nFine - 0.5) * 14, cfg.iceColor[1] + (nFine - 0.5) * 14, cfg.iceColor[2] + (nFine - 0.5) * 10];
        col = mix3(col, ic, ice);
      }
      if (cfg.speckle && nFine > cfg.speckleHi) { col[0] += 34; col[1] += 34; col[2] += 36; }
      if (cfg.sparkle && ice > 0.45 && nFine > 0.76) { col[0] = Math.min(255, col[0] + 80); col[1] = Math.min(255, col[1] + 78); col[2] = Math.min(255, col[2] + 70); }
      const o = i * 4;
      albedo[o] = col[0]; albedo[o + 1] = col[1]; albedo[o + 2] = col[2]; albedo[o + 3] = 255;

      // ---- roughness (③) ----
      // base: snow 0.72–0.92 · road/asphalt/desert 0.85–0.94
      const baseN = clamp01(0.5 + (nMid - 0.5) * 0.9 + (nFine - 0.5) * 0.45);
      const baseR = mix(cfg.roughBase[0], cfg.roughBase[1], baseN);
      // ruts/rubber/track groove: 0.85–0.96
      const grooveN = clamp01((nFine - 0.15) / 0.7);
      const grooveR = mix(cfg.roughGroove[0], cfg.roughGroove[1], grooveN);
      // ice patch: 0.08–0.20
      const iceN2 = clamp01((nFine - 0.2) / 0.6);
      const iceR = mix(0.08, 0.20, iceN2);
      let ro = mix(baseR, grooveR, rut);
      if (cfg.ice) ro = mix(ro, iceR, ice);
      ro = clamp(ro, 0.08, 0.96);
      rough[i] = ro;

      // stats (pure zones only: fully blended ice patch · full tire groove · untouched base snow/road)
      feedStat(stAll, ro);
      if (cfg.ice && ice >= 0.999) { feedStat(stIce, ro); iceCount++; }
      else if (rut >= 0.999 && ice <= 0.001) { feedStat(stGroove, ro); grooveCount++; }
      else if (ice <= 0.001 && rut <= 0.001) { feedStat(stBase, ro); }

      const rv = Math.round(ro * 255);
      roughOnly[o] = rv; roughOnly[o + 1] = rv; roughOnly[o + 2] = rv; roughOnly[o + 3] = 255;
    }
  }

  const normal = heightToNormal(height, N, cfg.normalStrength);
  // normalOnly array is filled by heightToNormal → copy into its own canvas later (used directly)
  const stats = {
    size: N,
    all: { min: round3(stAll.min), max: round3(stAll.max) },
    ice: iceCount ? { min: round3(stIce.min), max: round3(stIce.max), pixels: iceCount } : null,
    groove: grooveCount ? { min: round3(stGroove.min), max: round3(stGroove.max), pixels: grooveCount } : null,
    base: { min: round3(stBase.min), max: round3(stBase.max) }
  };
  return {
    mapCanvas: makeCanvasPixels(albedo, N),
    normalCanvas: makeCanvasPixels(normal, N),
    roughCanvas: makeCanvasPixels(roughOnly, N),
    stats,
    canvasPx: N
  };
}

// ---------- terrain (side ground) textures per environment ----------
function generateTerrainTextures(env) {
  const N = 128;
  const albedo = new Uint8ClampedArray(N * N * 4);
  const roughOnly = new Uint8ClampedArray(N * N * 4);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);
  const stAll = statRange(), stIce = statRange(), stBase = statRange();
  const kind = ENV_CFG[env].terrain;
  const seed = 700 + (env === 'day' ? 1 : env === 'night' ? 2 : env === 'desert' ? 3 : 4) * 61;

  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N;
    for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / N;
      const i = y * N + x;
      const nBig = fbm(u, v, 4, 3, seed);
      const nMid = fbm(u, v, 14, 2, seed + 37);
      const nFine = fbm(u, v, 48, 2, seed + 89);
      let col, h, ro;
      if (kind === 'grass') {
        const g = 0.5 + (nBig - 0.5) * 1.2 + (nMid - 0.5) * 0.5;
        col = [mix(38, 118, g) + (nFine - 0.5) * 26, mix(104, 186, g) + (nFine - 0.5) * 30, mix(46, 82, g) + (nFine - 0.5) * 16];
        if (nFine > 0.66) { col[0] += 34; col[1] += 38; col[2] += 8; }
        h = 0.35 + nMid * 0.35 + nFine * 0.3;
        ro = mix(0.85, 0.95, clamp01(0.5 + (nMid - 0.5) * 0.9 + (nFine - 0.5) * 0.5));
      } else if (kind === 'snow') {
        const blue = clamp01((nBig - 0.32) * 1.7);
        col = [mix(236, 178, blue) + (nFine - 0.5) * 12, mix(246, 208, blue) + (nFine - 0.5) * 12, mix(255, 244, blue) + (nFine - 0.5) * 12];
        if (nFine > 0.82) { col[0] = 255; col[1] = 255; col[2] = 255; }
        h = 0.42 + nBig * 0.26 + nMid * 0.22 + nFine * 0.10;
        ro = mix(0.72, 0.92, clamp01(0.5 + (nMid - 0.5) * 1.0 + (nFine - 0.5) * 0.55));
      } else if (kind === 'sand') {
        const ripple = Math.sin((v * 22 + nBig * 5.5) * Math.PI * 2) * 0.5 + 0.5;
        const g = 0.5 + (nBig - 0.5) * 0.9 + (nMid - 0.5) * 0.5;
        col = [mix(190, 240, g) + (nFine - 0.5) * 16, mix(140, 190, g) + (nFine - 0.5) * 14, mix(82, 122, g) + (nFine - 0.5) * 10];
        if (nFine > 0.76) { col[0] += 22; col[1] += 20; col[2] += 12; }
        h = 0.35 + ripple * 0.28 + nMid * 0.22 + nFine * 0.15;
        ro = mix(0.85, 0.95, clamp01(0.5 + (nMid - 0.5) * 0.8 + (nFine - 0.5) * 0.4));
      } else { // ice tundra (night)
        const iceRaw = smoothstep(0.50, 0.64, fbm(u, v, 3, 2, seed + 211));
        const ice = smoothstep(0.25, 0.75, iceRaw);
        col = mix3([22, 36, 78], [84, 168, 246], ice);
        col[0] += (nFine - 0.5) * 14; col[1] += (nFine - 0.5) * 16; col[2] += (nFine - 0.5) * 14;
        h = mix(0.35 + nMid * 0.35 + nFine * 0.25, 0.5 + (nFine - 0.5) * 0.06, ice);
        const snowR = mix(0.72, 0.92, clamp01(0.5 + (nMid - 0.5) * 0.9 + (nFine - 0.5) * 0.5));
        const iceR = mix(0.08, 0.20, clamp01((nFine - 0.2) / 0.6));
        ro = mix(snowR, iceR, ice);
        feedStat(stAll, ro);
        if (ice >= 0.999) feedStat(stIce, ro);
        else if (ice <= 0.001) feedStat(stBase, ro);
        const o = i * 4;
        albedo[o] = col[0]; albedo[o + 1] = col[1]; albedo[o + 2] = col[2]; albedo[o + 3] = 255;
        height[i] = clamp01(h);
        rough[i] = clamp(ro, 0.08, 0.92);
        const rv = Math.round(rough[i] * 255);
        roughOnly[o] = rv; roughOnly[o + 1] = rv; roughOnly[o + 2] = rv; roughOnly[o + 3] = 255;
        continue;
      }
      feedStat(stAll, ro);
      feedStat(stBase, ro);
      const o = i * 4;
      albedo[o] = col[0]; albedo[o + 1] = col[1]; albedo[o + 2] = col[2]; albedo[o + 3] = 255;
      height[i] = clamp01(h);
      rough[i] = clamp(ro, 0.72, 0.95);
      const rv = Math.round(rough[i] * 255);
      roughOnly[o] = rv; roughOnly[o + 1] = rv; roughOnly[o + 2] = rv; roughOnly[o + 3] = 255;
    }
  }
  const normal = heightToNormal(height, N, kind === 'snow' ? 2.6 : kind === 'ice' ? 3.0 : 2.2);
  return {
    mapCanvas: makeCanvasPixels(albedo, N),
    normalCanvas: makeCanvasPixels(normal, N),
    roughCanvas: makeCanvasPixels(roughOnly, N),
    stats: {
      size: N, kind,
      all: { min: round3(stAll.min), max: round3(stAll.max) },
      ice: stIce.max > 0 ? { min: round3(stIce.min), max: round3(stIce.max) } : null,
      base: { min: round3(stBase.min), max: round3(stBase.max) }
    }
  };
}

// ---------- shared detail normal map (Sobel) for obstacles / runner / props ----------
function generateDetailNormal(size) {
  const N = size;
  const height = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N;
    for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / N;
      height[y * N + x] = 0.5 + (fbm(u, v, 8, 4, 9001) - 0.5) * 0.85 + (fbm(u, v, 32, 2, 9067) - 0.5) * 0.35;
    }
  }
  return makeCanvasPixels(heightToNormal(height, N, 3.0), N);
}

// ---------- environment map (6-face cube from gradient canvases) + sky dome gradient ----------
function makeSkyGradientCanvas(colors, horizon, size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, size);
  // The horizon sits at v=0.5 of the sky sphere (canvas y 0.50 after flipY). The in-game camera only shows
  // roughly 0–20° elevation → canvas y 0.39–0.50, so the zenith→horizon ramp is mapped into that band.
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.38, colors[0]);
  g.addColorStop(0.44, colors[1]);
  g.addColorStop(0.485, colors[2]);
  g.addColorStop(0.51, horizon);
  g.addColorStop(1, horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}
function makeCubeEnv(colors, horizon, ground) {
  const size = 32;
  const side = makeSkyGradientCanvas(colors, horizon, size);
  const top = document.createElement('canvas'); top.width = top.height = size;
  let ctx = top.getContext('2d'); ctx.fillStyle = colors[0]; ctx.fillRect(0, 0, size, size);
  const bottom = document.createElement('canvas'); bottom.width = bottom.height = size;
  ctx = bottom.getContext('2d'); ctx.fillStyle = ground; ctx.fillRect(0, 0, size, size);
  // order: +X, -X, +Y, -Y, +Z, -Z
  const cube = new THREE.CubeTexture([side, side, top, bottom, side, side]);
  cube.colorSpace = THREE.SRGBColorSpace;
  cube.needsUpdate = true;
  return cube;
}

// ============================================================================
// Runtime state
// ============================================================================
let initialized = false;
let initStarted = false;
let failed = false;
let failureReason = '';
let contextLost = false;
let activeFlag = false;
let renderCount = 0;
let initMs = 0;
let initBreakdown = null;
let lastError = '';
let renderer = null;
let scene = null;
let camera = null;
let glCanvas = null;
let stageElRef = null;
let currentEnv = '';

let lights = null;
let skyMesh = null, sunMesh = null, sunHalo = null, starsPoints = null;
let clouds = [];
let mountains = null, mountainMat = null;
let roadMesh = null, terrainMesh = null, curbL = null, curbR = null, railL = null, railR = null;
let curbMat = null, railMat = null, dashMat = null, postMat = null, lampHeadMat = null;
let dashInst = null, postInst = null;
let propInst = null; // { treeTrunk, treeLower, treeUpper, snowLower, snowUpper, rock, lampPole, lampHead, cactusBody, cactusArm }
let propSlots = null;
let envAssets = null;   // env -> materials/textures/fog/cube
let envDebug = null;    // env -> texture stats + flags
let detailNormalTex = null;
let detailMats = [];    // { mat, factor } for env normal-scale tuning

let pools = null;       // entity mesh pools
let player = null;      // runner rig
let zombiePool = [];
let tmpDummy = null;
let tmpColor = null;
let tmpVecA = null;
let tmpVecB = null;

let roadScroll = 0;
let lastRoadDist = 0;
let lastW = 0, lastH = 0, lastDpr = 0;
let lastVisiblePool = [];
let faceTex = null;
let lastPalette = { jacket: '', accent: '', cap: '', hair: '' };

// ============================================================================
// Public adapter — window.JoshuaRunGL
// ============================================================================
function isAvailable() {
  if (!initialized || failed || contextLost || !renderer || !glCanvas) return false;
  try { return !!renderer.getContext(); } catch (e) { return false; }
}
function isActive() {
  if (!isAvailable() || !activeFlag) return false;
  try { return typeof GameState !== 'undefined' && GameState.viewMode === 'z3d'; } catch (e) { return false; }
}

function failGL(reason) {
  failureReason = reason || 'error';
  if (reason === 'contextlost') { contextLost = true; } else { failed = true; }
  activeFlag = false;
  if (stageElRef && stageElRef.classList) stageElRef.classList.remove('zr-gl-active');
  // Automatic fallback: repaint the existing Canvas 2D renderer immediately (next tick avoids re-entrancy)
  try {
    window.setTimeout(function () {
      try { if (typeof window.renderZ3d === 'function') window.renderZ3d(performance.now()); } catch (e) { /* ignore */ }
    }, 0);
  } catch (e) { /* ignore */ }
}

function renderFrame(nowArg) {
  if (!isAvailable()) return false;
  try {
    if (typeof GameState === 'undefined' || GameState.viewMode !== 'z3d') return false;
    if (typeof stageMetrics === 'undefined') return false;
    const w = Math.max(1, Math.round(stageMetrics.w || 0));
    const h = Math.max(1, Math.round(stageMetrics.h || 0));
    if (w < 2 || h < 2) return false;
    resizeIfNeeded(w, h);
    const now = (typeof nowArg === 'number') ? nowArg : performance.now();
    const env = (ENV_CFG[GameState.biomeEnv]) ? GameState.biomeEnv : 'day';
    if (env !== currentEnv) applyEnv(env);
    updateScene(now);
    renderer.render(scene, camera);
    renderCount++;
    if (!activeFlag) {
      activeFlag = true;
      if (stageElRef && stageElRef.classList) stageElRef.classList.add('zr-gl-active');
    }
    return true;
  } catch (err) {
    lastError = String((err && err.message) || err);
    failGL('render-exception');
    return false;
  }
}

function simulateContextLoss() {
  if (!isAvailable()) return false;
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) { ext.loseContext(); return true; }
  } catch (e) { /* ignore */ }
  failGL('contextlost');
  return false;
}

function forceFallback(reason) {
  failGL(reason || 'manual-fallback');
  return true;
}

function getInfo() {
  const mat = envAssets && envAssets[currentEnv] ? envAssets[currentEnv] : null;
  let canvasDisplay = '';
  if (glCanvas && window.getComputedStyle) { try { canvasDisplay = window.getComputedStyle(glCanvas).display; } catch (e) { /* ignore */ } }
  return {
    version: JR_GL_VERSION,
    initialized,
    initMs: Math.round(initMs),
    initBreakdown: initBreakdown,
    available: isAvailable(),
    active: isActive(),
    failed,
    failureReason,
    contextLost,
    lastError,
    renderCount,
    env: currentEnv,
    envLabel: ENV_CFG[currentEnv] ? ENV_CFG[currentEnv].label : '',
    viewMode: (typeof GameState !== 'undefined') ? GameState.viewMode : '',
    screen: (typeof GameState !== 'undefined') ? GameState.screen : '',
    canvas: glCanvas ? {
      id: glCanvas.id,
      cssDisplay: canvasDisplay,
      width: glCanvas.width,
      height: glCanvas.height,
      pixelRatio: renderer ? renderer.getPixelRatio() : 0
    } : null,
    renderer: renderer ? {
      antialias: true,
      powerPreference: 'high-performance',
      pixelRatioCap: 2,
      toneMapping: 'ACESFilmic',
      outputColorSpace: 'srgb'
    } : null,
    textures: mat ? {
      env: currentEnv,
      road: {
        map: !!(mat.roadMat.map && mat.roadMat.map.image),
        normalMap: !!(mat.roadMat.normalMap && mat.roadMat.normalMap.image),
        roughnessMap: !!(mat.roadMat.roughnessMap && mat.roadMat.roughnessMap.image),
        mapSize: mat.roadMat.map && mat.roadMat.map.image ? mat.roadMat.map.image.width : 0,
        normalScale: mat.roadMat.normalScale ? mat.roadMat.normalScale.x : 0,
        repeat: mat.roadTex ? [mat.roadTex[0].repeat.x, mat.roadTex[0].repeat.y] : null,
        offsetY: mat.roadTex ? mat.roadTex[0].offset.y : 0,
        roughness: mat.roadStats
      },
      terrain: {
        map: !!(mat.terrainMat.map && mat.terrainMat.map.image),
        normalMap: !!(mat.terrainMat.normalMap && mat.terrainMat.normalMap.image),
        roughnessMap: !!(mat.terrainMat.roughnessMap && mat.terrainMat.roughnessMap.image),
        mapSize: mat.terrainMat.map && mat.terrainMat.map.image ? mat.terrainMat.map.image.width : 0,
        normalScale: mat.terrainMat.normalScale ? mat.terrainMat.normalScale.x : 0,
        roughness: mat.terrainStats
      },
      detailNormal: !!(detailNormalTex && detailNormalTex.image)
    } : null,
    allEnvTextures: envDebug,
    materials: {
      coinMetalness: pools ? pools.coinMat.metalness : 0,
      coinRoughness: pools ? pools.coinMat.roughness : 0,
      normalScale: mat && mat.roadMat.normalScale ? mat.roadMat.normalScale.x : 0
    },
    lights: lights ? {
      hemi: lights.hemi.intensity, dir: lights.dir.intensity, ambient: lights.ambient.intensity
    } : null,
    scroll: Math.round(roadScroll * 100) / 100,
    counts: {
      sceneChildren: scene ? scene.children.length : 0,
      poolMeshes: pools ? pools.allMeshes.length : 0
    }
  };
}

window.JoshuaRunGL = {
  version: JR_GL_VERSION,
  isAvailable,
  isActive,
  renderFrame,
  getInfo,
  simulateContextLoss,
  forceFallback
};

// ============================================================================
// Init (boot-time only: all canvases/textures/meshes are created here → 0 DOM creation during play)
// ============================================================================
// Quiet WebGL2 probe: if the browser cannot give us a context, skip WebGLRenderer entirely so Three.js
// never logs a console error — the game simply stays on the Canvas 2D renderer.
function probeWebGL2() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch (e) {
    return false;
  }
}

function initGL() {
  if (initStarted) return;
  initStarted = true;
  const initT0 = performance.now();
  try {
    if (typeof GameState === 'undefined' || typeof stageMetrics === 'undefined') { failed = true; failureReason = 'game-not-ready'; return; }
    glCanvas = document.getElementById('zrun-gl-canvas');
    stageElRef = document.getElementById('stage');
    if (!glCanvas || !stageElRef) { failed = true; failureReason = 'canvas-missing'; return; }
    if (!probeWebGL2()) { failed = true; failureReason = 'webgl-unavailable'; return; }
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true
      });
    } catch (e) {
      renderer = null;
      failed = true; failureReason = 'webgl-unavailable';
      return;
    }
    if (!renderer || !renderer.getContext()) { failed = true; failureReason = 'webgl-context-null'; return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;

    glCanvas.addEventListener('webglcontextlost', function (e) {
      try { e.preventDefault(); } catch (err) { /* ignore */ }
      failGL('contextlost');
    }, false);
    glCanvas.addEventListener('webglcontextrestored', function () {
      // Stay on the 2D fallback for this session once the context was lost (safest, zero black screen)
      contextLost = true;
    }, false);

    tmpDummy = new THREE.Object3D();
    tmpColor = new THREE.Color();
    tmpVecA = new THREE.Vector3();
    tmpVecB = new THREE.Vector3();

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, 0.462, 0.1, 600);
    camera.position.set(0, 4.8, 10.5);
    camera.lookAt(0, 1.05, -8);

    let tMark = performance.now();
    buildEnvAssets();          // ①②③ textures for all 4 envs + sky cubes (boot only)
    const tEnv = performance.now();
    buildSceneBasics();        // lights, sky, sun, stars, clouds, terrain, road, curbs, rails, instanced props/dashes
    const tScene = performance.now();
    buildPools();              // entity pools mapped from `entities` (coins, stars, powerups, 9 obstacle kinds)
    const tPools = performance.now();
    buildPlayer();             // runner rig with face texture
    buildZombies();
    const tRest = performance.now();
    initBreakdown = { textures: Math.round(tEnv - tMark), scene: Math.round(tScene - tEnv), pools: Math.round(tPools - tScene), runner: Math.round(tRest - tPools) }; tMark = tRest;
    applyEnv(ENV_CFG[GameState.biomeEnv] ? GameState.biomeEnv : 'day');
    resizeIfNeeded(Math.max(1, stageMetrics.w | 0), Math.max(1, stageMetrics.h | 0));
    initialized = true;
    initMs = performance.now() - initT0;
  } catch (e) {
    lastError = String((e && e.message) || e);
    failed = true;
    failureReason = failureReason || 'init-exception';
    initialized = false;
    try { if (renderer && renderer.dispose) renderer.dispose(); } catch (err) { /* ignore */ }
    renderer = null;
  }
}

function resizeIfNeeded(w, h) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (w === lastW && h === lastH && dpr === lastDpr) return;
  lastW = w; lastH = h; lastDpr = dpr;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

// ---------- build env assets (textures + materials) ----------
function makeTex(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function buildEnvAssets() {
  envAssets = {};
  envDebug = {};
  detailNormalTex = makeTex(generateDetailNormal(128), false);
  for (const env of Object.keys(ENV_CFG)) {
    const cfg = ENV_CFG[env];
    const road = generateRoadTextures(env);
    const terr = generateTerrainTextures(env);
    const roadMap = makeTex(road.mapCanvas, true);
    const roadNormal = makeTex(road.normalCanvas, false);
    const roadRough = makeTex(road.roughCanvas, false);
    const terrMap = makeTex(terr.mapCanvas, true);
    const terrNormal = makeTex(terr.normalCanvas, false);
    const terrRough = makeTex(terr.roughCanvas, false);
    roadMap.repeat.set(1, GL_ROAD_LEN / GL_ROAD_TILE);
    roadNormal.repeat.set(1, GL_ROAD_LEN / GL_ROAD_TILE);
    roadRough.repeat.set(1, GL_ROAD_LEN / GL_ROAD_TILE);
    terrMap.repeat.set(12, GL_TERRAIN_LEN / GL_TERRAIN_TILE);
    terrNormal.repeat.set(12, GL_TERRAIN_LEN / GL_TERRAIN_TILE);
    terrRough.repeat.set(12, GL_TERRAIN_LEN / GL_TERRAIN_TILE);

    const roadMat = new THREE.MeshStandardMaterial({
      map: roadMap, normalMap: roadNormal, roughnessMap: roadRough,
      roughness: 1.0, metalness: 0.03, color: 0xffffff,
      envMapIntensity: cfg.envMapIntensity
    });
    roadMat.normalScale.set(cfg.normalScale, cfg.normalScale);
    const terrainMat = new THREE.MeshStandardMaterial({
      map: terrMap, normalMap: terrNormal, roughnessMap: terrRough,
      roughness: 1.0, metalness: 0.0, color: 0xffffff,
      envMapIntensity: cfg.envMapIntensity * 0.85
    });
    terrainMat.normalScale.set(cfg.normalScale * 0.85, cfg.normalScale * 0.85);

    const skyTex = makeTex(makeSkyGradientCanvas(cfg.sky, cfg.horizon, 64), true);
    skyTex.wrapS = THREE.ClampToEdgeWrapping; skyTex.wrapT = THREE.ClampToEdgeWrapping;
    const cube = makeCubeEnv(cfg.sky, cfg.horizon, cfg.hemiGround);

    envAssets[env] = {
      cfg, roadMat, terrainMat, skyTex, cube,
      roadTex: [roadMap, roadNormal, roadRough],
      terrainTex: [terrMap, terrNormal, terrRough],
      roadStats: road.stats, terrainStats: terr.stats,
      fog: new THREE.Fog(cfg.fog, 42, 152)
    };
    envDebug[env] = {
      label: cfg.label,
      road: { mapSize: road.canvasPx, normalMapSize: road.canvasPx, roughnessMapSize: road.canvasPx, roughness: road.stats, normalScale: cfg.normalScale },
      terrain: { mapSize: terr.stats.size, normalMapSize: terr.stats.size, roughnessMapSize: terr.stats.size, roughness: terr.stats, normalScale: Math.round(cfg.normalScale * 0.85 * 100) / 100 }
    };
  }
}

function detailStd(color, opts) {
  const o = opts || {};
  const hasNormal = o.normal !== false;
  const mat = new THREE.MeshStandardMaterial({
    color: color,
    roughness: o.r !== undefined ? o.r : 0.72,
    metalness: o.m !== undefined ? o.m : 0.04,
    emissive: o.emissive !== undefined ? o.emissive : 0x000000,
    emissiveIntensity: o.emissiveIntensity !== undefined ? o.emissiveIntensity : 0,
    normalMap: hasNormal ? detailNormalTex : null,
    envMapIntensity: o.envMapIntensity !== undefined ? o.envMapIntensity : 0.6
  });
  if (hasNormal) {
    const factor = o.normalFactor !== undefined ? o.normalFactor : 0.6;
    mat.normalScale.set(factor, factor);
    detailMats.push({ mat, factor });
  }
  return mat;
}

// ---------- scene basics: lights, sky, sun/stars/clouds, ground, road, curbs, rails, instanced props ----------
function buildSceneBasics() {
  lights = {
    hemi: new THREE.HemisphereLight(0xffffff, 0x888888, 1.4),
    dir: new THREE.DirectionalLight(0xffffff, 2.6),
    ambient: new THREE.AmbientLight(0xffffff, 0.3)
  };
  lights.dir.position.set(-7, 15, 7);
  scene.add(lights.hemi, lights.dir, lights.ambient);

  // sky dome (gradient canvas texture, rendered first, not depth-tested)
  skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(300, 24, 14),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false })
  );
  skyMesh.renderOrder = -100;
  skyMesh.position.set(0, 0, -10);
  scene.add(skyMesh);

  // sun / moon + halo
  sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthWrite: false, toneMapped: false })
  );
  sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, fog: false, depthWrite: false, toneMapped: false })
  );
  sunMesh.renderOrder = -60; sunHalo.renderOrder = -61;
  scene.add(sunMesh, sunHalo);

  // stars (night)
  {
    const count = 220;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i * 2.399963) % (Math.PI * 2);
      const e = 0.08 + (((i * 53) % 100) / 100) * 1.2;
      const r = 210;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos[i * 3 + 1] = Math.sin(e) * r + 8;
      pos[i * 3 + 2] = -Math.abs(Math.cos(a)) * r * 0.9 - 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starsPoints = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xdde8ff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false
    }));
    starsPoints.renderOrder = -70;
    starsPoints.visible = false;
    scene.add(starsPoints);
  }

  // clouds (day/winter)
  {
    const cloudMatDay = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: false, toneMapped: false });
    const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const puffs = [[0, 0, 0, 6.2, 1.5, 2.6], [-4.6, -0.3, 0.2, 4.2, 1.2, 2.1], [4.2, 0.2, -0.2, 3.8, 1.1, 1.9]];
      for (let k = 0; k < puffs.length; k++) {
        const m = new THREE.Mesh(cloudGeo, cloudMatDay);
        m.position.set(puffs[k][0], puffs[k][1], puffs[k][2]);
        m.scale.set(puffs[k][3], puffs[k][4], puffs[k][5]);
        g.add(m);
      }
      g.position.set(-30 + i * 22, 19 + (i % 2) * 5, -88 - i * 9);
      g.userData.baseX = g.position.x;
      g.userData.speed = 1.6 + i * 0.5;
      scene.add(g);
      clouds.push(g);
    }
  }

  // distant low-poly mountain range on the horizon (color per env, fog-blended)
  {
    mountains = new THREE.Group();
    mountainMat = new THREE.MeshStandardMaterial({ color: 0x9cc4e6, roughness: 0.92, metalness: 0.0, flatShading: true });
    const mGeo = new THREE.ConeGeometry(1, 1, 4, 1);
    const defs = [
      [-58, 24, -150, 1.0], [-34, 17, -142, 0.85], [-14, 11, -138, 0.7],
      [10, 13, -140, 0.78], [32, 19, -144, 0.9], [56, 26, -152, 1.05]
    ];
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const m = new THREE.Mesh(mGeo, mountainMat);
      m.position.set(d[0], d[1] * 0.5 - 0.5, d[2]);
      m.scale.set(d[3] * 22, d[1], d[3] * 16);
      m.rotation.y = i * 0.6;
      mountains.add(m);
    }
    scene.add(mountains);
  }

  // terrain + road planes
  {
    const tGeo = new THREE.PlaneGeometry(160, GL_TERRAIN_LEN);
    tGeo.rotateX(-Math.PI / 2);
    terrainMesh = new THREE.Mesh(tGeo, envAssets.day.terrainMat);
    terrainMesh.position.set(0, -0.035, GL_ROAD_Z_CENTER - 10);
    scene.add(terrainMesh);

    const rGeo = new THREE.PlaneGeometry(GL_ROAD_W, GL_ROAD_LEN);
    rGeo.rotateX(-Math.PI / 2);
    roadMesh = new THREE.Mesh(rGeo, envAssets.day.roadMat);
    roadMesh.position.set(0, 0.012, GL_ROAD_Z_CENTER);
    scene.add(roadMesh);
  }

  // curbs + neon rails + instanced posts
  {
    curbMat = new THREE.MeshStandardMaterial({ color: 0x8d94a8, roughness: 0.86, metalness: 0.02, normalMap: detailNormalTex });
    curbMat.normalScale.set(0.5, 0.5);
    detailMats.push({ mat: curbMat, factor: 0.5 });
    const cGeo = new THREE.BoxGeometry(0.26, 0.24, GL_ROAD_LEN);
    curbL = new THREE.Mesh(cGeo, curbMat); curbL.position.set(-(GL_ROAD_HALF + 0.13), 0.105, GL_ROAD_Z_CENTER); scene.add(curbL);
    curbR = new THREE.Mesh(cGeo, curbMat); curbR.position.set((GL_ROAD_HALF + 0.13), 0.105, GL_ROAD_Z_CENTER); scene.add(curbR);

    railMat = new THREE.MeshBasicMaterial({ color: 0x7fe3ff, toneMapped: false });
    const railGeo = new THREE.BoxGeometry(0.055, 0.055, GL_ROAD_LEN);
    railL = new THREE.Mesh(railGeo, railMat); railL.position.set(-(GL_ROAD_HALF + 0.05), 0.62, GL_ROAD_Z_CENTER); scene.add(railL);
    railR = new THREE.Mesh(railGeo, railMat); railR.position.set((GL_ROAD_HALF + 0.05), 0.62, GL_ROAD_Z_CENTER); scene.add(railR);

    postMat = new THREE.MeshBasicMaterial({ color: 0x7fe3ff, toneMapped: false });
    postInst = makeInstanced(new THREE.BoxGeometry(0.085, 0.72, 0.085), postMat, 28);

    dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, toneMapped: false });
    dashInst = makeInstanced(new THREE.BoxGeometry(0.14, 0.022, 2.9), dashMat, 24);
  }

  // instanced prop pools (trees / snow caps / rocks / street lamps / cacti) — all created at boot
  {
    const trunkMat = detailStd(0x6b4423, { r: 0.9, normalFactor: 0.8 });
    const pineMat = detailStd(0x2c7a44, { r: 0.86, normalFactor: 0.8 });
    const pineMat2 = detailStd(0x389257, { r: 0.84, normalFactor: 0.8 });
    const snowMat = detailStd(0xf4fbff, { r: 0.78, normalFactor: 0.55 });
    const rockMat = detailStd(0x7d8593, { r: 0.94, normalFactor: 1.0 });
    const cactusMat = detailStd(0x3f8f55, { r: 0.82, normalFactor: 0.7 });
    const poleMat = detailStd(0x3b4152, { r: 0.55, m: 0.5, normalFactor: 0.4 });
    lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, toneMapped: false });

    propInst = {
      treeTrunk: makeInstanced(new THREE.CylinderGeometry(0.16, 0.28, 1.2, 7), trunkMat, 20),
      treeLower: makeInstanced(new THREE.ConeGeometry(1.12, 1.9, 8), pineMat, 20),
      treeUpper: makeInstanced(new THREE.ConeGeometry(0.8, 1.5, 8), pineMat2, 20),
      snowLower: makeInstanced(new THREE.ConeGeometry(0.9, 1.0, 8), snowMat, 20),
      snowUpper: makeInstanced(new THREE.ConeGeometry(0.62, 0.85, 8), snowMat, 20),
      rock: makeInstanced(new THREE.DodecahedronGeometry(0.85, 0), rockMat, 22),
      lampPole: makeInstanced(new THREE.CylinderGeometry(0.06, 0.09, 3.4, 6), poleMat, 18),
      lampHead: makeInstanced(new THREE.SphereGeometry(0.24, 10, 8), lampHeadMat, 18),
      cactusBody: makeInstanced(new THREE.CylinderGeometry(0.30, 0.36, 2.4, 8), cactusMat, 16),
      cactusArm: makeInstanced(new THREE.BoxGeometry(0.2, 0.85, 0.2), cactusMat, 16)
    };

    // deterministic slot layouts (x offset from road edge, z phase, scale, rotation)
    const rnd = (i, k) => ((i * 73 + k * 29) % 100) / 100;
    propSlots = { trees: [], lamps: [], rocks: [], cacti: [] };
    for (let i = 0; i < 18; i++) {
      const side = (i % 2 === 0) ? -1 : 1;
      propSlots.trees.push({ side, x: side * (3.5 + rnd(i, 1) * 3.2), z0: -4 - i * 6.4, scale: 0.85 + rnd(i, 2) * 0.6, rot: i * 1.37 });
    }
    for (let i = 0; i < 16; i++) {
      const side = (i % 2 === 0) ? 1 : -1;
      propSlots.lamps.push({ side, x: side * (3.05 + rnd(i, 3) * 0.25), z0: -8 - i * 14.2, scale: 1.0, rot: side > 0 ? Math.PI : 0 });
    }
    for (let i = 0; i < 20; i++) {
      const side = (i % 2 === 0) ? -1 : 1;
      propSlots.rocks.push({ side, x: side * (3.1 + rnd(i, 4) * 4.6), z0: -2 - i * 5.6, scale: 0.45 + rnd(i, 5) * 0.85, rot: rnd(i, 6) * 6.28 });
    }
    for (let i = 0; i < 14; i++) {
      const side = (i % 2 === 0) ? 1 : -1;
      propSlots.cacti.push({ side, x: side * (3.7 + rnd(i, 7) * 2.6), z0: -5 - i * 8.4, scale: 0.8 + rnd(i, 8) * 0.5, rot: rnd(i, 9) * 6.28 });
    }
  }
}

function makeInstanced(geo, mat, cap) {
  const m = new THREE.InstancedMesh(geo, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  m.count = 0;
  m.visible = false;
  scene.add(m);
  return m;
}

// ---------- entity pools (created once at boot; mapped read-only from the global `entities` array each frame) ----------
function buildPools() {
  const coinGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.14, 20, 1);
  coinGeo.rotateX(Math.PI / 2);
  const ringGeo = new THREE.TorusGeometry(0.31, 0.055, 8, 20);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffc400, metalness: 0.85, roughness: 0.25, emissive: 0x6b3f00, emissiveIntensity: 0.45, envMapIntensity: 1.25
  });
  const coinRingMat = new THREE.MeshStandardMaterial({
    color: 0xc98a00, metalness: 0.8, roughness: 0.32, emissive: 0x3a2200, emissiveIntensity: 0.35, envMapIntensity: 1.1
  });

  // star geometry (5-point extruded)
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? 0.56 : 0.25;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) starShape.moveTo(px, py); else starShape.lineTo(px, py);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd94a, metalness: 0.75, roughness: 0.22, emissive: 0xffaa00, emissiveIntensity: 0.55, envMapIntensity: 1.25
  });

  // shared obstacle materials (normalMap = procedural detail normal, env-tuned normalScale via detailMats)
  const M = {
    wood: detailStd(0xc98a4b, { r: 0.78, normalFactor: 0.75 }),
    woodDark: detailStd(0x8a5626, { r: 0.85, normalFactor: 0.7 }),
    orange: detailStd(0xff7b1c, { r: 0.62, normalFactor: 0.55 }),
    orangeDark: detailStd(0xc94e00, { r: 0.7, normalFactor: 0.55 }),
    white: detailStd(0xf4f6fa, { r: 0.66, normalFactor: 0.5 }),
    yellow: detailStd(0xffdd46, { r: 0.6, metalness: 0.1, normalFactor: 0.45 }),
    black: detailStd(0x1b1b2b, { r: 0.5, normalFactor: 0.35 }),
    metal: detailStd(0x9aa8c7, { r: 0.35, m: 0.65, normalFactor: 0.45 }),
    metalDark: detailStd(0x555f78, { r: 0.45, m: 0.55, normalFactor: 0.45 }),
    green: detailStd(0x5f9e4a, { r: 0.74, normalFactor: 0.65 }),
    greenDark: detailStd(0x3f7a2e, { r: 0.8, normalFactor: 0.65 }),
    red: new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff2a2a, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.1 }),
    blue: detailStd(0x4a6cf7, { r: 0.6, normalFactor: 0.5 }),
    blueLight: detailStd(0x8fa8ff, { r: 0.62, normalFactor: 0.45 }),
    squirrel: detailStd(0xc96b2b, { r: 0.8, normalFactor: 0.7 }),
    squirrelLight: detailStd(0xe0823d, { r: 0.78, normalFactor: 0.65 }),
    bomb: detailStd(0x23243a, { r: 0.3, m: 0.35, normalFactor: 0.3 }),
    fuse: detailStd(0xc98a4b, { r: 0.8, normalFactor: 0.5 }),
    spark: new THREE.MeshBasicMaterial({ color: 0xffdd46 })
  };

  const powerupCols = {
    magnet: 0x53b5f9, shield: 0x2df0c8, boost: 0xffc400,
    freeze: 0x7fe3ff, bomb: 0xff9f43, heart: 0xff6b95
  };
  const powerupMats = {};
  for (const k of Object.keys(powerupCols)) {
    powerupMats[k] = new THREE.MeshStandardMaterial({
      color: powerupCols[k], emissive: powerupCols[k], emissiveIntensity: 0.5,
      roughness: 0.24, metalness: 0.2, envMapIntensity: 1.0
    });
  }
  const orbGeo = new THREE.SphereGeometry(0.44, 18, 14);
  const ringP = new THREE.TorusGeometry(0.64, 0.05, 8, 24);
  const ringPMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.2 });

  pools = {
    coinMat, coinRoughness: coinMat.roughness, coinMetalness: coinMat.metalness,
    allMeshes: [],
    coin: [], star: [], powerup: { magnet: [], shield: [], boost: [], freeze: [], bomb: [], heart: [] },
    obs: { squirrel: [], cone: [], crate: [], tallCrate: [], barrier: [], bomb: [], drone: [], bird: [], walker: [] }
  };

  // coins (32)
  for (let i = 0; i < 32; i++) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(coinGeo, coinMat);
    const r = new THREE.Mesh(ringGeo, coinRingMat); r.position.z = 0.1;
    g.add(m, r);
    g.visible = false;
    scene.add(g);
    const item = { obj: g, kind: 'coin', designW: 1.0, designH: 1.0 };
    pools.coin.push(item); pools.allMeshes.push(item);
  }
  // stars (16)
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(starGeo, starMat);
    g.add(m);
    g.visible = false;
    scene.add(g);
    const item = { obj: g, kind: 'star', designW: 1.12, designH: 1.12 };
    pools.star.push(item); pools.allMeshes.push(item);
  }
  // powerups (3 per kind = 18)
  for (const kind of Object.keys(powerupMats)) {
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(orbGeo, powerupMats[kind]);
      const ring = new THREE.Mesh(ringP, ringPMat);
      g.add(core, ring);
      g.visible = false;
      g.userData.ring = ring;
      scene.add(g);
      const item = { obj: g, kind: 'powerup', puKind: kind, designW: 1.28, designH: 1.28 };
      pools.powerup[kind].push(item); pools.allMeshes.push(item);
    }
  }
  // obstacles: 4 meshes per kind (9 kinds = 36)
  for (const kind of Object.keys(pools.obs)) {
    for (let i = 0; i < 4; i++) {
      const built = buildObstacleMesh(kind, M);
      built.obj.visible = false;
      scene.add(built.obj);
      const item = { obj: built.obj, kind, designW: built.w, designH: built.h, parts: built.parts || null };
      pools.obs[kind].push(item); pools.allMeshes.push(item);
    }
  }
}

function obsMesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  return m;
}

// geometry bottom sits at y = 0; world sizes match game px sizes × GL_PX
function buildObstacleMesh(kind, M) {
  const g = new THREE.Group();
  const parts = {};
  const W = (px) => px * GL_PX;
  let w = 1.0, h = 1.0;
  if (kind === 'cone') {
    w = W(26); h = W(34); // 1.04 × 1.36
    g.add(obsMesh(new THREE.BoxGeometry(w * 0.92, 0.09, 0.62), M.orangeDark, 0, 0.045, 0));
    g.add(obsMesh(new THREE.ConeGeometry(w * 0.4, h - 0.12, 12), M.orange, 0, 0.09 + (h - 0.12) / 2, 0));
    g.add(obsMesh(new THREE.CylinderGeometry(w * 0.24, w * 0.30, 0.15, 12), M.white, 0, 0.09 + (h - 0.12) * 0.58, 0));
  } else if (kind === 'crate' || kind === 'tallCrate') {
    const tall = kind === 'tallCrate';
    w = W(34); h = W(tall ? 54 : 34);
    const d = w * 0.92;
    if (tall) {
      g.add(obsMesh(new THREE.BoxGeometry(w * 0.94, h * 0.47, d), M.wood, 0, h * 0.235, 0));
      g.add(obsMesh(new THREE.BoxGeometry(w * 0.86, h * 0.47, d * 0.94), M.woodDark, 0.02, h * 0.75, 0));
    } else {
      g.add(obsMesh(new THREE.BoxGeometry(w * 0.94, h * 0.96, d), M.wood, 0, h * 0.48, 0));
    }
    // diagonal plank detail on camera-facing (+z) face
    const p1 = obsMesh(new THREE.BoxGeometry(w * 0.14, h * 0.9, 0.05), M.woodDark, 0, h * 0.5, d / 2 + 0.02);
    p1.rotation.z = 0.78;
    const p2 = obsMesh(new THREE.BoxGeometry(w * 0.14, h * 0.9, 0.05), M.woodDark, 0, h * 0.5, d / 2 + 0.02);
    p2.rotation.z = -0.78;
    g.add(p1, p2);
  } else if (kind === 'barrier') {
    w = W(44); h = W(36); // 1.76 × 1.44
    g.add(obsMesh(new THREE.BoxGeometry(w * 0.96, h * 0.4, 0.16), M.yellow, 0, h * 0.76, 0));
    for (let k = 0; k < 3; k++) {
      const b = obsMesh(new THREE.BoxGeometry(w * 0.1, h * 0.34, 0.02), M.black, (-0.65 + k * 0.65) * w * 0.36, h * 0.76, 0.09);
      b.rotation.z = -0.35;
      g.add(b);
    }
    g.add(obsMesh(new THREE.BoxGeometry(w * 0.11, h * 0.56, 0.14), M.metalDark, -w * 0.34, h * 0.28, 0));
    g.add(obsMesh(new THREE.BoxGeometry(w * 0.11, h * 0.56, 0.14), M.metalDark, w * 0.34, h * 0.28, 0));
  } else if (kind === 'bomb') {
    w = W(32); h = W(34);
    g.add(obsMesh(new THREE.SphereGeometry(w * 0.42, 16, 12), M.bomb, 0, h * 0.42, 0));
    const fuse = obsMesh(new THREE.CylinderGeometry(0.045, 0.06, 0.36, 6), M.fuse, w * 0.12, h * 0.88, 0);
    fuse.rotation.z = -0.5;
    g.add(fuse);
    const spark = obsMesh(new THREE.SphereGeometry(0.11, 8, 8), M.spark, w * 0.28, h * 0.99, 0);
    g.add(spark);
    parts.spark = spark;
  } else if (kind === 'drone') {
    w = W(38); h = W(26); // 1.52 × 1.04
    const bodyY = h * 0.55;
    g.add(obsMesh(new THREE.BoxGeometry(w * 0.52, h * 0.3, w * 0.5), M.metal, 0, bodyY, 0));
    const eye = obsMesh(new THREE.SphereGeometry(0.12, 10, 8), M.red, 0, bodyY, w * 0.26);
    g.add(eye);
    const rotors = [];
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.BoxGeometry(w * 0.22, 0.06, 0.1), M.metalDark, s * w * 0.34, bodyY + 0.02, 0));
      const r = obsMesh(new THREE.CylinderGeometry(w * 0.17, w * 0.17, 0.04, 12), M.metalDark, s * w * 0.44, bodyY + 0.12, 0);
      r.userData.spinSign = s;
      g.add(r);
      rotors.push(r);
    }
    g.add(obsMesh(new THREE.BoxGeometry(0.08, h * 0.4, 0.08), M.metalDark, -w * 0.2, h * 0.15, 0));
    g.add(obsMesh(new THREE.BoxGeometry(0.08, h * 0.4, 0.08), M.metalDark, w * 0.2, h * 0.15, 0));
    parts.rotors = rotors;
  } else if (kind === 'bird') {
    w = W(36); h = W(24); // 1.44 × 0.96
    const bodyY = h * 0.5;
    g.add(obsMesh(new THREE.SphereGeometry(0.36, 14, 10), M.blue, 0, bodyY, 0)).scale.set(0.85, 0.72, 1.25);
    g.add(obsMesh(new THREE.SphereGeometry(0.22, 12, 8), M.blueLight, 0, bodyY + 0.18, 0.32));
    const beak = obsMesh(new THREE.ConeGeometry(0.1, 0.26, 8), M.yellow, 0, bodyY + 0.16, 0.58);
    beak.rotation.x = Math.PI / 2;
    g.add(beak);
    const wingGeo = new THREE.BoxGeometry(w * 0.46, 0.07, h * 0.42);
    const wingL = new THREE.Group(); wingL.position.set(-0.24, bodyY + 0.06, 0);
    const wlm = obsMesh(wingGeo, M.blueLight, -w * 0.23, 0, 0);
    wingL.add(wlm);
    const wingR = new THREE.Group(); wingR.position.set(0.24, bodyY + 0.06, 0);
    const wrm = obsMesh(wingGeo, M.blueLight, w * 0.23, 0, 0);
    wingR.add(wrm);
    g.add(wingL, wingR);
    parts.wingL = wingL; parts.wingR = wingR;
  } else if (kind === 'squirrel') {
    w = W(34); h = W(28); // 1.36 × 1.12
    const b = obsMesh(new THREE.SphereGeometry(0.42, 14, 10), M.squirrel, 0, h * 0.36, 0);
    b.scale.set(0.9, 1.0, 1.15);
    g.add(b);
    g.add(obsMesh(new THREE.SphereGeometry(0.3, 12, 10), M.squirrelLight, 0, h * 0.72, 0.2));
    const tail = obsMesh(new THREE.SphereGeometry(0.34, 12, 10), M.squirrelLight, 0.34, h * 0.62, -0.12);
    tail.scale.set(0.65, 1.25, 0.65);
    tail.rotation.z = -0.4;
    g.add(tail);
    for (let s = -1; s <= 1; s += 2) {
      const ear = obsMesh(new THREE.ConeGeometry(0.11, 0.26, 6), M.squirrelLight, s * 0.16, h * 0.96, 0.18);
      g.add(ear);
      g.add(obsMesh(new THREE.SphereGeometry(0.055, 8, 6), M.black, s * 0.11, h * 0.76, 0.44));
    }
    parts.tail = tail;
  } else if (kind === 'walker') {
    w = W(30); h = W(36); // 1.2 × 1.44
    const body = obsMesh(new THREE.CapsuleGeometry(0.32, 0.62, 6, 12), M.green, 0, h * 0.46, 0);
    g.add(body);
    g.add(obsMesh(new THREE.SphereGeometry(0.34, 14, 10), M.green, 0, h * 0.82, 0));
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.SphereGeometry(0.075, 8, 8), M.red, s * 0.13, h * 0.84, 0.3));
      const arm = obsMesh(new THREE.BoxGeometry(0.62, 0.13, 0.13), M.greenDark, s * 0.45, h * 0.62, 0.08);
      arm.rotation.z = s * 0.25;
      g.add(arm);
    }
    g.add(obsMesh(new THREE.BoxGeometry(0.36, 0.05, 0.05), M.black, 0, h * 0.75, 0.32));
  }
  return { obj: g, w, h, parts };
}

// ---------- runner rig with the user's face texture ----------
function buildPlayer() {
  if (typeof runnerFaceImg !== 'undefined' && runnerFaceImg) {
    faceTex = new THREE.Texture(runnerFaceImg);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    faceTex.needsUpdate = true;
    runnerFaceImg.addEventListener('load', function () { try { faceTex.needsUpdate = true; } catch (e) { /* ignore */ } });
  }
  const root = new THREE.Group();
  root.scale.setScalar(0.95);
  scene.add(root);

  const body = new THREE.Group();
  root.add(body);

  const jacketMat = detailStd((typeof zPalette !== 'undefined' && zPalette.jacket) || '#53b5f9', { r: 0.55, normalFactor: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: ((typeof zPalette !== 'undefined' && zPalette.accent) || '#ffdd46'), roughness: 0.45, metalness: 0.1 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd7b0, roughness: 0.72, metalness: 0.02 });
  const pantsMat = detailStd(0x2f3f68, { r: 0.78, normalFactor: 0.45 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.6, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: ((typeof zPalette !== 'undefined' && zPalette.hair) || '#231813'), roughness: 0.85, metalness: 0.02 });
  const capMat = detailStd(((typeof zPalette !== 'undefined' && zPalette.cap) || '#ffd23f'), { r: 0.6, normalFactor: 0.35 });
  const blackMat = new THREE.MeshBasicMaterial({ color: 0x0b0b14 });
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex || null, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide,
    color: 0xffffff, toneMapped: false
  });

  // torso (back view, jacket color from face palette)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.37, 0.5, 6, 14), jacketMat);
  torso.position.y = 1.02;
  body.add(torso);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.11, 16), accentMat);
  belt.position.y = 0.82;
  body.add(belt);
  // jacket-back face emblem (small sticker, like the 2D back view)
  const backDiscRim = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), blackMat);
  backDiscRim.position.set(0, 1.08, 0.385);
  body.add(backDiscRim);
  const backDisc = new THREE.Mesh(new THREE.CircleGeometry(0.135, 24), faceMat);
  backDisc.position.set(0, 1.08, 0.392);
  body.add(backDisc);

  // head group
  const head = new THREE.Group();
  head.position.set(0, 1.74, 0);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), skinMat);
  head.add(skull);
  // hair under cap
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.43, 18, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.62), hairMat);
  hair.rotation.x = 0.18;
  head.add(hair);
  // cap dome + brim (front, away from camera) + button
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
  cap.position.y = 0.02;
  head.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.42), capMat);
  brim.position.set(0, 0.13, -0.46);
  head.add(brim);
  const capBtn = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), accentMat);
  capBtn.position.set(0, 0.46, 0);
  head.add(capBtn);
  // circular face sticker facing the camera (+Z) — smaller than the cap/hair rim so the character reads as a runner
  const headRim = new THREE.Mesh(new THREE.CircleGeometry(0.335, 28), blackMat);
  headRim.position.set(0, -0.055, 0.402);
  head.add(headRim);
  const headFace = new THREE.Mesh(new THREE.CircleGeometry(0.30, 28), faceMat);
  headFace.position.set(0, -0.055, 0.41);
  head.add(headFace);

  // arms (pivot at shoulders)
  const arms = [];
  for (let s = -1; s <= 1; s += 2) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.43, 1.38, 0);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.42, 5, 10), jacketMat);
    armMesh.position.y = -0.27;
    pivot.add(armMesh);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), skinMat);
    hand.position.y = -0.56;
    pivot.add(hand);
    body.add(pivot);
    arms.push(pivot);
  }
  // legs (pivot at hips)
  const legs = [];
  for (let s = -1; s <= 1; s += 2) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.19, 0.72, 0);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.4, 5, 10), pantsMat);
    legMesh.position.y = -0.27;
    pivot.add(legMesh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.13, 0.4), shoeMat);
    shoe.position.set(0, -0.57, 0.08);
    pivot.add(shoe);
    body.add(pivot);
    legs.push(pivot);
  }

  // shield bubble
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 20, 14),
    new THREE.MeshStandardMaterial({
      color: 0x2df0c8, emissive: 0x2df0c8, emissiveIntensity: 0.45, transparent: true, opacity: 0.24,
      roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false
    })
  );
  shield.position.y = 1.05;
  shield.visible = false;
  root.add(shield);

  // turbo flame streak (toward camera +Z)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffdd46, transparent: true, opacity: 0.82, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.15, 8), flameMat);
  flame.rotation.x = Math.PI / 2;
  flame.position.set(0, 1.0, 0.75);
  flame.visible = false;
  root.add(flame);
  const flameBlue = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 8), new THREE.MeshBasicMaterial({ color: 0x53b5f9, transparent: true, opacity: 0.8, depthWrite: false }));
  flameBlue.rotation.x = Math.PI / 2;
  flameBlue.position.set(0.22, 0.9, 0.62);
  flameBlue.visible = false;
  root.add(flameBlue);

  // ground shadow blob
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.03, 0);
  scene.add(shadow);

  player = {
    root, body, head, arms, legs, torso, belt, hair, cap, capBtn, shield, flame, flameBlue, shadow,
    jacketMat, accentMat, capMat, hairMat, pantsMat, skinMat, faceMat, flameMat
  };
}

function buildZombies() {
  const zMat = detailStd(0x5a9a46, { r: 0.8, normalFactor: 0.6 });
  const zDark = detailStd(0x3f7a34, { r: 0.85, normalFactor: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff2a2a, emissiveIntensity: 0.9, roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.55, 5, 10), zMat);
    body.position.y = 0.72;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10), zMat);
    head.position.y = 1.42;
    g.add(head);
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.SphereGeometry(0.065, 8, 6), eyeMat, s * 0.1, 1.48, 0.26));
      const arm = obsMesh(new THREE.BoxGeometry(0.55, 0.13, 0.13), zDark, s * 0.42, 1.12, 0.08);
      g.add(arm);
      g.add(obsMesh(new THREE.BoxGeometry(0.17, 0.55, 0.17), zDark, s * 0.15, 0.28, 0));
    }
    g.visible = false;
    g.scale.setScalar(0.92);
    scene.add(g);
    zombiePool.push(g);
  }
}

// ---------- apply env (no object creation; swap material refs + light/fog/sky/visibility) ----------
function applyEnv(env) {
  const asset = envAssets[env] || envAssets.day;
  const cfg = asset.cfg;
  currentEnv = envAssets[env] ? env : 'day';

  roadMesh.material = asset.roadMat;
  terrainMesh.material = asset.terrainMat;
  scene.fog = asset.fog;
  scene.environment = asset.cube;
  scene.background = new THREE.Color(cfg.sky[0]);
  renderer.toneMappingExposure = cfg.exposure;

  skyMesh.material.map = asset.skyTex;
  skyMesh.material.needsUpdate = true;

  // sun / moon
  sunMesh.material.color.set(cfg.sunColor);
  sunHalo.material.color.set(cfg.sunColor);
  sunMesh.position.set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]);
  sunHalo.position.copy(sunMesh.position);
  sunMesh.scale.setScalar(cfg.sunSize);
  sunHalo.scale.setScalar(cfg.sunSize * 2.1);
  sunHalo.visible = !!cfg.sunHalo;
  mountainMat.color.set(cfg.mountain);

  starsPoints.visible = !!cfg.stars;
  for (let i = 0; i < clouds.length; i++) {
    clouds[i].visible = !!cfg.clouds;
    if (clouds[i].children && clouds[i].children[0]) clouds[i].children[0].material.color.set(cfg.cloudColor);
    if (clouds[i].children && clouds[i].children[0]) clouds[i].children[0].material.opacity = cfg.cloudOpacity;
  }

  // lights
  lights.hemi.color.set(cfg.hemiSky);
  lights.hemi.groundColor.set(cfg.hemiGround);
  lights.hemi.intensity = cfg.hemiInt;
  lights.dir.color.set(cfg.dirColor);
  lights.dir.intensity = cfg.dirInt;
  lights.dir.position.set(cfg.dirPos[0], cfg.dirPos[1], cfg.dirPos[2]);
  lights.ambient.color.set(cfg.ambient);
  lights.ambient.intensity = cfg.ambientInt;

  curbMat.color.set(cfg.curb);
  railMat.color.set(cfg.rail);
  postMat.color.set(cfg.rail);
  dashMat.color.set(cfg.dash);
  lampHeadMat.color.set(cfg.lamp);

  // env normal-scale tuning for shared detail-normal materials
  const ds = cfg.detailScale * 1.35;
  for (let i = 0; i < detailMats.length; i++) {
    const dm = detailMats[i];
    const ns = Math.max(0.1, ds * dm.factor);
    dm.mat.normalScale.set(ns, ns);
  }

  // prop counts per env
  const pr = cfg.props;
  propInst.treeTrunk.count = pr.trees; propInst.treeLower.count = pr.trees; propInst.treeUpper.count = pr.trees;
  propInst.snowLower.count = pr.snow ? pr.trees : 0;
  propInst.snowUpper.count = pr.snow ? pr.trees : 0;
  propInst.rock.count = pr.rocks;
  propInst.lampPole.count = pr.lamps; propInst.lampHead.count = pr.lamps;
  propInst.cactusBody.count = pr.cacti; propInst.cactusArm.count = pr.cacti;
  postInst.count = pr.posts;
  propInst.treeTrunk.visible = pr.trees > 0; propInst.treeLower.visible = pr.trees > 0; propInst.treeUpper.visible = pr.trees > 0;
  propInst.snowLower.visible = pr.snow; propInst.snowUpper.visible = pr.snow;
  propInst.rock.visible = pr.rocks > 0;
  propInst.lampPole.visible = pr.lamps > 0; propInst.lampHead.visible = pr.lamps > 0;
  propInst.cactusBody.visible = pr.cacti > 0; propInst.cactusArm.visible = pr.cacti > 0;

  // reset texture scroll offsets for the newly active textures
  const oR = (roadScroll / GL_ROAD_TILE) % 1;
  const oT = (roadScroll / GL_TERRAIN_TILE) % 1;
  for (let i = 0; i < asset.roadTex.length; i++) asset.roadTex[i].offset.set(0, oR);
  for (let i = 0; i < asset.terrainTex.length; i++) asset.terrainTex[i].offset.set(0, oT);
}

// ============================================================================
// Per-frame scene update (read-only over globals; zero allocations / DOM work)
// ============================================================================
function wrapPropZ(z0, scroll) {
  let z = (z0 + scroll - GL_PROP_MIN_Z) % GL_PROP_SPAN;
  if (z < 0) z += GL_PROP_SPAN;
  return GL_PROP_MIN_Z + z;
}

function setInstance(mesh, idx, x, y, z, sx, sy, sz, ry) {
  tmpDummy.position.set(x, y, z);
  tmpDummy.rotation.set(0, ry || 0, 0);
  tmpDummy.scale.set(sx || 1, sy || sx || 1, sz || sx || 1);
  tmpDummy.updateMatrix();
  mesh.setMatrixAt(idx, tmpDummy.matrix);
}

function updateInstancedProps() {
  const pr = ENV_CFG[currentEnv].props;
  const scroll = roadScroll;
  // trees
  for (let i = 0; i < pr.trees; i++) {
    const s = propSlots.trees[i];
    const z = wrapPropZ(s.z0, scroll);
    const sc = s.scale;
    setInstance(propInst.treeTrunk, i, s.x, 0.6 * sc, z, sc, sc, sc, s.rot);
    setInstance(propInst.treeLower, i, s.x, (1.2 + 0.95) * sc, z, sc, sc, sc, s.rot);
    setInstance(propInst.treeUpper, i, s.x, (1.2 + 1.9 + 0.62) * sc, z, sc, sc, sc, s.rot + 0.4);
    if (pr.snow) {
      setInstance(propInst.snowLower, i, s.x, (1.2 + 1.45) * sc, z, sc * 0.86, sc * 0.85, sc * 0.86, s.rot);
      setInstance(propInst.snowUpper, i, s.x, (1.2 + 1.9 + 0.95) * sc, z, sc * 0.82, sc * 0.82, sc * 0.82, s.rot + 0.4);
    }
  }
  // street lamps
  for (let i = 0; i < pr.lamps; i++) {
    const s = propSlots.lamps[i];
    const z = wrapPropZ(s.z0, scroll);
    setInstance(propInst.lampPole, i, s.x, 1.7, z, 1, 1, 1, 0);
    setInstance(propInst.lampHead, i, s.x - s.side * 0.32, 3.38, z, 1, 1, 1, 0);
  }
  // rocks
  for (let i = 0; i < pr.rocks; i++) {
    const s = propSlots.rocks[i];
    const z = wrapPropZ(s.z0, scroll);
    const sc = s.scale;
    setInstance(propInst.rock, i, s.x, 0.42 * sc, z, sc * 1.15, sc * 0.82, sc, s.rot);
  }
  // cacti
  for (let i = 0; i < pr.cacti; i++) {
    const s = propSlots.cacti[i];
    const z = wrapPropZ(s.z0, scroll);
    const sc = s.scale;
    setInstance(propInst.cactusBody, i, s.x, 1.2 * sc, z, sc, sc, sc, s.rot);
    setInstance(propInst.cactusArm, i, s.x - s.side * 0.38 * sc, 1.45 * sc, z, sc, sc, sc, 0);
  }
  // neon posts both sides
  const postsN = pr.posts;
  for (let i = 0; i < postsN; i++) {
    const side = (i % 2 === 0) ? -1 : 1;
    const k = Math.floor(i / 2);
    const span = GL_PROP_SPAN;
    const z0 = -6 - k * (span / (postsN / 2));
    const z = wrapPropZ(z0, scroll);
    setInstance(postInst, i, side * (GL_ROAD_HALF + 0.13), 0.36, z, 1, 1, 1, 0);
  }
  // lane dashes (2 dividers × 12 dashes)
  let di = 0;
  for (let d = 0; d < 2; d++) {
    const x = d === 0 ? -GL_LANE_W / 2 : GL_LANE_W / 2;
    for (let k = 0; k < 12; k++) {
      const z0 = -4 - k * 8.6;
      const z = wrapPropZ(z0, scroll);
      setInstance(dashInst, di++, x, 0.035, z, 1, 1, 1, 0);
    }
  }

  // flag instance matrix uploads
  const instList = [
    propInst.treeTrunk, propInst.treeLower, propInst.treeUpper, propInst.snowLower, propInst.snowUpper,
    propInst.rock, propInst.lampPole, propInst.lampHead, propInst.cactusBody, propInst.cactusArm,
    postInst, dashInst
  ];
  for (let i = 0; i < instList.length; i++) {
    if (instList[i].visible) instList[i].instanceMatrix.needsUpdate = true;
  }
}

function updatePlayer(t, now) {
  const lanePos = (typeof laneX === 'number') ? laneX : 1;
  const rY = (typeof runnerY === 'number') ? runnerY : 0;
  const rVy = (typeof runnerVy === 'number') ? runnerVy : 0;
  const bob = (typeof bobPhase === 'number') ? bobPhase : 0;
  const g = GameState;
  const playing = g.screen === 'playing';
  const airborne = rY > 1;
  const x = (lanePos - 1) * GL_LANE_W;
  const baseY = rY * GL_Y;
  const runBob = (playing && !airborne) ? Math.abs(Math.sin(bob)) * 0.07 : 0;

  player.root.position.set(x, baseY + runBob, 0);
  const tilt = clamp(-((g.lane || 1) - lanePos) * 0.34, -0.34, 0.34);
  player.root.rotation.set(airborne ? clamp(rVy / 2600, -0.16, 0.12) : -0.04, 0, tilt);

  // limb swing
  const stride = airborne ? 0 : Math.sin(bob);
  if (airborne) {
    player.legs[0].rotation.x = -0.55;
    player.legs[1].rotation.x = 0.45;
    player.arms[0].rotation.x = -1.15;
    player.arms[1].rotation.x = -1.15;
  } else {
    player.legs[0].rotation.x = stride * 0.78;
    player.legs[1].rotation.x = -stride * 0.78;
    player.arms[0].rotation.x = -stride * 0.85;
    player.arms[1].rotation.x = stride * 0.85;
  }
  player.head.rotation.z = tilt * 0.35;
  player.head.rotation.x = airborne ? 0.08 : Math.sin(bob * 2) * 0.03;

  // palette sync (face upload changes zPalette colors); jacket is blended toward the runner blue so the
  // sticker silhouette stays readable against snow/ice/sand backgrounds.
  if (typeof zPalette !== 'undefined' && zPalette) {
    if (lastPalette.jacket !== zPalette.jacket) {
      lastPalette.jacket = zPalette.jacket;
      player.jacketMat.color.set(zPalette.jacket).lerp(tmpColor.set(0x3fa4f5), 0.55);
    }
    if (lastPalette.accent !== zPalette.accent) { lastPalette.accent = zPalette.accent; player.accentMat.color.set(zPalette.accent); }
    if (lastPalette.cap !== zPalette.cap) { lastPalette.cap = zPalette.cap; player.capMat.color.set(zPalette.cap); }
    if (lastPalette.hair !== zPalette.hair) { lastPalette.hair = zPalette.hair; player.hairMat.color.set(zPalette.hair); }
  }

  // shadow (stays on the ground, shrinks with jump height)
  const shScale = clamp(1 - rY / 420, 0.42, 1);
  player.shadow.position.set(x, 0.03, 0);
  player.shadow.scale.set(shScale, shScale, shScale);

  // shield / turbo flame
  player.shield.visible = !!g.shieldActive;
  if (player.shield.visible) {
    const ps = 1 + Math.sin(t * 6) * 0.03;
    player.shield.scale.set(ps, ps, ps);
  }
  const boosting = !!g.turboActive || ((typeof boostTimer === 'number') && boostTimer > 0);
  player.flame.visible = boosting;
  player.flameBlue.visible = boosting;
  if (boosting) {
    const fs = 0.9 + Math.sin(t * 26) * 0.16;
    player.flame.scale.set(1, fs, 1);
    player.flameBlue.scale.set(1, 0.85 + Math.sin(t * 31 + 1) * 0.14, 1);
  }
  // invulnerability blink (matches 2D alpha blink)
  const inv = (typeof invulnTimer === 'number') ? invulnTimer : 0;
  if (inv > 0 && !boosting && playing) {
    player.body.visible = (Math.sin(t * 22) > -0.35);
  } else {
    player.body.visible = true;
  }
}

function updateEntities(t, now) {
  // hide previously visible pool meshes
  for (let i = 0; i < lastVisiblePool.length; i++) lastVisiblePool[i].visible = false;
  lastVisiblePool.length = 0;
  if (typeof entities === 'undefined' || !entities) return;

  const usedCoin = 0, usedStar = 0;
  const counters = { coin: 0, star: 0 };
  const puCounters = {};
  const obsCounters = {};
  const zPlane = (typeof Z_PLANE === 'number') ? Z_PLANE : 0.8;

  for (let i = 0; i < entities.length; i++) {
    const ent = entities[i];
    if (!ent || ent.collected) continue;
    let item = null;
    if (ent.type === 'coin') {
      if (counters.coin >= pools.coin.length) continue;
      item = pools.coin[counters.coin++];
    } else if (ent.type === 'star') {
      if (counters.star >= pools.star.length) continue;
      item = pools.star[counters.star++];
    } else if (ent.type === 'powerup') {
      const arr = pools.powerup[ent.kind];
      if (!arr) continue;
      const k = puCounters[ent.kind] || 0;
      if (k >= arr.length) continue;
      puCounters[ent.kind] = k + 1;
      item = arr[k];
    } else if (ent.type === 'obs') {
      const arr = pools.obs[ent.kind] || pools.obs.crate;
      const k = obsCounters[ent.kind] || 0;
      if (k >= arr.length) continue;
      obsCounters[ent.kind] = k + 1;
      item = arr[k];
    } else {
      continue;
    }
    const obj = item.obj;
    obj.visible = true;
    lastVisiblePool.push(obj);
    const wx = (ent.lane - 1) * GL_LANE_W;
    const wz = zPlane - ent.z;
    const baseY = (ent.y || 0) * GL_Y;

    if (ent.type === 'coin') {
      obj.position.set(wx, baseY + 0.5 + Math.sin(t * 4 + ent.z * 0.5) * 0.05, wz);
      obj.rotation.y = t * 5.2 + ent.z * 0.35;
    } else if (ent.type === 'star') {
      obj.position.set(wx, baseY + 0.55 + Math.sin(t * 4 + ent.z) * 0.08, wz);
      obj.rotation.y = t * 2.6 + ent.z * 0.2;
      obj.rotation.z = Math.sin(t * 3 + ent.z) * 0.15;
    } else if (ent.type === 'powerup') {
      obj.position.set(wx, baseY + 0.66 + Math.sin(t * 4 + ent.z) * 0.09, wz);
      obj.rotation.y = t * 2.2 + ent.z * 0.2;
      const ring = obj.userData.ring;
      if (ring) ring.rotation.z = t * 2.4;
    } else if (ent.type === 'obs') {
      obj.position.set(wx, baseY, wz);
      const parts = item.parts;
      if (item.kind === 'drone' && parts && parts.rotors) {
        for (let r = 0; r < parts.rotors.length; r++) parts.rotors[r].rotation.y = t * 34 * (parts.rotors[r].userData.spinSign || 1);
      } else if (item.kind === 'bird' && parts) {
        const flap = Math.sin(t * 14) * 0.75;
        parts.wingL.rotation.z = -flap;
        parts.wingR.rotation.z = flap;
      } else if (item.kind === 'bomb' && parts && parts.spark) {
        const s = 0.85 + Math.sin(t * 18) * 0.35;
        parts.spark.scale.set(s, s, s);
      } else if (item.kind === 'squirrel' && parts && parts.tail) {
        parts.tail.rotation.z = -0.4 + Math.sin(t * 5 + ent.z) * 0.12;
      }
    }
  }
}

function updateZombies(t) {
  let shown = false;
  if (GameState.screen === 'playing' || GameState.screen === 'paused' || GameState.screen === 'countdown') {
    const zd = (typeof zombieDistance === 'number') ? zombieDistance : 100;
    const p = clamp01((55 - zd) / 55);
    if (p > 0.02) {
      shown = true;
      const lanePos = (typeof laneX === 'number') ? laneX : 1;
      const px = (lanePos - 1) * GL_LANE_W;
      const frozen = ((typeof freezeTimer === 'number') && freezeTimer > 0);
      for (let i = 0; i < zombiePool.length; i++) {
        const g = zombiePool[i];
        g.visible = true;
        const lag = i * 0.085;
        const pi = clamp01((p - lag) / (1 - lag));
        if (pi <= 0.002) { g.visible = false; continue; }
        const z = 1.15 + i * 0.62 + (1 - pi) * 1.2;
        const wob = frozen ? 0 : Math.sin(t * 4 + i * 1.7) * 0.14;
        g.position.set(px + (i - 1.5) * 0.5 + wob, 0.04 + (frozen ? 0 : Math.abs(Math.sin(t * 7 + i)) * 0.12), z);
        g.rotation.y = Math.sin(t * 3 + i) * 0.15;
      }
    }
  }
  if (!shown) {
    for (let i = 0; i < zombiePool.length; i++) zombiePool[i].visible = false;
  }
}

function updateScene(now) {
  const t = now * 0.001;
  const g = GameState;

  // scroll (from the game's own zRoadDist — same distance the 2D renderer scrolls bands with)
  if (typeof zRoadDist === 'number') {
    let d = zRoadDist - lastRoadDist;
    if (d < -50000) d += 100000;
    if (d > 50000) d -= 100000;
    if (d >= 0 && d < 200) roadScroll += d;
    else if (d < -1 || d > 200) roadScroll = 0;
    lastRoadDist = zRoadDist;
  } else {
    roadScroll += 0.5;
  }

  // texture scroll (RepeatWrapping offsets, per active env) — road & terrain albedo/normal/roughness
  const asset = envAssets[currentEnv];
  const oR = (roadScroll / GL_ROAD_TILE) % 1;
  const oT = (roadScroll / GL_TERRAIN_TILE) % 1;
  const rt = asset.roadTex, tt = asset.terrainTex;
  for (let i = 0; i < 3; i++) { rt[i].offset.y = oR; tt[i].offset.y = oT; }

  // camera (slight lane follow + turbo dolly-in)
  const lanePos = (typeof laneX === 'number') ? laneX : 1;
  const camFollow = (lanePos - 1) * GL_LANE_W * 0.2;
  const boostOn = ((typeof boostTimer === 'number') && boostTimer > 0);
  const dolly = (g.turboActive ? 0.4 : 0) + (boostOn ? 0.65 : 0);
  camera.position.set(camFollow, 4.8, 10.5 - dolly);
  camera.lookAt(camFollow * 0.45, 1.05, -8);
  skyMesh.position.set(camera.position.x, 0, -10);

  // sun halo pulse + cloud drift
  if (sunHalo.visible) {
    const ps = 1 + Math.sin(t * 1.4) * 0.03;
    sunHalo.scale.set(ENV_CFG[currentEnv].sunSize * 2.1 * ps, ENV_CFG[currentEnv].sunSize * 2.1 * ps, ENV_CFG[currentEnv].sunSize * 2.1 * ps);
  }
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    if (!c.visible) continue;
    let cx = c.userData.baseX + t * c.userData.speed;
    cx = ((cx + 70) % 140) - 70;
    c.position.x = cx;
  }
  if (starsPoints.visible) starsPoints.rotation.y = t * 0.004;

  updateInstancedProps();
  updatePlayer(t, now);
  updateEntities(t, now);
  updateZombies(t);
}

// ============================================================================
// Boot: initialize once the classic scripts have defined GameState/stageMetrics
// ============================================================================
function scheduleBoot() {
  if (typeof GameState !== 'undefined' && typeof stageMetrics !== 'undefined' && document.getElementById('stage')) {
    initGL();
    return;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { try { initGL(); } catch (e) { failed = true; failureReason = 'boot-exception'; } }, { once: true });
  } else {
    window.setTimeout(function () { try { initGL(); } catch (e) { failed = true; failureReason = 'boot-exception'; } }, 0);
  }
}
scheduleBoot();
