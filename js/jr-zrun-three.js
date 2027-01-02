// ===== Joshua Run · jr-zrun-three.js — Phase 4 (12/12) Z런 + Phase 5 side3d-1.0 좌>>우 횡스크롤 풀 3D (투명 배경) =====
// ES module (loaded with <script type="module"> after the 6 classic scripts). Provides window.JoshuaRunGL:
//   isAvailable() / isActive() / renderFrame(now) / getInfo() / simulateContextLoss() / forceFallback(reason) / setBoostBlur(amount)
//   + side3d-1.0: renderSide(now) / isSideActive() / getSideInfo() / forceSideFallback(reason) — same WebGLRenderer (alpha: true),
//     second transparent THREE.Scene sharing the boot-built vinyl-toy pools & runner rig with the z3d scene (re-parented on switch).
//     The 2D side-scroll viewMode ('2d') is drawn in 3D over the user's wallpaper (DOM #wp-layer-a/b stays visible through the
//     transparent clear), while the z3d scene keeps its own opaque HDR post-process pipeline untouched.
// Phase 1 scope: ① procedural noise albedo/height (tileable fBM, offscreen canvas) · ② Sobel normal maps with
// 3-lane track grooves · ③ roughness map (ice 0.08–0.20 / snow 0.72–0.92 / tracks·road·rock 0.85–0.96).
// Phase 2 scope: chubby vinyl-toy runner (glass face dome · pom-pom beanie · ear muffs · scarf tail) · beveled gold
// coins · puffy cushion stars · glass-marble powerups · rounded obstacle 9 kinds · snow-dome pines / smooth pebbles -
// ④ AO grounding discs (radial alpha canvas + road edge/rut AO) · ⑤ PMREM procedural HDRI environment per env -
// ⑥ PCFSoftShadowMap soft shadows (1024² · radius 4) · ⑧ snow subsurface scattering (wrap + rim tint).
// Phase 3 scope: ⑦ planar road reflection (mirrorCamera across y=0 → 256² WebGLRenderTarget · Fresnel + roughness-inverse
// ice mask overlay) · ⑨ environment 3D particle pools (snowfall / golden sand dust / fireflies / pollen, 220–300 reused) +
// 48-particle footstep & landing splash · ⑩ volumetric god-ray shafts (6 additive ShaderMaterial beams, env colours) +
// night street-lamp halo cones. All textures/buffers/render targets are created once at boot (0 DOM creation during play).
// Phase 4 scope (finale, 12/12): ⑪ speed-linked radial / zoom motion blur (7 taps around the vanishing point with an inner
// safe-radius mask that keeps the runner & face crisp; strength driven by the real game speed / boostTimer / turbo /
// jump vertical speed, 0.002–0.005 base → 0.028 on boost) + faint boost speed-line rim vignette · ⑫ cinematic colour
// grade inside the same fragment shader (exposure + ACES Filmic tone map → sRGB → S-curve contrast → saturation →
// luminance-preserving split-tone tint per environment + vignette; centre protection keeps the runner's skin tone
// natural). One integrated post-process pass: offscreen WebGLRenderTarget (drawing-buffer size, dpr safe cap, HDR half
// float when available) → fullscreen quad (OrthographicCamera + ShaderMaterial). Any failure in the pass falls straight
// back to a direct renderer.render(scene, camera).
// The existing 2D Canvas Z-run renderer stays intact and is the automatic fallback (zero black screen).

import * as THREE from 'three';

const JR_GL_VERSION = 'phase4-1.0';
const JR_SIDE_VERSION = 'side3d-1.0';

// ---------- side3d world mapping (2D side-scroll game px → 3D world at the z=0 runner plane) ----------
const SIDE_PX = 0.02;                          // world units per game px at z=0 (50 px = 1 unit)
const SIDE_FOV = 40;                           // vertical FOV (deg)
const SIDE_PITCH = 14 * Math.PI / 180;         // camera looks down 14° so the ground plane reads as a 3D track strip
const SIDE_GROUND_FRAC = 0.82;                 // matches stageMetrics.groundY = round(h * 0.82)
const SIDE_Z_BACK = -1.25;                     // far edge of the track slab
const SIDE_Z_FRONT = 5.4;                      // near edge (reaches below the screen bottom)
const SIDE_TRACK_W = 30;
const SIDE_PATH_FAR = -0.72;                   // running path strip (runner feet at z=0)
const SIDE_PATH_NEAR = 1.72;
const SIDE_AMB_MAX = 150;                      // side bokeh / dust particle pool
const SIDE_SPLASH_MAX = 32;                    // side footstep & landing dust pool
const SIDE_SHAFT_COUNT = 3;                    // subtle volumetric light beams over the wallpaper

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
    dirColor: '#fff0c2', dirInt: 2.0, dirPos: [-10, 15, 2],
    ambient: '#ffffff', ambientInt: 0.12, exposure: 0.95,
    sunColor: '#fff2a0', sunPos: [34, 44, -140], sunSize: 5.5, sunHalo: true,
    stars: false, clouds: true, cloudColor: '#ffffff', cloudOpacity: 0.85,
    curb: '#7d859c', rail: '#ffdd46', rail2: '#ffffff', dash: '#ffffff',
    lamp: '#fff3b0', normalScale: 1.15, detailScale: 0.55,
    envMapIntensity: 0.6, envIntensity: 0.75,
    sss: { color: '#e8f6ff', strength: 0.10 },
    hdri: { groundTop: '#6a9a55', ground: '#4d7a3e', groundFar: '#355a2c', glow: '#fff4b0', band: '#fff6cf', cloud: '#ffffff', clouds: true, stars: false, milky: false },
    propTint: null, terrain: 'grass',
    props: { trees: 16, lamps: 8, rocks: 12, cacti: 0, snow: false, posts: 24 },
    mountain: '#5f8fc4'
  },
  night: {
    label: '얼음/빙판 · 네온 야간',
    sky: ['#020518', '#0a1848', '#1b3a86'], horizon: '#122a66', fog: '#0a1640',
    hemiSky: '#4b78ff', hemiGround: '#0a0f2c', hemiInt: 0.75,
    dirColor: '#8fd8ff', dirInt: 2.1, dirPos: [10, 14, 2],
    ambient: '#6f90ff', ambientInt: 0.12, exposure: 1.05,
    sunColor: '#e8f1ff', sunPos: [28, 42, -140], sunSize: 5, sunHalo: true,
    stars: true, clouds: false, cloudColor: '#7f9bff', cloudOpacity: 0.25,
    curb: '#28346a', rail: '#53f9e6', rail2: '#ff5ea8', dash: '#53f9e6',
    lamp: '#53f9e6', normalScale: 1.45, detailScale: 0.72,
    envMapIntensity: 1.0, envIntensity: 1.05,
    sss: { color: '#bcd4ff', strength: 0.12 },
    hdri: { groundTop: '#1a2a66', ground: '#0c1438', groundFar: '#060a22', glow: '#bfe4ff', band: '#4f6ee0', cloud: '#7f9bff', clouds: false, stars: true, milky: true },
    propTint: '#2a6a72', terrain: 'ice',
    props: { trees: 8, lamps: 14, rocks: 14, cacti: 0, snow: false, posts: 24 },
    mountain: '#1c2f6e'
  },
  desert: {
    label: '노을/사막 · 황토 트랙',
    sky: ['#3d2b86', '#b34a86', '#ff9a6b'], horizon: '#ffe2ad', fog: '#ffc99b',
    hemiSky: '#ffd8b0', hemiGround: '#8a5a3a', hemiInt: 0.9,
    dirColor: '#ffcf8a', dirInt: 2.2, dirPos: [-12, 11, 2],
    ambient: '#ffcfae', ambientInt: 0.14, exposure: 0.95,
    sunColor: '#fff0b8', sunPos: [-40, 18, -145], sunSize: 7.5, sunHalo: true,
    stars: false, clouds: true, cloudColor: '#ffe6d0', cloudOpacity: 0.55,
    curb: '#b07a3c', rail: '#ffe066', rail2: '#ff7b1c', dash: '#fff2c4',
    lamp: '#ffdd88', normalScale: 1.3, detailScale: 0.62,
    envMapIntensity: 0.7, envIntensity: 0.85,
    sss: { color: '#ffe0c4', strength: 0.20 },
    hdri: { groundTop: '#e6a468', ground: '#c4814a', groundFar: '#8f5630', glow: '#ffd27a', band: '#ffd9a0', cloud: '#ffe6d0', clouds: true, stars: false, milky: false },
    propTint: null, terrain: 'sand',
    props: { trees: 0, lamps: 4, rocks: 14, cacti: 14, snow: false, posts: 24 },
    mountain: '#b0697a'
  },
  winter: {
    label: '눈/설원 · 아이스 패치',
    sky: ['#1f74e0', '#6db9ff', '#dff4ff'], horizon: '#d6efff', fog: '#c2e5fb',
    hemiSky: '#d8f0ff', hemiGround: '#7ba3c4', hemiInt: 0.95,
    dirColor: '#fffaf0', dirInt: 2.15, dirPos: [-11, 15, 2],
    ambient: '#cfe8ff', ambientInt: 0.14, exposure: 0.93,
    sunColor: '#fff4c8', sunPos: [30, 40, -140], sunSize: 5.2, sunHalo: true,
    stars: false, clouds: true, cloudColor: '#ffffff', cloudOpacity: 0.9,
    curb: '#cfe6fa', rail: '#7fe3ff', rail2: '#ffffff', dash: '#ffffff',
    lamp: '#bfefff', normalScale: 1.35, detailScale: 0.68,
    envMapIntensity: 0.9, envIntensity: 0.95,
    sss: { color: '#cfe9ff', strength: 0.26 },
    hdri: { groundTop: '#f4fbff', ground: '#dcefff', groundFar: '#a8cdec', glow: '#ffe6b0', band: '#fff0c8', cloud: '#ffffff', clouds: true, stars: false, milky: false },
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
      // ④ AO: soft road-edge occlusion + wider halo shade around the wheel-rut gaps
      const edgeD = Math.min(u, 1 - u);
      const edgeAO = 1 - 0.26 * (1 - smoothstep(0.012, 0.095, edgeD));
      let rutSoft = 0;
      for (let l = 0; l < 3; l++) {
        const c = (l + 0.5) / 3;
        for (let s = -1; s <= 1; s += 2) {
          const d = Math.abs(u - (c + s * 0.086 + wob));
          const gs = 1 - smoothstep(0.03, 0.105, d);
          if (gs > rutSoft) rutSoft = gs;
        }
      }
      const aoMul = edgeAO * (1 - 0.13 * rutSoft);
      col[0] *= aoMul; col[1] *= aoMul; col[2] *= aoMul;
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

// ---------- ⑤ HDRI sky (procedural equirectangular → PMREM cube) + sky dome gradient ----------
function hexToRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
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

// Procedural HDRI Equirectangular source (512×256). Top = zenith, middle = horizon, bottom = ground.
// winter/snow: clear alpine snowfield + subtle golden/sky reflection · sunset/desert: peach/gold horizon
// night: deep indigo + milky way + moon glow · day: blue sky + sun + clouds + meadow ground.
function makeHdriCanvas(cfg) {
  const W = 512, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const hd = cfg.hdri;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.00, cfg.sky[0]);
  g.addColorStop(0.24, cfg.sky[1]);
  g.addColorStop(0.42, cfg.sky[2]);
  g.addColorStop(0.485, cfg.horizon);
  g.addColorStop(0.512, hd.groundTop);
  g.addColorStop(0.72, hd.ground);
  g.addColorStop(1.00, hd.groundFar);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // golden horizon band (sky bounce near the horizon)
  const hb = ctx.createLinearGradient(0, H * 0.39, 0, H * 0.53);
  hb.addColorStop(0, hexToRgba(hd.band, 0));
  hb.addColorStop(0.6, hexToRgba(hd.band, 0.55));
  hb.addColorStop(1, hexToRgba(hd.band, 0));
  ctx.fillStyle = hb; ctx.fillRect(0, H * 0.39, W, H * 0.14);

  // sun / moon glow position from sunPos
  const sp = cfg.sunPos;
  const elev = Math.atan2(sp[1], Math.hypot(sp[0], sp[2]));
  const vSun = clamp(0.5 - elev / Math.PI, 0.10, 0.46);
  let uSun = (Math.atan2(sp[0], -sp[2]) / (Math.PI * 2)) + 0.5;
  uSun = ((uSun % 1) + 1) % 1;
  const sx = uSun * W, sy = vSun * H;
  for (let wrap = -1; wrap <= 1; wrap++) {
    const cx = sx + wrap * W;
    const rg = ctx.createRadialGradient(cx, sy, 0, cx, sy, H * 0.52);
    rg.addColorStop(0, hexToRgba(hd.glow, 0.95));
    rg.addColorStop(0.16, hexToRgba(hd.glow, 0.60));
    rg.addColorStop(0.46, hexToRgba(hd.glow, 0.16));
    rg.addColorStop(1, hexToRgba(hd.glow, 0));
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(cx, sy, H * 0.042, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(cfg.sunColor, 0.95); ctx.fill();
    // bright bounce below the horizon (snow/water sheen)
    const bg = ctx.createRadialGradient(cx, H * 0.63, 0, cx, H * 0.63, H * 0.30);
    bg.addColorStop(0, hexToRgba(hd.glow, 0.28));
    bg.addColorStop(1, hexToRgba(hd.glow, 0));
    ctx.save(); ctx.translate(cx, H * 0.63); ctx.scale(1, 0.38); ctx.translate(-cx, -H * 0.63);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, H * 0.63, H * 0.30, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  // clouds (soft pastel puffs)
  if (hd.clouds) {
    for (let i = 0; i < 16; i++) {
      const cx = (i * 97.3 + 30) % W;
      const cy = H * (0.17 + (((i * 53) % 100) / 100) * 0.25);
      const rw = 24 + ((i * 17) % 34);
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rw);
      cg.addColorStop(0, hexToRgba(hd.cloud, 0.55));
      cg.addColorStop(0.55, hexToRgba(hd.cloud, 0.24));
      cg.addColorStop(1, hexToRgba(hd.cloud, 0));
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.34); ctx.translate(-cx, -cy);
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, rw, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }

  // night: milky way band + stars
  if (hd.stars) {
    ctx.save();
    ctx.translate(W * 0.52, H * 0.26); ctx.rotate(-0.38);
    const mw = ctx.createLinearGradient(0, -H * 0.11, 0, H * 0.11);
    mw.addColorStop(0, 'rgba(170,160,255,0)');
    mw.addColorStop(0.5, 'rgba(205,195,255,0.34)');
    mw.addColorStop(1, 'rgba(170,160,255,0)');
    ctx.fillStyle = mw;
    for (let k = -2; k <= 2; k++) ctx.fillRect(k * W * 0.26 - W * 0.13, -H * 0.10, W * 0.26, H * 0.20);
    ctx.restore();
    for (let i = 0; i < 190; i++) {
      const x = (i * 7919) % W;
      const y = (i * 104729) % Math.floor(H * 0.47);
      const s = 0.45 + (((i * 31) % 10) / 10) * 1.15;
      ctx.fillStyle = 'rgba(235,240,255,' + (0.4 + (((i * 13) % 5) / 10)).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
    }
  }
  return c;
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
let curbMat = null, railMat = null, dashMat = null, postMat = null, lampHeadMat = null, lampGlowMat = null;
let dashInst = null, postInst = null;
let propInst = null; // { treeTrunk, treeLower, treeMid, treeTop, snowLower, snowMid, snowTop, rock, lampPole, lampHead, lampGlow, cactusBody, cactusArm, cactusArmH, cactusFlower }
let propAOInst = null;
let propSlots = null;
let envAssets = null;   // env -> materials/textures/fog/hdri
let envDebug = null;    // env -> texture stats + flags
let detailNormalTex = null;
let detailMats = [];    // { mat, factor } for env normal-scale tuning

// ④ AO · ⑧ SSS · ⑤ HDRI state
let aoTex = null;
let aoPlaneGeo = null;
let aoMatBase = null;
let sssMats = [];          // { mat, u } — terrain (snow/sand), snow caps, runner rim
let sssLightDirWorld = new THREE.Vector3(-0.3, 0.8, -0.55).normalize();
let pmremRTs = [];         // keep PMREM render targets alive for the session
let hdriDebug = null;
let shadowCasterCount = 0;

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

// Phase 3 state — ⑦ planar reflection · ⑨ ambient/splash particles · ⑩ volumetric light shafts
let atmosphereReady = false;
let reflRT = null, reflOverlay = null, reflMat = null, mirrorCam = null;
let reflEnabled = false, reflFailed = false, reflRenderedCount = 0, reflFrame = 0;
let reflBias = null, reflTexMat = null, reflProjView = null;
let particleSpriteTex = null;
let ambientPts = null, ambientMat = null, ambientGeo = null;
let ambient = null;
let ambientPos = null, ambientSize = null, ambientAlpha = null, ambientPhase = null, ambientVel = null, ambientSway = null;
let splashPts = null, splashMat = null, splashGeo = null;
let splash = null;
let splashPos = null, splashSizeArr = null, splashAlphaArr = null, splashPhase = null;
let splashVel = null, splashLife = null, splashMaxLife = null, splashSize0 = null;
let particlePxPerUnit = 1404;
let atmLastNow = 0;
let volGroup = null, volShafts = [], lampCones = [];
let volEnabled = false;
let volShared = null, lampConeShared = null;
let shaftDir = null, shaftCam = null, shaftBottom = null, shaftTop = null, shaftMid = null, shaftX = null, shaftZ = null, shaftMat4 = null;

// Phase 4 state — ⑪ radial motion blur · ⑫ cinematic ACES colour grade (single post-process pass)
let ppRT = null, ppMat = null, ppScene = null, ppCam = null, ppQuad = null;
let ppEnabled = false, ppFailed = false, ppRenderedCount = 0;
let ppRTW = 0, ppRTH = 0, ppSamples = 0, ppHalfFloat = false, ppSoftwareGL = false;
let ppGradeEnv = '', ppLastError = '';
let ppSizeVec = null;
let ppSpeed = 0, ppBlur = 0.002, ppBoost = 0, ppExternalBoost = 0, ppLastNow = 0;

// Phase 5 — side3d (좌>>우 횡스크롤 풀 3D, transparent canvas over the user's wallpaper)
let sideScene = null, sideCamera = null, sideBuilt = false, sideFailed = false, sideLastError = '';
let sideSceneMode = false;             // true while the shared pools/runner are parented into sideScene
let sideActiveFlag = false, sideRenderCount = 0, sideEnv = '';
let sideLights = null;
let sideAssets = null;                 // env -> { groundMat, pathMat, groundTex, pathTex, groundTile, pathTile }
let sideGroundMesh = null, sidePathMesh = null, sideBackCurb = null, sideBackRail = null, sideFrontCurb = null, sideFrontRail = null;
let sideCurbMat = null, sideRailMat = null;
let sideCamCal = { w: 0, h: 0, H: 0, D: 0, R1: 0, tanH: 0 };
let sidePxPerUnit = 1400;
let sideAmbPts = null, sideAmbMat = null, sideAmbGeo = null;
let sideAmbPos = null, sideAmbSize = null, sideAmbAlpha = null, sideAmbPhase = null, sideAmbVel = null, sideAmbSway = null;
let sideAmb = { count: 0, env: '', swayFreq: 1 };
let sideSplashPts = null, sideSplashMat = null, sideSplashGeo = null;
let sideSplashPos = null, sideSplashSize = null, sideSplashAlpha = null, sideSplashPhase = null, sideSplashVel = null, sideSplashLife = null, sideSplashMaxLife = null, sideSplashSize0 = null;
let sideSplash = { cursor: 0, prevAir: false, strideIdx: 0, activeCount: 0, cfg: null };
let sideVolShared = null, sideShafts = [];
let sideScroll = 0, sideAtmLastNow = 0;
let sideEntityStats = { obs: 0, coin: 0, star: 0, powerup: 0, total: 0 };
let sideShaftDir = null, sideShaftCam = null, sideShaftMat4 = null, sideShaftX = null, sideShaftZ = null;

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
function isSideActive() {
  if (!isAvailable() || sideFailed || !sideBuilt || !sideActiveFlag) return false;
  try { return typeof GameState !== 'undefined' && GameState.viewMode === '2d'; } catch (e) { return false; }
}

function clearSideClass() {
  if (stageElRef && stageElRef.classList) stageElRef.classList.remove('side-gl-active');
}

function failGL(reason) {
  failureReason = reason || 'error';
  if (reason === 'contextlost') { contextLost = true; } else { failed = true; }
  activeFlag = false;
  sideActiveFlag = false;
  if (stageElRef && stageElRef.classList) { stageElRef.classList.remove('zr-gl-active'); stageElRef.classList.remove('side-gl-active'); }
  // Automatic fallback: repaint the existing Canvas 2D renderer immediately (next tick avoids re-entrancy)
  try {
    window.setTimeout(function () {
      try { if (typeof window.renderZ3d === 'function') window.renderZ3d(performance.now()); } catch (e) { /* ignore */ }
    }, 0);
  } catch (e) { /* ignore */ }
}

// side3d-only failure: keeps the z3d pipeline usable, just returns the 2D side view to its flat DOM fallback
function failSideGL(reason) {
  sideLastError = String(reason || 'side-error');
  sideFailed = true;
  sideActiveFlag = false;
  clearSideClass();
}
function forceSideFallback(reason) {
  failSideGL(reason || 'manual-side-fallback');
  return true;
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
    if (sideSceneMode) useSceneForZ3d();
    const now = (typeof nowArg === 'number') ? nowArg : performance.now();
    const env = (ENV_CFG[GameState.biomeEnv]) ? GameState.biomeEnv : 'day';
    if (env !== currentEnv) applyEnv(env);
    updateScene(now);
    // First frame: skip the mirror pass so the shadow map settles first. three r185 maps the requested
    // PCFSoftShadowMap → PCFShadowMap inside the first shadow render and recompiles every material; rendering to a
    // render target before that would cache a non-PCF shader variant for render targets (GL sampler mismatch).
    if (renderCount > 0) renderReflection();
    renderMainPass();
    renderCount++;
    if (!activeFlag || sideActiveFlag || (stageElRef && stageElRef.classList && stageElRef.classList.contains('side-gl-active'))) {
      activeFlag = true;
      sideActiveFlag = false;
      if (stageElRef && stageElRef.classList) { stageElRef.classList.remove('side-gl-active'); stageElRef.classList.add('zr-gl-active'); }
    }
    return true;
  } catch (err) {
    lastError = String((err && err.message) || err);
    failGL('render-exception');
    return false;
  }
}

// side3d-1.0 — 좌>>우 횡스크롤(2D) 모드를 투명 배경 3D로 렌더 (사용자 배경 사진은 DOM에 그대로 남고, 3D는 그 위에 합성)
function renderSide(nowArg) {
  if (!isAvailable() || sideFailed || !sideBuilt) return false;
  try {
    if (typeof GameState === 'undefined' || typeof stageMetrics === 'undefined') return false;
    if (GameState.viewMode !== '2d') return false;
    if (GameState.screen === 'start') {
      if (sideActiveFlag) { sideActiveFlag = false; clearSideClass(); }
      return false;
    }
    const w = Math.max(1, Math.round(stageMetrics.w || 0));
    const h = Math.max(1, Math.round(stageMetrics.h || 0));
    if (w < 2 || h < 2) return false;
    resizeIfNeeded(w, h);
    if (!sideSceneMode) useSceneForSide();
    const now = (typeof nowArg === 'number' && nowArg > 0) ? nowArg : performance.now();
    const env = (ENV_CFG[GameState.biomeEnv]) ? GameState.biomeEnv : 'day';
    if (env !== sideEnv) applySideEnv(env);
    updateSideScene(now, w, h);
    renderer.toneMappingExposure = ENV_CFG[sideEnv].exposure;
    renderer.setRenderTarget(null);
    renderer.render(sideScene, sideCamera);
    sideRenderCount++;
    if (!sideActiveFlag || (stageElRef && stageElRef.classList && !stageElRef.classList.contains('side-gl-active'))) {
      sideActiveFlag = true;
      if (stageElRef && stageElRef.classList) { stageElRef.classList.add('side-gl-active'); stageElRef.classList.remove('zr-gl-active'); }
    }
    return true;
  } catch (err) {
    sideLastError = String((err && err.message) || err);
    failSideGL('side-render-exception');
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

function shadowTypeName(t) {
  if (t === THREE.BasicShadowMap) return 'BasicShadowMap';
  if (t === THREE.PCFShadowMap) return 'PCFShadowMap';
  if (t === THREE.PCFSoftShadowMap) return 'PCFSoftShadowMap';
  if (t === THREE.VSMShadowMap) return 'VSMShadowMap';
  return String(t);
}

function getInfo() {
  const mat = envAssets && envAssets[currentEnv] ? envAssets[currentEnv] : null;
  let canvasDisplay = '';
  if (glCanvas && window.getComputedStyle) { try { canvasDisplay = window.getComputedStyle(glCanvas).display; } catch (e) { /* ignore */ } }
  return {
    version: JR_GL_VERSION,
    sideVersion: JR_SIDE_VERSION,
    sideActive: isSideActive(),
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
      alpha: true,
      clearAlpha: renderer.getClearAlpha(),
      toneMapping: 'ACESFilmic',
      outputColorSpace: 'srgb',
      shadowMap: {
        enabled: !!renderer.shadowMap.enabled,
        requestedType: 'PCFSoftShadowMap',
        type: shadowTypeName(renderer.shadowMap.type)
      }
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
    hdri: hdriDebug,
    hdriApplied: {
      env: currentEnv,
      sceneEnvironment: !!(scene && scene.environment && mat && scene.environment === mat.hdri),
      sceneEnvironmentIntensity: scene && typeof scene.environmentIntensity === 'number' ? scene.environmentIntensity : null,
      isPMREM: !!(mat && mat.hdri && mat.hdriRT && mat.hdriRT.isWebGLRenderTarget === true),
      mapping: mat && mat.hdri ? mat.hdri.mapping : null,
      cubeUVReflectionMapping: !!(mat && mat.hdri && mat.hdri.mapping === THREE.CubeUVReflectionMapping)
    },
    ao: {
      texture: !!(aoTex && aoTex.image),
      textureSize: aoTex && aoTex.image ? aoTex.image.width : 0,
      entityDiscs: pools ? pools.aoCount : 0,
      propDiscs: !!propAOInst,
      propDiscCapacity: propAOInst ? propAOInst.instanceMatrix.count : 0,
      playerDisc: !!(player && player.shadow),
      roadEdgeAndRut: true
    },
    sss: {
      materials: sssMats.length,
      env: currentEnv,
      color: ENV_CFG[currentEnv] ? ENV_CFG[currentEnv].sss.color : '',
      strength: ENV_CFG[currentEnv] ? ENV_CFG[currentEnv].sss.strength : 0,
      snowCaps: propInst ? !!propInst.snowLower : false,
      patched: sssMats.length > 0 && sssMats.every(function (s) { return typeof s.mat.onBeforeCompile === 'function' && !!s.mat.userData.sss; })
    },
    shadow: lights ? {
      enabled: !!(renderer && renderer.shadowMap.enabled),
      requestedType: 'PCFSoftShadowMap',
      type: renderer ? shadowTypeName(renderer.shadowMap.type) : '',
      mapSize: [lights.dir.shadow.mapSize.x, lights.dir.shadow.mapSize.y],
      radius: lights.dir.shadow.radius,
      castShadow: !!lights.dir.castShadow,
      bias: lights.dir.shadow.bias,
      normalBias: lights.dir.shadow.normalBias,
      casters: shadowCasterCount,
      receivers: [!!(roadMesh && roadMesh.receiveShadow), !!(terrainMesh && terrainMesh.receiveShadow)],
      hasShadowMap: !!lights.dir.shadow.map
    } : null,
    materials: {
      coinMetalness: pools ? pools.coinMat.metalness : 0,
      coinRoughness: pools ? pools.coinMat.roughness : 0,
      coinParts: pools ? pools.coinParts : null,
      starPuffyBevel: pools ? pools.starBevel : null,
      powerupGlass: pools ? pools.powerupGlass : null,
      runnerClothRoughness: player ? {
        jacket: player.jacketMat.roughness, cap: player.capMat.roughness,
        accent: player.accentMat.roughness, pants: player.pantsMat.roughness, cream: player.creamMat.roughness
      } : null,
      normalScale: mat && mat.roadMat.normalScale ? mat.roadMat.normalScale.x : 0
    },
    lights: lights ? {
      hemi: lights.hemi.intensity, dir: lights.dir.intensity, ambient: lights.ambient.intensity
    } : null,
    scroll: Math.round(roadScroll * 100) / 100,
    reflection: {
      enabled: reflEnabled && !reflFailed,
      size: [REFL_SIZE, REFL_SIZE],
      env: currentEnv,
      strength: REFLECT_CFG[currentEnv] ? REFLECT_CFG[currentEnv].strength : 0,
      renderedCount: reflRenderedCount,
      failed: reflFailed
    },
    particles: {
      enabled: !!(ambientPts && ambientMat && splashPts && splashMat),
      ambientCount: ambient ? ambient.count : 0,
      splashCount: SPLASH_MAX,
      splashActive: splash ? splash.activeCount : 0,
      env: currentEnv,
      ambientVisible: !!(ambientPts && ambientPts.visible),
      splashVisible: !!(splashPts && splashPts.visible)
    },
    volumetric: {
      enabled: volEnabled && volShafts.length > 0,
      shafts: volShafts.length,
      env: currentEnv,
      intensity: VOL_CFG[currentEnv] ? VOL_CFG[currentEnv].intensity : 0,
      lampCones: lampCones.length,
      lampConesVisible: lampCones.filter(function (c) { return c.visible; }).length
    },
    postProcess: {
      enabled: !!(ppEnabled && !ppFailed && ppRT && ppMat),
      failed: ppFailed,
      blurStrength: Math.round(ppBlur * 10000) / 10000,
      boostFactor: Math.round(ppBoost * 10000) / 10000,
      gradeEnv: ppGradeEnv || currentEnv,
      toneMapping: 'aces',
      vignette: (POST_GRADE_CFG[currentEnv] || POST_GRADE_CFG.day).vignette,
      rtSize: [ppRTW, ppRTH],
      speed: Math.round(ppSpeed),
      samples: ppSamples,
      hdrRT: ppHalfFloat,
      renderedCount: ppRenderedCount,
      safeRadius: POST_SAFE_RADIUS,
      blurCenter: [POST_CENTER_X, POST_CENTER_Y],
      grade: (function () {
        const g = POST_GRADE_CFG[currentEnv] || POST_GRADE_CFG.day;
        return {
          exposure: Math.round((ENV_CFG[currentEnv] || ENV_CFG.day).exposure * g.exposureMul * 1000) / 1000,
          contrast: g.contrast, saturation: g.saturation, tintStrength: g.tintStrength,
          shadowTint: g.shadowTint, highlightTint: g.highlightTint
        };
      })(),
      externalBoost: Math.round(ppExternalBoost * 1000) / 1000,
      lastError: ppLastError
    },
    counts: {
      sceneChildren: scene ? scene.children.length : 0,
      poolMeshes: pools ? pools.allMeshes.length : 0,
      poolEntityMeshes: pools ? pools.meshCount : 0
    }
  };
}

window.JoshuaRunGL = {
  version: JR_GL_VERSION,
  sideVersion: JR_SIDE_VERSION,
  isAvailable,
  isActive,
  isSideActive,
  renderFrame,
  renderSide,
  getInfo,
  getSideInfo,
  simulateContextLoss,
  forceFallback,
  forceSideFallback,
  setBoostBlur
};

// side3d-1.0 진단 — 검증·디버그용 (플레이 중 호출해도 할당 0)
function getSideInfo() {
  let canvasDisplay = '';
  if (glCanvas && window.getComputedStyle) { try { canvasDisplay = window.getComputedStyle(glCanvas).display; } catch (e) { /* ignore */ } }
  const sa = sideAssets && sideEnv ? sideAssets[sideEnv] : null;
  const cls = (stageElRef && stageElRef.classList) ? stageElRef.classList : null;
  const sCam = sideCamCal;
  const playerShadow = player ? player.shadow : null;
  let ctxAttr = null;
  try { ctxAttr = (renderer && renderer.getContextAttributes) ? renderer.getContextAttributes() : null; } catch (e) { ctxAttr = null; }
  return {
    version: JR_SIDE_VERSION,
    built: sideBuilt,
    failed: sideFailed,
    lastError: sideLastError,
    available: isAvailable(),
    active: isSideActive(),
    activeFlag: sideActiveFlag,
    sceneMode: sideSceneMode ? 'side' : 'z3d',
    renderCount: sideRenderCount,
    env: sideEnv,
    screen: (typeof GameState !== 'undefined') ? GameState.screen : '',
    viewMode: (typeof GameState !== 'undefined') ? GameState.viewMode : '',
    canvas: glCanvas ? {
      id: glCanvas.id,
      cssDisplay: canvasDisplay,
      width: glCanvas.width,
      height: glCanvas.height,
      pixelRatio: renderer ? renderer.getPixelRatio() : 0,
      alphaContext: !!(ctxAttr && ctxAttr.alpha),
      clearAlpha: renderer ? renderer.getClearAlpha() : -1,
      premultipliedAlpha: !!(ctxAttr && ctxAttr.premultipliedAlpha)
    } : null,
    stageClass: stageElRef ? String(stageElRef.className || '') : '',
    sideClassOn: !!(cls && cls.contains('side-gl-active')),
    domHidden: !!(cls && cls.contains('side-gl-active')),
    camera: {
      fov: SIDE_FOV, pitchDeg: Math.round(SIDE_PITCH * 180 / Math.PI),
      H: Math.round(sCam.H * 100) / 100, D: Math.round(sCam.D * 100) / 100,
      aspect: Math.round(sideCamera ? sideCamera.aspect * 1000 : 0) / 1000,
      groundLinePx: Math.round(sCam.h * SIDE_GROUND_FRAC),
      worldPerPx: SIDE_PX,
      pxPerUnit: Math.round(1 / SIDE_PX * 10) / 10
    },
    track: sa ? {
      env: sideEnv,
      ground: { map: !!(sa.groundMat.map && sa.groundMat.map.image), normalMap: !!(sa.groundMat.normalMap && sa.groundMat.normalMap.image), roughnessMap: !!(sa.groundMat.roughnessMap && sa.groundMat.roughnessMap.image), mapSize: sa.groundMat.map && sa.groundMat.map.image ? sa.groundMat.map.image.width : 0, repeat: [sa.groundMat.map.repeat.x, sa.groundMat.map.repeat.y] },
      path: { map: !!(sa.pathMat.map && sa.pathMat.map.image), normalMap: !!(sa.pathMat.normalMap && sa.pathMat.normalMap.image), roughnessMap: !!(sa.pathMat.roughnessMap && sa.pathMat.roughnessMap.image), mapSize: sa.pathMat.map && sa.pathMat.map.image ? sa.pathMat.map.image.width : 0, repeat: [sa.pathMat.map.repeat.x, sa.pathMat.map.repeat.y] },
      scroll: Math.round(sideScroll * 1000) / 1000,
      textureOffsetX: sa.pathTex ? Math.round(sa.pathTex[0].offset.x * 10000) / 10000 : 0,
      groundOffsetX: sa.groundTex ? Math.round(sa.groundTex[0].offset.x * 10000) / 10000 : 0,
      backCurb: !!(sideBackCurb && sideBackCurb.visible), backRail: !!(sideBackRail && sideBackRail.visible),
      frontCurb: !!(sideFrontCurb && sideFrontCurb.visible), frontRail: !!(sideFrontRail && sideFrontRail.visible),
      pathWidthWorld: Math.round((SIDE_PATH_NEAR - SIDE_PATH_FAR) * 100) / 100,
      zBack: SIDE_Z_BACK, zFront: SIDE_Z_FRONT
    } : null,
    shadow: sideLights ? {
      enabled: !!(renderer && renderer.shadowMap.enabled),
      type: renderer ? shadowTypeName(renderer.shadowMap.type) : '',
      mapSize: [sideLights.dir.shadow.mapSize.x, sideLights.dir.shadow.mapSize.y],
      radius: sideLights.dir.shadow.radius,
      castShadow: !!sideLights.dir.castShadow,
      hasShadowMap: !!sideLights.dir.shadow.map
    } : null,
    player: player ? {
      scale: Math.round(player.root.scale.x * 1000) / 1000,
      rotationY: Math.round(player.root.rotation.y * 1000) / 1000,
      worldX: Math.round(player.root.position.x * 1000) / 1000,
      worldY: Math.round(player.root.position.y * 1000) / 1000,
      screenPxX: Math.round((player.root.position.x / SIDE_PX + sCam.w / 2) * 10) / 10,
      shadowScale: playerShadow ? Math.round(playerShadow.scale.x * 1000) / 1000 : 0,
      shadowOpacity: playerShadow ? Math.round(playerShadow.material.opacity * 1000) / 1000 : 0,
      faceTexture: !!faceTex,
      inScene: !!(player.root.parent === sideScene)
    } : null,
    particles: {
      bokehCount: sideAmb ? sideAmb.count : 0,
      bokehVisible: !!(sideAmbPts && sideAmbPts.visible),
      splashCount: SIDE_SPLASH_MAX,
      splashActive: sideSplash ? sideSplash.activeCount : 0,
      env: sideAmb ? sideAmb.env : ''
    },
    shafts: { count: sideShafts.length, visible: sideShafts.filter(function (s) { return s.visible; }).length, intensity: sideVolShared ? Math.round(sideVolShared.uIntensity.value * 1000) / 1000 : 0 },
    entities: { visible: sideEntityStats.total, obs: sideEntityStats.obs, coin: sideEntityStats.coin, star: sideEntityStats.star, powerup: sideEntityStats.powerup },
    clearPx: {
      top: Math.round(sCam.h * 0.08), mid: Math.round(sCam.h * 0.45), aboveGround: Math.round(sCam.h * 0.78)
    }
  };
}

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
        alpha: true,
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
    // ⑥ Soft shadow — PCFSoftShadowMap requested; three r185 maps it to PCFShadowMap with shadow.radius (soft PCF)
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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

    shadowCasterCount = 0;
    let tMark = performance.now();
    buildAOTexture();          // ④ radial alpha AO canvas texture + shared plane geo/material (boot only)
    buildEnvAssets();          // ①②③ textures + ⑤ PMREM HDRI per env (boot only)
    const tEnv = performance.now();
    buildSceneBasics();        // lights+soft shadow, sky, sun, stars, clouds, terrain, road, rounded instanced props
    const tScene0 = performance.now();
    buildAtmosphere();         // ⑦ reflection RT/overlay + ⑨ particle pools + ⑩ volumetric shafts (boot only)
    const tScene = performance.now();
    buildPools();              // vinyl-toy entity pools mapped from `entities` (coins, stars, powerups, 9 obstacle kinds)
    const tPools = performance.now();
    buildPlayer();             // chubby vinyl-toy runner rig with the user's face dome
    buildZombies();
    const tRest = performance.now();
    initBreakdown = { textures: Math.round(tEnv - tMark), scene: Math.round(tScene0 - tEnv), atmosphere: Math.round(tScene - tScene0), pools: Math.round(tPools - tScene), runner: Math.round(tRest - tPools) }; tMark = tRest;
    applyEnv(ENV_CFG[GameState.biomeEnv] ? GameState.biomeEnv : 'day');
    resizeIfNeeded(Math.max(1, stageMetrics.w | 0), Math.max(1, stageMetrics.h | 0));
    // Phase 5 — side3d-1.0: transparent side-scroll scene sharing the boot-built pools/runner (built once, no play-time DOM)
    try {
      buildSideWorld();
      sideBuilt = true;
    } catch (eSide) {
      sideBuilt = false;
      sideFailed = true;
      sideLastError = String((eSide && eSide.message) || eSide);
    }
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
  // ⑨ point-sprite sizing: device pixels per world unit at distance 1
  particlePxPerUnit = Math.round((h * dpr) / (2 * Math.tan(camera.fov * Math.PI / 360)));
  // ⑪⑫ post-process RT follows the drawing-buffer size (resize-safe)
  resizePostRT();
}

// ---------- ④ AO texture (radial alpha gradient · multi-layer penumbra) ----------
function buildAOTexture() {
  const N = 128;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d');
  const g1 = ctx.createRadialGradient(N / 2, N / 2, N * 0.02, N / 2, N / 2, N * 0.5);
  g1.addColorStop(0.00, 'rgba(255,255,255,0.98)');
  g1.addColorStop(0.24, 'rgba(255,255,255,0.80)');
  g1.addColorStop(0.46, 'rgba(255,255,255,0.46)');
  g1.addColorStop(0.70, 'rgba(255,255,255,0.16)');
  g1.addColorStop(0.88, 'rgba(255,255,255,0.04)');
  g1.addColorStop(1.00, 'rgba(255,255,255,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, N, N);
  const g2 = ctx.createRadialGradient(N / 2, N / 2, N * 0.12, N / 2, N / 2, N * 0.5);
  g2.addColorStop(0.0, 'rgba(255,255,255,0.26)');
  g2.addColorStop(0.55, 'rgba(255,255,255,0.10)');
  g2.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  aoTex = t;
  aoPlaneGeo = new THREE.PlaneGeometry(1, 1);
  aoPlaneGeo.rotateX(-Math.PI / 2);
  aoMatBase = new THREE.MeshBasicMaterial({
    map: aoTex, color: 0x0a1a30, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false
  });
}
function makeAOMesh(scaleXZ, opacity) {
  const m = new THREE.Mesh(aoPlaneGeo, aoMatBase.clone());
  m.renderOrder = 2;
  m.scale.set(scaleXZ, 1, scaleXZ);
  m.material.opacity = opacity;
  m.visible = false;
  return m;
}

// ---------- ⑧ SSS helper: wrap-diffuse + rim subsurface tint via onBeforeCompile ----------
function applySubsurface(mat, color, strength) {
  const u = {
    uSssColor: { value: new THREE.Color(color || '#cfe9ff') },
    uSssStrength: { value: strength !== undefined ? strength : 0.25 },
    uSssDirView: { value: new THREE.Vector3(0, 0.7, -0.7).normalize() }
  };
  mat.userData.sss = u;
  mat.onBeforeCompile = function (shader) {
    shader.uniforms.uSssColor = u.uSssColor;
    shader.uniforms.uSssStrength = u.uSssStrength;
    shader.uniforms.uSssDirView = u.uSssDirView;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSssColor;\nuniform float uSssStrength;\nuniform vec3 uSssDirView;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{\n  vec3 nSss = normalize(vNormal);\n  vec3 vSss = normalize(vViewPosition);\n  vec3 lSss = normalize(uSssDirView);\n  float backS = pow(clamp(dot(nSss, -lSss) * 0.5 + 0.5, 0.0, 1.0), 1.6);\n  float rimS = pow(1.0 - clamp(dot(nSss, vSss), 0.0, 1.0), 2.0);\n  totalEmissiveRadiance += uSssColor * uSssStrength * (0.45 + 0.55 * backS) * (0.45 + 1.35 * rimS);\n}');
  };
  mat.customProgramCacheKey = function () { return 'jr-sss-v1'; };
  mat.needsUpdate = true;
  sssMats.push({ mat: mat, u: u });
  return u;
}

// ---------- build env assets (textures + materials + HDRI) ----------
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
  hdriDebug = { generator: 'PMREMGenerator', mapping: 'EquirectangularReflectionMapping', sourceSize: [512, 256], envs: {} };
  pmremRTs = [];
  detailNormalTex = makeTex(generateDetailNormal(128), false);
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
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
    // ⑧ snow / terrain subsurface tint — wrap + rim light that makes snow & sunlit sand glow softly
    applySubsurface(terrainMat, cfg.sss.color, cfg.sss.strength);

    const skyTex = makeTex(makeSkyGradientCanvas(cfg.sky, cfg.horizon, 64), true);
    skyTex.wrapS = THREE.ClampToEdgeWrapping; skyTex.wrapT = THREE.ClampToEdgeWrapping;

    // ⑤ procedural HDRI → PMREM cube environment map
    const hdriCanvas = makeHdriCanvas(cfg);
    const eqTex = new THREE.CanvasTexture(hdriCanvas);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.colorSpace = THREE.SRGBColorSpace;
    eqTex.needsUpdate = true;
    const hdriRT = pmrem.fromEquirectangular(eqTex);
    eqTex.dispose();
    pmremRTs.push(hdriRT);
    const hdri = hdriRT.texture;

    envAssets[env] = {
      cfg, roadMat, terrainMat, skyTex, hdri, hdriRT,
      roadTex: [roadMap, roadNormal, roadRough],
      terrainTex: [terrMap, terrNormal, terrRough],
      roadStats: road.stats, terrainStats: terr.stats,
      fog: new THREE.Fog(cfg.fog, 42, 152)
    };
    envDebug[env] = {
      label: cfg.label,
      road: { mapSize: road.canvasPx, normalMapSize: road.canvasPx, roughnessMapSize: road.canvasPx, roughness: road.stats, normalScale: cfg.normalScale },
      terrain: { mapSize: terr.stats.size, normalMapSize: terr.stats.size, roughnessMapSize: terr.stats.size, roughness: terr.stats, normalScale: Math.round(cfg.normalScale * 0.85 * 100) / 100 },
      hdri: { sourceSize: [512, 256], pmrem: true, envIntensity: cfg.envIntensity, sss: cfg.sss }
    };
    hdriDebug.envs[env] = {
      label: cfg.label, sourceSize: [512, 256], pmrem: true, cubeMap: !!hdri,
      envIntensity: cfg.envIntensity, sssColor: cfg.sss.color, sssStrength: cfg.sss.strength,
      sky: cfg.sky, horizon: cfg.horizon, glow: cfg.hdri.glow, stars: cfg.hdri.stars, clouds: cfg.hdri.clouds
    };
  }
  pmrem.dispose();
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

// ---------- rounding helpers (boot-time geometry builders) ----------
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  const rr = Math.min(r, Math.min(w, h) / 2 - 0.0005);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}
function roundedBoxGeo(w, h, d, r, bevel) {
  const b = bevel !== undefined ? bevel : Math.min(w, h, d) * 0.14;
  const rr = Math.max(0.005, Math.min(r !== undefined ? r : b * 2, Math.min(w, h) / 2 - 0.002));
  const depth = Math.max(0.01, d - b * 2);
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, h, rr), {
    depth: depth, bevelEnabled: true, bevelSize: Math.min(b, Math.min(w, h) / 2 - 0.002), bevelThickness: b, bevelSegments: 3, curveSegments: 6
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}
function roundedStarShape(outerR, innerR) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
  }
  const s = new THREE.Shape();
  const n = pts.length;
  const mid = function (a, b) { return new THREE.Vector2((a.x + b.x) / 2, (a.y + b.y) / 2); };
  const start = mid(pts[n - 1], pts[0]);
  s.moveTo(start.x, start.y);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const next = mid(pts[i], pts[(i + 1) % n]);
    s.quadraticCurveTo(p.x, p.y, next.x, next.y);
  }
  return s;
}
function heartShape(s) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.42 * s);
  sh.bezierCurveTo(-0.10 * s, -0.30 * s, -0.50 * s, -0.05 * s, -0.50 * s, 0.18 * s);
  sh.bezierCurveTo(-0.50 * s, 0.42 * s, -0.18 * s, 0.50 * s, 0, 0.26 * s);
  sh.bezierCurveTo(0.18 * s, 0.50 * s, 0.50 * s, 0.42 * s, 0.50 * s, 0.18 * s);
  sh.bezierCurveTo(0.50 * s, -0.05 * s, 0.10 * s, -0.30 * s, 0, -0.42 * s);
  return sh;
}
function shieldShape(s) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.52 * s);
  sh.bezierCurveTo(0.18 * s, 0.46 * s, 0.38 * s, 0.44 * s, 0.46 * s, 0.40 * s);
  sh.bezierCurveTo(0.48 * s, 0.06 * s, 0.34 * s, -0.30 * s, 0, -0.52 * s);
  sh.bezierCurveTo(-0.34 * s, -0.30 * s, -0.48 * s, 0.06 * s, -0.46 * s, 0.40 * s);
  sh.bezierCurveTo(-0.38 * s, 0.44 * s, -0.18 * s, 0.46 * s, 0, 0.52 * s);
  return sh;
}
function boltShape(s) {
  const pts = [[0.08, 0.55], [-0.36, 0.02], [-0.06, 0.02], [-0.22, -0.55], [0.36, 0.10], [0.04, 0.10], [0.24, 0.55]];
  const sh = new THREE.Shape();
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0] * s, y = pts[i][1] * s;
    if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
  }
  sh.closePath();
  return sh;
}
function makePebbleGeometry(radius, wSeg, hSeg, seed) {
  const geo = new THREE.SphereGeometry(radius, wSeg, hSeg);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1;
    const nx = v.x / len, ny = v.y / len, nz = v.z / len;
    const n = fbm(nx * 0.5 + 0.5, nz * 0.5 + 0.5, 4, 2, seed) - 0.5;
    const bump = Math.sin(nx * 3.1 + seed) * Math.cos(nz * 2.7 + ny * 2.1 + seed) * 0.05;
    const k = 1 + n * 0.24 + bump;
    v.multiplyScalar(k);
    v.y *= 0.78;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
function setShadowCasters(group) {
  group.traverse(function (o) {
    if (!o.isMesh) return;
    const m = o.material;
    o.castShadow = !(m && m.transparent);
    if (o.castShadow) shadowCasterCount++;
  });
}

// ---------- scene basics: lights (soft shadow), sky, sun/stars/clouds, ground, road, curbs, rails, rounded instanced props ----------
function buildSceneBasics() {
  lights = {
    hemi: new THREE.HemisphereLight(0xffffff, 0x888888, 1.4),
    dir: new THREE.DirectionalLight(0xffffff, 2.6),
    ambient: new THREE.AmbientLight(0xffffff, 0.3)
  };
  lights.dir.position.set(-7, 15, 7);
  // ⑥ soft shadow light — 1024² map (mobile-safe) · radius 4
  lights.dir.castShadow = true;
  lights.dir.shadow.mapSize.set(1024, 1024);
  lights.dir.shadow.radius = 4;
  lights.dir.shadow.bias = -0.0006;
  lights.dir.shadow.normalBias = 0.035;
  lights.dir.shadow.camera.left = -15;
  lights.dir.shadow.camera.right = 15;
  lights.dir.shadow.camera.top = 24;
  lights.dir.shadow.camera.bottom = -24;
  lights.dir.shadow.camera.near = 0.5;
  lights.dir.shadow.camera.far = 75;
  lights.dir.shadow.camera.updateProjectionMatrix();
  lights.dir.target.position.set(0, 0, -6);
  scene.add(lights.hemi, lights.dir, lights.ambient, lights.dir.target);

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

  // clouds (day/winter/sunset)
  {
    const cloudMatDay = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: false, toneMapped: false });
    const cloudGeo = new THREE.SphereGeometry(1, 12, 9);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const puffs = [[0, 0, 0, 6.2, 1.5, 2.6], [-4.6, -0.3, 0.2, 4.2, 1.2, 2.1], [4.2, 0.2, -0.2, 3.8, 1.1, 1.9], [0.5, 0.7, 0, 3.4, 1.1, 1.8]];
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

  // distant rounded mountain range on the horizon (color per env, fog-blended)
  {
    mountains = new THREE.Group();
    mountainMat = new THREE.MeshStandardMaterial({ color: 0x9cc4e6, roughness: 0.92, metalness: 0.0, flatShading: false });
    const mGeo = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const defs = [
      [-58, 24, -150, 1.0], [-34, 17, -142, 0.85], [-14, 11, -138, 0.7],
      [10, 13, -140, 0.78], [32, 19, -144, 0.9], [56, 26, -152, 1.05]
    ];
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const m = new THREE.Mesh(mGeo, mountainMat);
      m.position.set(d[0], -0.5, d[2]);
      m.scale.set(d[3] * 26, d[1] * 1.35, d[3] * 16);
      m.rotation.y = i * 0.6;
      mountains.add(m);
    }
    scene.add(mountains);
  }

  // terrain + road planes (receive soft shadows)
  {
    const tGeo = new THREE.PlaneGeometry(160, GL_TERRAIN_LEN);
    tGeo.rotateX(-Math.PI / 2);
    terrainMesh = new THREE.Mesh(tGeo, envAssets.day.terrainMat);
    terrainMesh.position.set(0, -0.035, GL_ROAD_Z_CENTER - 10);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    const rGeo = new THREE.PlaneGeometry(GL_ROAD_W, GL_ROAD_LEN);
    rGeo.rotateX(-Math.PI / 2);
    roadMesh = new THREE.Mesh(rGeo, envAssets.day.roadMat);
    roadMesh.position.set(0, 0.012, GL_ROAD_Z_CENTER);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);
  }

  // curbs + neon rails + instanced posts
  {
    curbMat = new THREE.MeshStandardMaterial({ color: 0x8d94a8, roughness: 0.86, metalness: 0.02, normalMap: detailNormalTex });
    curbMat.normalScale.set(0.5, 0.5);
    detailMats.push({ mat: curbMat, factor: 0.5 });
    const cGeo = roundedBoxGeo(0.30, 0.26, GL_ROAD_LEN, 0.12, 0.07);
    curbL = new THREE.Mesh(cGeo, curbMat); curbL.position.set(-(GL_ROAD_HALF + 0.13), 0.10, GL_ROAD_Z_CENTER); curbL.receiveShadow = true; scene.add(curbL);
    curbR = new THREE.Mesh(cGeo, curbMat); curbR.position.set((GL_ROAD_HALF + 0.13), 0.10, GL_ROAD_Z_CENTER); curbR.receiveShadow = true; scene.add(curbR);

    railMat = new THREE.MeshBasicMaterial({ color: 0x7fe3ff, toneMapped: false });
    const railGeo = new THREE.BoxGeometry(0.055, 0.055, GL_ROAD_LEN);
    railL = new THREE.Mesh(railGeo, railMat); railL.position.set(-(GL_ROAD_HALF + 0.05), 0.62, GL_ROAD_Z_CENTER); scene.add(railL);
    railR = new THREE.Mesh(railGeo, railMat); railR.position.set((GL_ROAD_HALF + 0.05), 0.62, GL_ROAD_Z_CENTER); scene.add(railR);

    postMat = new THREE.MeshBasicMaterial({ color: 0x7fe3ff, toneMapped: false });
    postInst = makeInstanced(new THREE.CapsuleGeometry(0.055, 0.64, 4, 8), postMat, 28);

    dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, toneMapped: false });
    dashInst = makeInstanced(new THREE.BoxGeometry(0.14, 0.022, 2.9), dashMat, 24);
  }

  // instanced prop pools (rounded snow-dome pines / smooth pebbles / round lamps / capsule cacti) — all created at boot
  {
    const trunkMat = detailStd(0x7a5230, { r: 0.86, normalFactor: 0.7 });
    const pineMat = detailStd(0x2f8a4c, { r: 0.80, normalFactor: 0.6, envMapIntensity: 0.55 });
    const pineMat2 = detailStd(0x40a45e, { r: 0.78, normalFactor: 0.6, envMapIntensity: 0.55 });
    const snowMat = detailStd(0xf6fbff, { r: 0.72, normalFactor: 0.4, envMapIntensity: 0.7 });
    applySubsurface(snowMat, '#cfe9ff', 0.34); // ⑧ snow-cap SSS (sky tint)
    const rockMat = detailStd(0x8a93a3, { r: 0.88, normalFactor: 0.75 });
    const cactusMat = detailStd(0x3f9458, { r: 0.78, normalFactor: 0.55 });
    const cactusFlowerMat = detailStd(0xff8fb0, { r: 0.62, normalFactor: 0.35, emissive: 0x5a1f33, emissiveIntensity: 0.25 });
    const poleMat = detailStd(0x3b4152, { r: 0.5, m: 0.45, normalFactor: 0.35 });
    lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, toneMapped: false });
    lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });

    propInst = {
      treeTrunk: makeInstanced(new THREE.CapsuleGeometry(0.18, 0.95, 6, 10), trunkMat, 20),
      treeLower: makeInstanced(new THREE.SphereGeometry(1.24, 18, 12), pineMat, 20),
      treeMid: makeInstanced(new THREE.SphereGeometry(0.98, 16, 12), pineMat2, 20),
      treeTop: makeInstanced(new THREE.SphereGeometry(0.70, 16, 12), pineMat, 20),
      snowLower: makeInstanced(new THREE.SphereGeometry(1.16, 16, 10), snowMat, 20),
      snowMid: makeInstanced(new THREE.SphereGeometry(0.94, 14, 10), snowMat, 20),
      snowTop: makeInstanced(new THREE.SphereGeometry(0.68, 14, 10), snowMat, 20),
      rock: makeInstanced(makePebbleGeometry(0.85, 18, 14, 7), rockMat, 22),
      lampPole: makeInstanced(new THREE.CapsuleGeometry(0.075, 3.0, 5, 8), poleMat, 18),
      lampHead: makeInstanced(new THREE.SphereGeometry(0.26, 14, 10), lampHeadMat, 18),
      lampGlow: makeInstanced(new THREE.SphereGeometry(0.36, 12, 10), lampGlowMat, 18),
      cactusBody: makeInstanced(new THREE.CapsuleGeometry(0.30, 1.8, 6, 12), cactusMat, 16),
      cactusArm: makeInstanced(new THREE.CapsuleGeometry(0.15, 0.50, 5, 8), cactusMat, 16),
      cactusArmH: makeInstanced(new THREE.CapsuleGeometry(0.13, 0.34, 5, 8), cactusMat, 16),
      cactusFlower: makeInstanced(new THREE.SphereGeometry(0.14, 10, 8), cactusFlowerMat, 16)
    };
    const propKeys = Object.keys(propInst);
    for (let i = 0; i < propKeys.length; i++) {
      const im = propInst[propKeys[i]];
      im.castShadow = propKeys[i] !== 'lampGlow';
      im.receiveShadow = false;
    }
    // ④ AO discs under props (instanced planes, matrices refreshed each frame)
    propAOInst = new THREE.InstancedMesh(aoPlaneGeo, aoMatBase.clone(), 80);
    propAOInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    propAOInst.frustumCulled = false;
    propAOInst.count = 0;
    propAOInst.visible = false;
    propAOInst.renderOrder = 2;
    scene.add(propAOInst);

    // deterministic slot layouts (x offset from road edge, z phase, scale, rotation)
    const rnd = (i, k) => ((i * 73 + k * 29) % 100) / 100;
    propSlots = { trees: [], lamps: [], rocks: [], cacti: [] };
    for (let i = 0; i < 18; i++) {
      const side = (i % 2 === 0) ? -1 : 1;
      propSlots.trees.push({ side, x: side * (3.6 + rnd(i, 1) * 3.2), z0: -4 - i * 6.4, scale: 0.82 + rnd(i, 2) * 0.5, rot: i * 1.37 });
    }
    for (let i = 0; i < 16; i++) {
      const side = (i % 2 === 0) ? 1 : -1;
      propSlots.lamps.push({ side, x: side * (3.05 + rnd(i, 3) * 0.25), z0: -8 - i * 14.2, scale: 1.0, rot: side > 0 ? Math.PI : 0 });
    }
    for (let i = 0; i < 20; i++) {
      const side = (i % 2 === 0) ? -1 : 1;
      propSlots.rocks.push({ side, x: side * (3.1 + rnd(i, 4) * 4.6), z0: -2 - i * 5.6, scale: 0.42 + rnd(i, 5) * 0.72, rot: rnd(i, 6) * 6.28 });
    }
    for (let i = 0; i < 14; i++) {
      const side = (i % 2 === 0) ? 1 : -1;
      propSlots.cacti.push({ side, x: side * (3.8 + rnd(i, 7) * 2.6), z0: -5 - i * 8.4, scale: 0.78 + rnd(i, 8) * 0.45, rot: rnd(i, 9) * 6.28 });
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
  // ---- coins: bevel-extruded gold disc + torus rim + convex dome disc + embossed cushion star + glint ----
  const coinShape = new THREE.Shape();
  coinShape.absarc(0, 0, 0.40, 0, Math.PI * 2, false);
  const coinBodyGeo = new THREE.ExtrudeGeometry(coinShape, {
    depth: 0.09, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 26
  });
  coinBodyGeo.translate(0, 0, -0.045);
  const coinRimGeo = new THREE.TorusGeometry(0.415, 0.05, 12, 28);
  const coinDomeGeo = new THREE.SphereGeometry(0.30, 22, 12);
  coinDomeGeo.scale(1, 1, 0.24);
  const coinStarGeo = new THREE.ExtrudeGeometry(roundedStarShape(0.175, 0.085), {
    depth: 0.025, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 8
  });
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffc400, metalness: 0.88, roughness: 0.18, emissive: 0x6b3f00, emissiveIntensity: 0.40, envMapIntensity: 1.5
  });
  const coinRingMat = new THREE.MeshStandardMaterial({
    color: 0xd99500, metalness: 0.86, roughness: 0.24, emissive: 0x3a2200, emissiveIntensity: 0.35, envMapIntensity: 1.35
  });
  const coinStarMat = new THREE.MeshStandardMaterial({
    color: 0xffe066, metalness: 0.84, roughness: 0.16, emissive: 0xffb300, emissiveIntensity: 0.38, envMapIntensity: 1.5
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false });
  const glintGeo = new THREE.SphereGeometry(0.028, 8, 6);

  // ---- stars: puffy cushion 5-point star (large bevel) + warm gold emissive halo rim ----
  const starGeo = new THREE.ExtrudeGeometry(roundedStarShape(0.62, 0.36), {
    depth: 0.14, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.17, bevelSegments: 5, curveSegments: 12
  });
  starGeo.center();
  const starHaloGeo = new THREE.ExtrudeGeometry(roundedStarShape(0.70, 0.40), {
    depth: 0.03, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10
  });
  starHaloGeo.center();
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd94a, metalness: 0.55, roughness: 0.24, emissive: 0xffaa00, emissiveIntensity: 0.72, envMapIntensity: 1.35
  });
  const starHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffe27a, transparent: true, opacity: 0.30, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending
  });

  // ---- powerups: glossy translucent glass marble capsule + floating cute 3D icon ----
  const puKinds = ['magnet', 'shield', 'boost', 'freeze', 'bomb', 'heart'];
  const puCols = { magnet: 0x53b5f9, shield: 0x2df0c8, boost: 0xffc400, freeze: 0x7fe3ff, bomb: 0xff9f43, heart: 0xff6b95 };
  const puGlassGeo = new THREE.SphereGeometry(0.46, 26, 20);
  const puHighlightGeo = new THREE.SphereGeometry(0.06, 10, 8);
  const puRingGeo = new THREE.TorusGeometry(0.55, 0.028, 8, 28);
  const puGlassMat = {}, puRingMat = {}, puCoreMat = {}, puGlass = {};
  for (let i = 0; i < puKinds.length; i++) {
    const k = puKinds[i], col = puCols[k];
    puGlassMat[k] = new THREE.MeshPhysicalMaterial({
      color: col, transparent: true, opacity: 0.24, roughness: 0.08, metalness: 0.0,
      clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.8, depthWrite: false
    });
    puCoreMat[k] = new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false
    });
    puRingMat[k] = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: col, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.55
    });
    puGlass[k] = {
      glass: new THREE.Mesh(puGlassGeo, puGlassMat[k]),
      core: new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 14), puCoreMat[k]),
      highlight: new THREE.Mesh(puHighlightGeo, glintMat),
      ring: new THREE.Mesh(puRingGeo, puRingMat[k])
    };
  }
  // shared icon materials / geometries
  const iconMats = {
    white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.25, envMapIntensity: 1.2 }),
    red: new THREE.MeshStandardMaterial({ color: 0xff4d5e, roughness: 0.3, metalness: 0.2, emissive: 0x5a1018, emissiveIntensity: 0.4 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xe8eef8, roughness: 0.2, metalness: 0.75, envMapIntensity: 1.3 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffd84a, roughness: 0.22, metalness: 0.55, emissive: 0xffaa00, emissiveIntensity: 0.55 }),
    mint: new THREE.MeshStandardMaterial({ color: 0xf2fffb, roughness: 0.28, metalness: 0.15, emissive: 0x2df0c8, emissiveIntensity: 0.35 }),
    ice: new THREE.MeshStandardMaterial({ color: 0xeafcff, roughness: 0.2, metalness: 0.2, emissive: 0x7fe3ff, emissiveIntensity: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x23243a, roughness: 0.22, metalness: 0.5 }),
    pink: new THREE.MeshStandardMaterial({ color: 0xff7aa2, roughness: 0.26, metalness: 0.15, emissive: 0xb02448, emissiveIntensity: 0.45 }),
    spark: new THREE.MeshBasicMaterial({ color: 0xffdd46 })
  };
  const iconGeos = {
    magnetArc: new THREE.TorusGeometry(0.15, 0.055, 10, 18, Math.PI),
    magnetTip: new THREE.CapsuleGeometry(0.052, 0.07, 4, 10),
    shield: new THREE.ExtrudeGeometry(shieldShape(0.42), { depth: 0.07, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 10 }),
    bolt: new THREE.ExtrudeGeometry(boltShape(0.60), { depth: 0.07, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }),
    snowArm: roundedBoxGeo(0.055, 0.42, 0.06, 0.027, 0.02),
    snowCore: new THREE.SphereGeometry(0.085, 10, 8),
    bombBody: new THREE.SphereGeometry(0.19, 16, 12),
    bombFuse: new THREE.CapsuleGeometry(0.035, 0.10, 4, 8),
    bombSpark: new THREE.SphereGeometry(0.055, 8, 6),
    heart: new THREE.ExtrudeGeometry(heartShape(0.62), { depth: 0.08, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 12 })
  };
  iconGeos.shield.center(); iconGeos.bolt.center(); iconGeos.heart.center();

  function buildPowerupIcon(kind) {
    const g = new THREE.Group();
    if (kind === 'magnet') {
      const arc = new THREE.Mesh(iconGeos.magnetArc, iconMats.red);
      arc.rotation.z = Math.PI; g.add(arc);
      for (let s = -1; s <= 1; s += 2) {
        const tip = new THREE.Mesh(iconGeos.magnetTip, iconMats.silver);
        tip.position.set(s * 0.15, -0.02, 0); g.add(tip);
      }
    } else if (kind === 'shield') {
      g.add(new THREE.Mesh(iconGeos.shield, iconMats.mint));
    } else if (kind === 'boost') {
      g.add(new THREE.Mesh(iconGeos.bolt, iconMats.gold));
    } else if (kind === 'freeze') {
      for (let k = 0; k < 3; k++) {
        const arm = new THREE.Mesh(iconGeos.snowArm, iconMats.ice);
        arm.rotation.z = (k * Math.PI) / 3; g.add(arm);
      }
      g.add(new THREE.Mesh(iconGeos.snowCore, iconMats.white));
    } else if (kind === 'bomb') {
      g.add(new THREE.Mesh(iconGeos.bombBody, iconMats.dark));
      const fuse = new THREE.Mesh(iconGeos.bombFuse, iconMats.white);
      fuse.position.set(0.10, 0.18, 0); fuse.rotation.z = -0.5; g.add(fuse);
      const sp = new THREE.Mesh(iconGeos.bombSpark, iconMats.spark);
      sp.position.set(0.16, 0.27, 0); g.add(sp);
    } else if (kind === 'heart') {
      g.add(new THREE.Mesh(iconGeos.heart, iconMats.pink));
    }
    return g;
  }

  // ---- shared obstacle materials (satin vinyl-toy look; roughness ~0.55–0.72 for body parts) ----
  const M = {
    wood: detailStd(0xd09555, { r: 0.68, normalFactor: 0.55 }),
    woodDark: detailStd(0x9a612f, { r: 0.72, normalFactor: 0.5 }),
    orange: detailStd(0xff7b2c, { r: 0.58, normalFactor: 0.4 }),
    orangeDark: detailStd(0xd9540a, { r: 0.62, normalFactor: 0.4 }),
    white: detailStd(0xf6f8fc, { r: 0.6, normalFactor: 0.35 }),
    yellow: detailStd(0xffdd46, { r: 0.56, metalness: 0.08, normalFactor: 0.35 }),
    black: detailStd(0x232338, { r: 0.5, normalFactor: 0.3 }),
    metal: detailStd(0xa7b4d2, { r: 0.34, m: 0.6, normalFactor: 0.4 }),
    metalDark: detailStd(0x5c6680, { r: 0.44, m: 0.5, normalFactor: 0.4 }),
    green: detailStd(0x66a852, { r: 0.68, normalFactor: 0.5 }),
    greenDark: detailStd(0x45803a, { r: 0.72, normalFactor: 0.5 }),
    red: new THREE.MeshStandardMaterial({ color: 0xff3b4a, emissive: 0xff2a3a, emissiveIntensity: 0.85, roughness: 0.32, metalness: 0.1 }),
    blue: detailStd(0x5a7cff, { r: 0.58, normalFactor: 0.4 }),
    blueLight: detailStd(0xa9beff, { r: 0.58, normalFactor: 0.35 }),
    squirrel: detailStd(0xd47a38, { r: 0.68, normalFactor: 0.5 }),
    squirrelLight: detailStd(0xf0a15c, { r: 0.66, normalFactor: 0.45 }),
    bomb: detailStd(0x2a2c4a, { r: 0.16, m: 0.55, normalFactor: 0.18, envMapIntensity: 1.2 }),
    fuse: detailStd(0xd9a05a, { r: 0.66, normalFactor: 0.4 }),
    pink: detailStd(0xff8fa6, { r: 0.6, normalFactor: 0.3 }),
    ribbon: detailStd(0xff5f7a, { r: 0.6, normalFactor: 0.3 }),
    eyeWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.02 }),
    eyeBlack: new THREE.MeshStandardMaterial({ color: 0x16161f, roughness: 0.22, metalness: 0.1 }),
    eyeRed: new THREE.MeshStandardMaterial({ color: 0xff3040, emissive: 0xff2030, emissiveIntensity: 0.9, roughness: 0.3 }),
    spark: new THREE.MeshBasicMaterial({ color: 0xffdd46 })
  };
  const sparkHaloMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const bombGlintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });

  pools = {
    coinMat, coinRoughness: coinMat.roughness, coinMetalness: coinMat.metalness,
    coinParts: ['extrudeBody', 'torusRim', 'domeDisc', 'embossStar'],
    starBevel: { bevelSize: 0.15, bevelThickness: 0.17, bevelSegments: 5 },
    powerupGlass: { material: 'MeshPhysicalMaterial', clearcoat: 1.0, roughness: 0.08, icons: puKinds.slice() },
    allMeshes: [], meshCount: 0, aoCount: 0,
    coin: [], star: [], powerup: { magnet: [], shield: [], boost: [], freeze: [], bomb: [], heart: [] },
    obs: { squirrel: [], cone: [], crate: [], tallCrate: [], barrier: [], bomb: [], drone: [], bird: [], walker: [] }
  };

  function attachEntityAO(group, designW, opacity) {
    const ao = makeAOMesh(designW * 0.62, opacity);
    scene.add(ao);
    group.userData.ao = ao;
    pools.aoCount++;
    return ao;
  }
  function countMeshes(group) {
    group.traverse(function (o) { if (o.isMesh) pools.meshCount++; });
  }

  // coins (32) — 4-part beveled gold toy coin + glint
  for (let i = 0; i < 32; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(coinBodyGeo, coinMat); g.add(body);
    const rim = new THREE.Mesh(coinRimGeo, coinRingMat); g.add(rim);
    const dome = new THREE.Mesh(coinDomeGeo, coinMat); dome.position.z = 0.085; g.add(dome);
    const star = new THREE.Mesh(coinStarGeo, coinStarMat); star.position.z = 0.135; g.add(star);
    const glint = new THREE.Mesh(glintGeo, glintMat); glint.position.set(-0.19, 0.20, 0.10); g.add(glint);
    setShadowCasters(g);
    g.visible = false;
    scene.add(g);
    const item = { obj: g, kind: 'coin', designW: 1.0, designH: 1.0, ao: attachEntityAO(g, 1.0, 0.44) };
    countMeshes(g); pools.coin.push(item); pools.allMeshes.push(item);
  }
  // stars (16) — puffy cushion star + gold halo rim
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(starGeo, starMat); g.add(m);
    const halo = new THREE.Mesh(starHaloGeo, starHaloMat); g.add(halo);
    setShadowCasters(g);
    g.visible = false;
    scene.add(g);
    const item = { obj: g, kind: 'star', designW: 1.12, designH: 1.12, ao: attachEntityAO(g, 1.12, 0.44) };
    countMeshes(g); pools.star.push(item); pools.allMeshes.push(item);
  }
  // powerups (3 per kind = 18) — glass marble capsule with floating 3D icon
  for (let ki = 0; ki < puKinds.length; ki++) {
    const kind = puKinds[ki];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const parts = puGlass[kind];
      const glass = new THREE.Mesh(parts.glass.geometry, parts.glass.material);
      const core = new THREE.Mesh(parts.core.geometry, parts.core.material);
      const ring = new THREE.Mesh(parts.ring.geometry, parts.ring.material);
      ring.rotation.x = Math.PI / 2;
      const highlight = new THREE.Mesh(parts.highlight.geometry, parts.highlight.material);
      highlight.position.set(-0.17, 0.22, 0.34);
      highlight.scale.set(1.5, 0.8, 0.4);
      const icon = buildPowerupIcon(kind);
      icon.scale.setScalar(1.22);
      g.add(core, icon, ring, highlight, glass);
      g.userData.ring = ring;
      g.userData.icon = icon;
      setShadowCasters(g);
      g.visible = false;
      scene.add(g);
      const item = { obj: g, kind: 'powerup', puKind: kind, designW: 1.28, designH: 1.28, ao: attachEntityAO(g, 1.16, 0.44) };
      countMeshes(g); pools.powerup[kind].push(item); pools.allMeshes.push(item);
    }
  }
  // obstacles: 4 meshes per kind (9 kinds = 36)
  for (const kind of Object.keys(pools.obs)) {
    for (let i = 0; i < 4; i++) {
      const built = buildObstacleMesh(kind, M, { sparkHaloMat: sparkHaloMat, bombGlintMat: bombGlintMat });
      built.obj.visible = false;
      scene.add(built.obj);
      setShadowCasters(built.obj);
      const item = { obj: built.obj, kind, designW: built.w, designH: built.h, parts: built.parts || null, ao: attachEntityAO(built.obj, Math.max(built.w, built.h * 0.8), 0.5) };
      countMeshes(built.obj); pools.obs[kind].push(item); pools.allMeshes.push(item);
    }
  }
}

function obsMesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  return m;
}

// geometry bottom sits at y = 0; world sizes match game px sizes × GL_PX. Every kind is rounded into a vinyl toy.
function buildObstacleMesh(kind, M, extra) {
  const g = new THREE.Group();
  const parts = {};
  const W = (px) => px * GL_PX;
  let w = 1.0, h = 1.0;
  if (kind === 'cone') {
    w = W(26); h = W(34); // 1.04 × 1.36
    const base = obsMesh(new THREE.TorusGeometry(w * 0.40, 0.065, 10, 24), M.orangeDark, 0, 0.065, 0);
    base.rotation.x = Math.PI / 2; g.add(base);
    const bodyH = h - 0.20;
    g.add(obsMesh(new THREE.ConeGeometry(w * 0.37, bodyH, 18), M.orange, 0, 0.08 + bodyH / 2, 0));
    g.add(obsMesh(new THREE.SphereGeometry(w * 0.10, 14, 10), M.orange, 0, 0.08 + bodyH - 0.015, 0));
    const stripeR = w * 0.37 * (1 - 0.56) + 0.02;
    const stripe = obsMesh(new THREE.TorusGeometry(stripeR, 0.038, 8, 20), M.white, 0, 0.08 + bodyH * 0.56, 0);
    stripe.rotation.x = Math.PI / 2; g.add(stripe);
    g.add(obsMesh(new THREE.SphereGeometry(w * 0.085, 12, 10), M.white, 0, 0.08 + bodyH * 0.9, 0)); // round white tip dot
  } else if (kind === 'crate' || kind === 'tallCrate') {
    const tall = kind === 'tallCrate';
    w = W(34); h = W(tall ? 54 : 34);
    const d = w * 0.92;
    if (tall) {
      g.add(obsMesh(roundedBoxGeo(w * 0.92, h * 0.46, d, 0.14, 0.08), M.wood, 0, h * 0.24, 0));
      g.add(obsMesh(roundedBoxGeo(w * 0.84, h * 0.45, d * 0.94, 0.14, 0.08), M.woodDark, 0.02, h * 0.73, 0));
      g.add(obsMesh(roundedBoxGeo(w * 0.14, h * 0.92, 0.05, 0.02, 0.02), M.ribbon, 0, h * 0.48, d / 2 + 0.05));
      const topBow = obsMesh(new THREE.SphereGeometry(w * 0.10, 12, 10), M.ribbon, 0, h * 0.985, 0);
      topBow.scale.set(1.2, 0.7, 1.2); g.add(topBow);
    } else {
      g.add(obsMesh(roundedBoxGeo(w * 0.92, h * 0.90, d, 0.18, 0.09), M.wood, 0, h * 0.47, 0));
      g.add(obsMesh(roundedBoxGeo(w * 0.14, h * 0.92, 0.05, 0.02, 0.02), M.ribbon, 0, h * 0.47, d / 2 + 0.05));
      g.add(obsMesh(roundedBoxGeo(w * 0.92, h * 0.14, 0.05, 0.02, 0.02), M.ribbon, 0, h * 0.47, d / 2 + 0.055));
      const bowL = obsMesh(new THREE.SphereGeometry(w * 0.11, 12, 10), M.ribbon, -w * 0.12, h * 0.955, 0);
      bowL.scale.set(1.2, 0.72, 1.0);
      const bowR = obsMesh(new THREE.SphereGeometry(w * 0.11, 12, 10), M.ribbon, w * 0.12, h * 0.955, 0);
      bowR.scale.set(1.2, 0.72, 1.0);
      g.add(bowL, bowR, obsMesh(new THREE.SphereGeometry(w * 0.06, 10, 8), M.yellow, 0, h * 0.965, 0.02));
    }
  } else if (kind === 'barrier') {
    w = W(44); h = W(36); // 1.76 × 1.44
    const barR = h * 0.15;
    const bar = obsMesh(new THREE.CapsuleGeometry(barR, w * 0.68, 8, 16), M.yellow, 0, h * 0.76, 0);
    bar.rotation.z = Math.PI / 2; g.add(bar);
    for (let k = 0; k < 3; k++) {
      const b = obsMesh(roundedBoxGeo(w * 0.10, h * 0.28, 0.30, 0.03, 0.025), M.black, (-0.72 + k * 0.72) * w * 0.30, h * 0.76, 0.14);
      b.rotation.z = -0.32; g.add(b);
    }
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.CapsuleGeometry(h * 0.075, h * 0.40, 6, 12), M.metalDark, s * w * 0.32, h * 0.30, 0));
      const foot = obsMesh(new THREE.SphereGeometry(h * 0.115, 12, 10), M.metalDark, s * w * 0.32, h * 0.075, 0);
      foot.scale.set(1.25, 0.62, 1.0); g.add(foot);
    }
    const lamp = obsMesh(new THREE.SphereGeometry(h * 0.065, 12, 10), M.red, 0, h * 0.965, 0);
    g.add(lamp); parts.lamp = lamp;
  } else if (kind === 'bomb') {
    w = W(32); h = W(34);
    const r = w * 0.43;
    g.add(obsMesh(new THREE.SphereGeometry(r, 22, 16), M.bomb, 0, h * 0.42, 0));
    const glint = obsMesh(new THREE.SphereGeometry(r * 0.26, 12, 10), extra.bombGlintMat, -r * 0.34, h * 0.42 + r * 0.32, r * 0.62);
    glint.scale.set(1.25, 0.62, 0.35); g.add(glint);
    const cap = obsMesh(new THREE.CylinderGeometry(r * 0.34, r * 0.4, 0.12, 14), M.metalDark, 0, h * 0.42 + r * 0.94, 0);
    g.add(cap);
    const fuse = obsMesh(new THREE.CapsuleGeometry(0.058, 0.24, 5, 10), M.fuse, w * 0.14, h * 0.88, 0);
    fuse.rotation.z = -0.5; g.add(fuse);
    const spark = new THREE.Group();
    spark.position.set(w * 0.28, h * 0.985, 0);
    spark.add(new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), M.spark));
    spark.add(new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), extra.sparkHaloMat));
    g.add(spark);
    parts.spark = spark;
  } else if (kind === 'drone') {
    w = W(38); h = W(26); // 1.52 × 1.04
    const bodyY = h * 0.58;
    const body = obsMesh(new THREE.SphereGeometry(0.36, 20, 14), M.metal, 0, bodyY, 0);
    body.scale.set(1.25, 0.74, 1.1); g.add(body);
    // cute face (white eyes + dark pupils) + belly light
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.SphereGeometry(0.105, 12, 10), M.eyeWhite, s * 0.15, bodyY + 0.05, 0.34));
      g.add(obsMesh(new THREE.SphereGeometry(0.052, 10, 8), M.eyeBlack, s * 0.15, bodyY + 0.05, 0.425));
    }
    g.add(obsMesh(new THREE.SphereGeometry(0.06, 10, 8), M.blueLight, 0, bodyY - 0.14, 0.31));
    const rotors = [];
    for (let s = -1; s <= 1; s += 2) {
      const arm = obsMesh(new THREE.CapsuleGeometry(0.045, w * 0.2, 4, 8), M.metalDark, s * w * 0.30, bodyY + 0.04, 0);
      arm.rotation.z = Math.PI / 2; g.add(arm);
      const rotorPos = s * w * 0.43;
      const guard = obsMesh(new THREE.TorusGeometry(w * 0.155, 0.028, 8, 18), M.metalDark, rotorPos, bodyY + 0.16, 0);
      guard.rotation.x = Math.PI / 2; g.add(guard);
      const rg = new THREE.Group();
      rg.position.set(rotorPos, bodyY + 0.16, 0);
      const blade = new THREE.Mesh(roundedBoxGeo(w * 0.34, 0.045, 0.075, 0.02, 0.015), M.blueLight);
      const blade2 = new THREE.Mesh(roundedBoxGeo(0.075, 0.045, w * 0.34, 0.02, 0.015), M.blueLight);
      rg.add(blade, blade2, new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M.metalDark));
      rg.userData.spinSign = s;
      g.add(rg);
      rotors.push(rg);
    }
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.CapsuleGeometry(0.05, h * 0.26, 4, 10), M.metalDark, s * w * 0.2, h * 0.22, 0));
      const foot = obsMesh(new THREE.SphereGeometry(0.085, 10, 8), M.metalDark, s * w * 0.2, h * 0.05, 0.04);
      g.add(foot);
    }
    parts.rotors = rotors;
  } else if (kind === 'bird') {
    w = W(36); h = W(24); // 1.44 × 0.96
    const bodyY = h * 0.5;
    const body = obsMesh(new THREE.SphereGeometry(0.36, 18, 14), M.blue, 0, bodyY, 0);
    body.scale.set(0.9, 0.78, 1.2); g.add(body);
    g.add(obsMesh(new THREE.SphereGeometry(0.24, 16, 12), M.blue, 0, bodyY + 0.18, 0.30));
    const beak = obsMesh(new THREE.ConeGeometry(0.095, 0.2, 12), M.yellow, 0, bodyY + 0.15, 0.56);
    beak.rotation.x = Math.PI / 2; g.add(beak);
    g.add(obsMesh(new THREE.SphereGeometry(0.055, 10, 8), M.orangeDark, 0, bodyY + 0.15, 0.67)); // rounded beak tip
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.SphereGeometry(0.072, 10, 8), M.eyeWhite, s * 0.10, bodyY + 0.25, 0.50));
      g.add(obsMesh(new THREE.SphereGeometry(0.04, 8, 6), M.eyeBlack, s * 0.10, bodyY + 0.25, 0.555));
    }
    const wingGeo = new THREE.SphereGeometry(0.27, 12, 8);
    const wingL = new THREE.Group(); wingL.position.set(-0.24, bodyY + 0.06, 0);
    const wlm = obsMesh(wingGeo, M.blueLight, -w * 0.22, 0, 0); wlm.scale.set(1.05, 0.26, 0.95); wingL.add(wlm);
    const wingR = new THREE.Group(); wingR.position.set(0.24, bodyY + 0.06, 0);
    const wrm = obsMesh(wingGeo, M.blueLight, w * 0.22, 0, 0); wrm.scale.set(1.05, 0.26, 0.95); wingR.add(wrm);
    g.add(wingL, wingR);
    const tail = obsMesh(new THREE.SphereGeometry(0.16, 10, 8), M.blueLight, 0, bodyY - 0.02, -0.42);
    tail.scale.set(1.3, 0.5, 1.0); g.add(tail);
    parts.wingL = wingL; parts.wingR = wingR;
  } else if (kind === 'squirrel') {
    w = W(34); h = W(28); // 1.36 × 1.12
    const b = obsMesh(new THREE.SphereGeometry(0.42, 18, 14), M.squirrel, 0, h * 0.36, 0);
    b.scale.set(0.9, 1.0, 1.15); g.add(b);
    g.add(obsMesh(new THREE.SphereGeometry(0.31, 16, 12), M.squirrelLight, 0, h * 0.72, 0.20));
    // big round ears + inner pink
    for (let s = -1; s <= 1; s += 2) {
      const ear = obsMesh(new THREE.SphereGeometry(0.125, 12, 10), M.squirrelLight, s * 0.17, h * 0.98, 0.16);
      ear.scale.set(0.8, 1.25, 0.6); g.add(ear);
      const inner = obsMesh(new THREE.SphereGeometry(0.07, 10, 8), M.pink, s * 0.17, h * 0.98, 0.205);
      inner.scale.set(0.75, 1.1, 0.4); g.add(inner);
      g.add(obsMesh(new THREE.SphereGeometry(0.075, 10, 8), M.eyeWhite, s * 0.13, h * 0.76, 0.455));
      g.add(obsMesh(new THREE.SphereGeometry(0.045, 8, 6), M.eyeBlack, s * 0.13, h * 0.76, 0.51));
      g.add(obsMesh(new THREE.SphereGeometry(0.085, 10, 8), M.squirrelLight, s * 0.15, h * 0.30, 0.34));
    }
    g.add(obsMesh(new THREE.SphereGeometry(0.045, 8, 6), M.eyeRed, 0, h * 0.67, 0.52));
    // fluffy puffy tail
    const tail = new THREE.Group(); tail.position.set(0.28, h * 0.5, -0.12); tail.rotation.z = -0.4;
    const t1 = obsMesh(new THREE.SphereGeometry(0.30, 14, 12), M.squirrelLight, 0.10, 0.22, 0); t1.scale.set(0.75, 1.12, 0.75); tail.add(t1);
    const t2 = obsMesh(new THREE.SphereGeometry(0.22, 14, 12), M.squirrelLight, 0.17, 0.50, 0); tail.add(t2);
    g.add(tail);
    parts.tail = tail;
  } else if (kind === 'walker') {
    w = W(30); h = W(36); // 1.2 × 1.44
    g.add(obsMesh(new THREE.CapsuleGeometry(0.32, 0.60, 8, 14), M.green, 0, h * 0.46, 0));
    g.add(obsMesh(new THREE.SphereGeometry(0.35, 16, 12), M.green, 0, h * 0.82, 0));
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.SphereGeometry(0.10, 12, 10), M.eyeWhite, s * 0.135, h * 0.86, 0.27));
      g.add(obsMesh(new THREE.SphereGeometry(0.052, 10, 8), M.eyeRed, s * 0.135, h * 0.86, 0.335));
      const arm = obsMesh(new THREE.CapsuleGeometry(0.085, 0.34, 5, 10), M.greenDark, s * 0.44, h * 0.62, 0.08);
      arm.rotation.z = s * 0.95; g.add(arm);
      const hand = obsMesh(new THREE.SphereGeometry(0.10, 10, 8), M.greenDark, s * 0.60, h * 0.70, 0.08);
      g.add(hand);
      const foot = obsMesh(new THREE.SphereGeometry(0.11, 10, 8), M.greenDark, s * 0.16, 0.08, 0.07);
      foot.scale.set(1.0, 0.62, 1.35); g.add(foot);
    }
    const mouth = obsMesh(new THREE.SphereGeometry(0.085, 10, 8), M.black, 0, h * 0.74, 0.31);
    mouth.scale.set(1.25, 0.55, 0.4); g.add(mouth);
  }
  return { obj: g, w, h, parts };
}

// ---------- runner rig: chubby vinyl toy (big round head, glass face dome, pom-pom beanie, ear muffs, scarf) ----------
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

  // palette materials — matte/satin vinyl-toy feel (roughness 0.55–0.72)
  const jacketCol = (typeof zPalette !== 'undefined' && zPalette.jacket) || '#53b5f9';
  const accentCol = (typeof zPalette !== 'undefined' && zPalette.accent) || '#ffdd46';
  const capCol = (typeof zPalette !== 'undefined' && zPalette.cap) || '#ffd23f';
  const hairCol = (typeof zPalette !== 'undefined' && zPalette.hair) || '#231813';
  const jacketMat = detailStd(jacketCol, { r: 0.62, normalFactor: 0.26 });
  jacketMat.color.lerp(tmpColor.set(0x3fa4f5), 0.55); // start with the same blended runner blue as before
  const accentMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.56, metalness: 0.04 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.66, metalness: 0.02 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd8b6, roughness: 0.68, metalness: 0.02 });
  const pantsMat = detailStd(0x2f3f68, { r: 0.70, normalFactor: 0.34 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf6f8fc, roughness: 0.58, metalness: 0.02 });
  const shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.62, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.72, metalness: 0.02 });
  const capMat = detailStd(capCol, { r: 0.66, normalFactor: 0.28 });
  const pomMat = new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.95, metalness: 0.0 });
  const blackMat = new THREE.MeshBasicMaterial({ color: 0x0b0b14 });
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex || null, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide,
    color: 0xffffff, toneMapped: false
  });
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transparent: true, opacity: 0.20, roughness: 0.05, metalness: 0.0,
    clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.7, depthWrite: false
  });
  const domeHiMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.46, depthWrite: false, toneMapped: false });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff8fa6, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  // ⑧ runner rim SSS (sky tint; recolored per env)
  const jacketSss = applySubsurface(jacketMat, '#cfe9ff', 0.22);
  const capSss = applySubsurface(capMat, '#cfe9ff', 0.18);

  // ---- chubby belly torso + hem + drawstrings + hood ----
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.47, 28, 20), jacketMat);
  torso.scale.set(1.0, 0.95, 0.9);
  torso.position.y = 1.02;
  body.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.075, 12, 26), accentMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.74;
  body.add(belt);
  for (let s = -1; s <= 1; s += 2) {
    const cord = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.15, 4, 8), creamMat);
    cord.position.set(s * 0.09, 1.13, 0.435);
    cord.rotation.x = 0.1; cord.rotation.z = s * 0.12;
    body.add(cord);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), creamMat);
    knot.position.set(s * 0.10, 1.03, 0.445);
    body.add(knot);
  }
  // hood bump behind the neck
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 12), jacketMat);
  hood.scale.set(1.08, 0.55, 0.72);
  hood.position.set(0, 1.33, -0.28);
  body.add(hood);
  // face badge on the belly (cream bezel + face sticker, like the 2D front emblem)
  const badgeRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.032, 10, 26), creamMat);
  badgeRim.position.set(0, 1.0, 0.445);
  body.add(badgeRim);
  const badgeBack = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), blackMat);
  badgeBack.position.set(0, 1.0, 0.443);
  body.add(badgeBack);
  const badgeFace = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), faceMat);
  badgeFace.position.set(0, 1.0, 0.447);
  body.add(badgeFace);

  // ---- arms (pivot at shoulders) — puffy sleeves + mitten gloves + cuffs ----
  const arms = [];
  for (let s = -1; s <= 1; s += 2) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.49, 1.26, 0);
    pivot.rotation.z = s * 0.25;
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.22, 6, 14), jacketMat);
    sleeve.position.y = -0.17;
    pivot.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.048, 10, 18), accentMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.30;
    pivot.add(cuff);
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), creamMat);
    mitten.position.y = -0.40;
    pivot.add(mitten);
    body.add(pivot);
    arms.push(pivot);
  }

  // ---- legs (pivot at hips) — short chubby pants + round canvas sneakers ----
  const legs = [];
  for (let s = -1; s <= 1; s += 2) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.20, 0.66, 0);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.22, 6, 14), pantsMat);
    legMesh.position.y = -0.17;
    pivot.add(legMesh);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 12), shoeMat);
    shoe.scale.set(1.0, 0.66, 1.45);
    shoe.position.set(0, -0.42, 0.09);
    pivot.add(shoe);
    const sole = new THREE.Mesh(roundedBoxGeo(0.32, 0.09, 0.48, 0.05, 0.035), shoeSoleMat);
    sole.position.set(0, -0.51, 0.09);
    pivot.add(sole);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), creamMat);
    toe.scale.set(1.05, 0.7, 0.8);
    toe.position.set(0, -0.40, 0.30);
    pivot.add(toe);
    body.add(pivot);
    legs.push(pivot);
  }

  // ---- big round head ----
  const head = new THREE.Group();
  head.position.set(0, 1.92, 0);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.54, 28, 20), skinMat);
  head.add(skull);
  // hair tuft peeking out at the back/sides under the beanie
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.552, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), hairMat);
  hair.rotation.x = 0.75;
  hair.position.y = 0.03;
  head.add(hair);
  // round beanie + rolled cuff + fluffy pom-pom
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.565, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.50), capMat);
  cap.position.y = 0.07;
  head.add(cap);
  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.475, 0.095, 12, 30), capMat);
  beanieCuff.rotation.x = Math.PI / 2;
  beanieCuff.position.y = 0.075;
  head.add(beanieCuff);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), pomMat);
  pom.position.y = 0.665;
  head.add(pom);
  const pom2 = new THREE.Mesh(new THREE.SphereGeometry(0.10, 14, 10), pomMat);
  pom2.position.set(0.10, 0.60, 0.06);
  head.add(pom2);
  const capBtn = pom2; // legacy reference kept on player
  // ear muffs (small round puffs on both sides)
  const muffs = [];
  for (let s = -1; s <= 1; s += 2) {
    const muff = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), creamMat);
    muff.scale.set(0.62, 1.0, 1.0);
    muff.position.set(s * 0.53, -0.05, 0.02);
    head.add(muff);
    muffs.push(muff);
  }
  // ---- face: photo sticker + cream bezel + convex clear glass dome + glint + blush ----
  const faceZ = 0.545;
  const headRim = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.038, 12, 32), creamMat);
  headRim.position.set(0, -0.06, faceZ);
  head.add(headRim);
  const headRimOuter = new THREE.Mesh(new THREE.TorusGeometry(0.392, 0.02, 8, 32), accentMat);
  headRimOuter.position.set(0, -0.06, faceZ - 0.012);
  head.add(headRimOuter);
  const headFaceBack = new THREE.Mesh(new THREE.CircleGeometry(0.33, 32), blackMat);
  headFaceBack.position.set(0, -0.06, faceZ - 0.006);
  head.add(headFaceBack);
  const headFace = new THREE.Mesh(new THREE.CircleGeometry(0.305, 32), faceMat);
  headFace.position.set(0, -0.06, faceZ + 0.002);
  head.add(headFace);
  // convex glass dome: sphere cap radius 0.408, half-angle 54° → rim radius 0.33, bulge ~0.17
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.408, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.30), domeMat);
  dome.rotation.x = Math.PI / 2;
  dome.position.set(0, -0.06, faceZ - 0.408 * Math.cos(Math.PI * 0.30));
  head.add(dome);
  const domeHi = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), domeHiMat);
  domeHi.scale.set(1.25, 0.42, 0.2);
  domeHi.position.set(-0.15, 0.15, faceZ + 0.108);
  domeHi.rotation.z = 0.62;
  head.add(domeHi);
  const domeHi2 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), domeHiMat);
  domeHi2.position.set(0.16, -0.11, faceZ + 0.112);
  head.add(domeHi2);
  const blushes = [];
  for (let s = -1; s <= 1; s += 2) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), blushMat);
    blush.scale.set(1.0, 0.62, 0.22);
    blush.position.set(s * 0.29, -0.225, faceZ + 0.025);
    head.add(blush);
    blushes.push(blush);
  }

  // ---- scarf ring + flowing scarf tail (segmented, animated) ----
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.088, 12, 28), accentMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 1.42;
  body.add(scarfRing);
  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.24, 1.40, 0.12);
  const scarfSegs = [];
  const segGeo = new THREE.CapsuleGeometry(0.068, 0.13, 5, 10);
  let segNode = scarfTail;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    const mesh = new THREE.Mesh(segGeo, accentMat);
    mesh.rotation.x = Math.PI / 2; // capsule axis → +Z (streams toward the camera / behind the runner)
    mesh.position.z = 0.115;
    seg.add(mesh);
    segNode.add(seg);
    scarfSegs.push(seg);
    segNode = seg;
    seg.position.z = i === 0 ? 0.0 : 0.165;
  }
  const scarfTip = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), creamMat);
  scarfTip.position.z = 0.25;
  segNode.add(scarfTip);
  body.add(scarfTail);

  // shield bubble
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 22, 16),
    new THREE.MeshStandardMaterial({
      color: 0x2df0c8, emissive: 0x2df0c8, emissiveIntensity: 0.45, transparent: true, opacity: 0.24,
      roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false
    })
  );
  shield.position.y = 1.08;
  shield.visible = false;
  root.add(shield);

  // turbo flame streak (toward camera +Z)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffdd46, transparent: true, opacity: 0.82, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.15, 10), flameMat);
  flame.rotation.x = Math.PI / 2;
  flame.position.set(0, 1.0, 0.75);
  flame.visible = false;
  root.add(flame);
  const flameBlue = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 10), new THREE.MeshBasicMaterial({ color: 0x53b5f9, transparent: true, opacity: 0.8, depthWrite: false }));
  flameBlue.rotation.x = Math.PI / 2;
  flameBlue.position.set(0.22, 0.9, 0.62);
  flameBlue.visible = false;
  root.add(flameBlue);

  // ④ AO grounding disc (radial alpha gradient; shrinks/fades with jump height)
  const shadow = makeAOMesh(2.0, 0.55);
  shadow.visible = true;
  shadow.position.set(0, 0.032, 0);
  scene.add(shadow);

  setShadowCasters(root);
  shield.castShadow = false; flame.castShadow = false; flameBlue.castShadow = false;
  dome.castShadow = false; domeHi.castShadow = false; domeHi2.castShadow = false;
  headFace.castShadow = false; badgeFace.castShadow = false;

  player = {
    root, body, head, arms, legs, torso, belt, hair, cap, capBtn, shield, flame, flameBlue, shadow,
    jacketMat, accentMat, capMat, hairMat, pantsMat, skinMat, faceMat, flameMat,
    creamMat, pomMat, dome, domeHi, domeHi2, pom, pom2, muffs, blushes, scarfSegs, scarfTail, scarfTip,
    sssUniforms: [jacketSss, capSss]
  };
}

function buildZombies() {
  const zMat = detailStd(0x5f9f4a, { r: 0.68, normalFactor: 0.5 });
  const zDark = detailStd(0x44803a, { r: 0.72, normalFactor: 0.5 });
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xff3b4b, emissive: 0xff2a3a, emissiveIntensity: 0.9, roughness: 0.3 });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.52, 7, 14), zMat);
    body.position.y = 0.72;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 12), zMat);
    head.position.y = 1.42;
    g.add(head);
    for (let s = -1; s <= 1; s += 2) {
      g.add(obsMesh(new THREE.SphereGeometry(0.085, 10, 8), eyeWhite, s * 0.10, 1.47, 0.24));
      g.add(obsMesh(new THREE.SphereGeometry(0.045, 8, 6), eyeMat, s * 0.10, 1.47, 0.30));
      const arm = obsMesh(new THREE.CapsuleGeometry(0.075, 0.40, 4, 10), zDark, s * 0.40, 1.12, 0.10);
      arm.rotation.z = Math.PI / 2; g.add(arm);
      g.add(obsMesh(new THREE.CapsuleGeometry(0.09, 0.42, 4, 10), zDark, s * 0.15, 0.30, 0));
    }
    // small AO disc under each zombie
    const zao = makeAOMesh(0.95, 0.42);
    zao.visible = true;
    zao.position.set(0, 0.005, 0);
    g.add(zao);
    setShadowCasters(g);
    zao.castShadow = false;
    g.visible = false;
    g.scale.setScalar(0.92);
    scene.add(g);
    zombiePool.push(g);
  }
}

// ============================================================================
// Phase 3 — ⑦ planar reflection · ⑨ ambient 3D particles + footstep splash · ⑩ volumetric light shafts
// (every texture / geometry / render target / particle buffer is created once in buildAtmosphere at boot;
//  per-frame code only updates typed arrays + uniforms → zero DOM creation during play)
// ============================================================================

// ---------- Phase 3 tuning tables (per environment) ----------
const REFL_SIZE = 256;
const REFLECT_CFG = {
  day:    { strength: 0.12, wetFloor: 0.30, tint: '#e6f0ff', fresPow: 2.2, edge: 0.50, mirage: 0.0, gain: 1.1 },
  night:  { strength: 0.36, wetFloor: 0.55, tint: '#c2e2ff', fresPow: 2.0, edge: 0.48, mirage: 0.0, gain: 1.75 },
  desert: { strength: 0.055, wetFloor: 0.10, tint: '#ffd39a', fresPow: 2.6, edge: 0.30, mirage: 0.40, gain: 1.0 },
  winter: { strength: 0.48, wetFloor: 0.12, tint: '#e0f1ff', fresPow: 1.8, edge: 0.52, mirage: 0.0, gain: 1.2 }
};

const AMBIENT_MAX = 320;
const SPLASH_MAX = 48;
const AMBIENT_CFG = {
  day:    { count: 220, color: '#fff0c2', opacity: 0.58, twinkle: 0.35, sizeLo: 0.035, sizeHi: 0.085, vxLo: -0.25, vxHi: 0.45, vyLo: 0.05, vyHi: 0.32, vzLo: 0.25, vzHi: 0.75, swayAmp: 0.35, swayFreq: 0.8, additive: false },
  night:  { count: 240, color: '#d7f0ff', opacity: 0.85, twinkle: 0.88, sizeLo: 0.05, sizeHi: 0.13, vxLo: -0.25, vxHi: 0.25, vyLo: 0.02, vyHi: 0.22, vzLo: 0.10, vzHi: 0.45, swayAmp: 0.45, swayFreq: 0.6, additive: true },
  desert: { count: 280, color: '#ffd08a', opacity: 0.62, twinkle: 0.15, sizeLo: 0.05, sizeHi: 0.12, vxLo: 2.4, vxHi: 4.6, vyLo: -0.05, vyHi: 0.30, vzLo: 0.35, vzHi: 1.10, swayAmp: 0.45, swayFreq: 1.1, additive: false },
  winter: { count: 300, color: '#f6fbff', opacity: 0.92, twinkle: 0.25, sizeLo: 0.045, sizeHi: 0.11, vxLo: -1.7, vxHi: 0.5, vyLo: -3.2, vyHi: -1.4, vzLo: 0.50, vzHi: 1.70, swayAmp: 0.55, swayFreq: 1.3, additive: false }
};
const SPLASH_CFG = {
  day:    { color: '#fff5dc', opacity: 0.78, gravity: 5.2, sizeLo: 0.05, sizeHi: 0.10, power: 1.0 },
  night:  { color: '#aee6ff', opacity: 0.88, gravity: 7.4, sizeLo: 0.05, sizeHi: 0.10, power: 1.15 },
  desert: { color: '#ecc389', opacity: 0.85, gravity: 5.0, sizeLo: 0.05, sizeHi: 0.11, power: 1.05 },
  winter: { color: '#f0f9ff', opacity: 0.92, gravity: 5.6, sizeLo: 0.055, sizeHi: 0.115, power: 1.1 }
};

const VOL_SHAFT_COUNT = 6;
const LAMP_CONE_COUNT = 3;
const VOL_CFG = {
  day:    { color: '#fff0c0', intensity: 0.30, shafts: 6, lampCones: false, lampConeIntensity: 0.0 },
  night:  { color: '#bcd6ff', intensity: 0.34, shafts: 6, lampCones: true, lampConeIntensity: 0.30 },
  desert: { color: '#ffbb72', intensity: 0.52, shafts: 6, lampCones: false, lampConeIntensity: 0.0 },
  winter: { color: '#dcefff', intensity: 0.34, shafts: 6, lampCones: false, lampConeIntensity: 0.0 }
};
const SHAFT_DEFS = [
  { bx: -2.4, bz: -24, w: 2.6, len: 42, seed: 0.13 },
  { bx: -0.9, bz: -16, w: 3.2, len: 48, seed: 0.37 },
  { bx:  0.9, bz: -30, w: 3.0, len: 54, seed: 0.59 },
  { bx:  2.4, bz: -18, w: 2.4, len: 44, seed: 0.71 },
  { bx: -1.7, bz: -38, w: 3.6, len: 58, seed: 0.83 },
  { bx:  1.8, bz: -46, w: 3.4, len: 60, seed: 0.97 }
];
const LAMP_CONE_DEFS = [
  { seed: 0.21 }, { seed: 0.53 }, { seed: 0.79 }
];

// ---------- ⑦ reflection shaders (projective mirror sample + Fresnel + roughness-inverse ice mask) ----------
const REFL_VS = `
uniform mat4 uReflMatrix;
varying vec2 vUv;
varying vec4 vRefl;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vRefl = uReflMatrix * wp;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const REFL_FS = `
uniform sampler2D uReflTex;
uniform sampler2D uRoughMap;
uniform float uStrength;
uniform float uGain;
uniform float uWetFloor;
uniform float uFresPow;
uniform float uEdge;
uniform float uMaskRepeatY;
uniform float uMaskOffsetY;
uniform float uMirage;
uniform vec3 uTint;
varying vec2 vUv;
varying vec4 vRefl;
varying vec3 vWorldPos;
void main() {
  vec2 ruv = vRefl.xy / max(vRefl.w, 0.0001);
  float inb = step(0.0, ruv.x) * step(ruv.x, 1.0) * step(0.0, ruv.y) * step(ruv.y, 1.0);
  float rough = texture2D(uRoughMap, vec2(vUv.x, vUv.y * uMaskRepeatY + uMaskOffsetY)).r;
  float ice = smoothstep(0.50, 0.14, rough);
  float mask = mix(uWetFloor, 1.0, ice);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = clamp(V.y, 0.0, 1.0);
  float fres = pow(1.0 - ndv, uFresPow);
  float ang = mix(uEdge, 1.0, fres);
  vec3 refl = texture2D(uReflTex, clamp(ruv, 0.002, 0.998)).rgb;
  // Phase 4: the reflection target holds linear radiance and the post-process pass now applies ACES + sRGB
  // to the whole frame, so the mirror sample is blended in linear space (no gamma pre-encode).
  refl = max(refl, 0.0);
  float a = clamp(uStrength * uGain * mask * ang * inb, 0.0, 0.92);
  vec3 col = refl * uTint;
  col = mix(col, vec3(1.0, 0.86, 0.66), clamp(uMirage * (0.35 + 0.65 * fres), 0.0, 1.0));
  gl_FragColor = vec4(col, a);
}`;

// ---------- ⑨ particle point-sprite shaders (radial-alpha sprite + per-particle size / alpha / twinkle) ----------
const PARTICLE_VS = `
attribute float aSize;
attribute float aAlpha;
attribute float aPhase;
uniform float uTime;
uniform float uTwinkle;
uniform float uPxPerUnit;
varying float vAlpha;
varying float vTw;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = max(1.0, -mv.z);
  float tw = 1.0 - uTwinkle + uTwinkle * (0.5 + 0.5 * sin(uTime * (1.6 + fract(aPhase) * 2.2) + aPhase * 6.2831));
  vTw = tw;
  vAlpha = aAlpha;
  float ps = aSize * uPxPerUnit / dist * (0.82 + 0.18 * tw);
  gl_PointSize = clamp(ps, 1.0, 64.0);
  gl_Position = projectionMatrix * mv;
}`;

const PARTICLE_FS = `
uniform sampler2D uSprite;
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
varying float vTw;
void main() {
  vec4 sp = texture2D(uSprite, gl_PointCoord);
  float a = sp.a * vAlpha * uOpacity * vTw;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}`;

// ---------- ⑩ volumetric god-ray + street-lamp halo shaders (additive, soft gradient + shimmer noise) ----------
const VOL_VS = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const VOL_FS = `
uniform vec3 uColor;
uniform float uIntensity;
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
void main() {
  float u = vUv.x;
  float v = vUv.y;
  float edge = smoothstep(0.0, 0.30, u) * smoothstep(1.0, 0.70, u);
  float vert = smoothstep(0.0, 0.20, v) * (1.0 - smoothstep(0.78, 1.0, v)) * (0.35 + 0.65 * v);
  float n1 = sin(u * 7.0 + uSeed * 9.0 + sin(v * 4.5 - uTime * 0.45 + uSeed * 2.0) * 1.4);
  float n2 = sin(v * 9.0 - uTime * 0.65 + uSeed * 5.0 + u * 2.5);
  float shimmer = 0.70 + 0.30 * (0.5 + 0.5 * n1) * (0.6 + 0.4 * (0.5 + 0.5 * n2));
  float pulse = 0.85 + 0.15 * sin(uTime * 0.6 + uSeed * 6.0);
  float a = edge * vert * shimmer * pulse * uIntensity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0));
}`;

const LAMP_CONE_FS = `
uniform vec3 uColor;
uniform float uIntensity;
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
void main() {
  float v = clamp(vUv.y, 0.0, 1.0);
  float beam = pow(v, 1.8);
  float ripple = 0.88 + 0.12 * sin(uTime * 1.3 + uSeed * 4.0 + v * 5.0);
  float a = beam * ripple * uIntensity;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0));
}`;

// ============================================================================
// Phase 4 — ⑪ speed-linked radial motion blur · ⑫ cinematic ACES colour grade
// Single integrated post-process pass: scene → offscreen WebGLRenderTarget → fullscreen quad (OrthographicCamera +
// ShaderMaterial). RT + quad + material are created once at boot (zero DOM creation during play).
// ============================================================================
const POST_CENTER_X = 0.5;          // radial blur centre (vanishing point just ahead of the runner)
const POST_CENTER_Y = 0.5;
const POST_SAFE_RADIUS = 0.185;     // inner safe circle — runner + face stay crisp
const POST_SAFE_SOFT = 0.155;       // soft falloff toward the outer area
const POST_BLUR_BASE_LO = 0.002;    // normal running (speed 240 px/s)
const POST_BLUR_BASE_HI = 0.005;    // top base speed (470 px/s)
const POST_BLUR_BOOST = 0.023;      // + boost → up to 0.028
const POST_BLUR_MAX = 0.028;
const POST_SPEED_MIN = 240;
const POST_SPEED_MAX = 620;         // 470 × 1.12 turbo × 1.45 boost ≈ 763 → clamped to 1
const POST_RT_MAX_DIM = 2560;       // dpr-safe cap on the offscreen target's longest side

// ⑫ per-environment LUT tint (vectors are display-space RGB in 0..1)
const POST_GRADE_CFG = {
  day:    { exposureMul: 1.02, contrast: 1.05, saturation: 1.12, tintStrength: 0.07, vignette: 0.16,
            shadowTint: [0.84, 0.92, 1.00], highlightTint: [1.00, 0.96, 0.85], rimColor: [1.00, 0.95, 0.78] },
  night:  { exposureMul: 1.02, contrast: 1.08, saturation: 1.05, tintStrength: 0.17, vignette: 0.30,
            shadowTint: [0.29, 0.33, 0.84], highlightTint: [0.56, 0.96, 1.00], rimColor: [0.50, 0.92, 1.00] },
  desert: { exposureMul: 1.00, contrast: 1.08, saturation: 1.07, tintStrength: 0.17, vignette: 0.24,
            shadowTint: [0.42, 0.29, 0.79], highlightTint: [1.00, 0.77, 0.55], rimColor: [1.00, 0.81, 0.60] },
  winter: { exposureMul: 1.02, contrast: 1.06, saturation: 1.03, tintStrength: 0.11, vignette: 0.20,
            shadowTint: [0.77, 0.86, 1.00], highlightTint: [1.00, 0.94, 0.82], rimColor: [0.91, 0.96, 1.00] }
};

const POST_VS = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const POST_FS = `
uniform sampler2D uScene;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform float uBlurStrength;
uniform float uBoost;
uniform float uSafeRadius;
uniform float uSafeSoft;
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform float uTintStrength;
uniform float uVignette;
uniform vec3 uRimColor;
uniform float uTime;
varying vec2 vUv;

vec3 RRTAndODTFit(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}
// ACES Filmic (same fit three.js uses) with exposure built in
vec3 acesFilmic(vec3 color) {
  const mat3 ACESInputMat = mat3(
    vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383),
    vec3(0.04823, 0.01566, 0.83777)
  );
  const mat3 ACESOutputMat = mat3(
    vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276),
    vec3(-0.07367, -0.00605, 1.07602)
  );
  color *= uExposure / 0.6;
  color = ACESInputMat * color;
  color = RRTAndODTFit(color);
  color = ACESOutputMat * color;
  return clamp(color, 0.0, 1.0);
}
vec3 linearToSRGB(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 d = (vUv - uCenter) * vec2(aspect, 1.0);
  float dist = length(d);

  // ⑪ radial / zoom blur — 7 taps pulled toward the vanishing point, masked to the outer area
  float mask = smoothstep(uSafeRadius, uSafeRadius + uSafeSoft, dist);
  float blur = uBlurStrength * mask;
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 7; i++) {
    float t = float(i) / 6.0;
    float scale = 1.0 - t * blur;
    vec2 uv = uCenter + (vUv - uCenter) * scale;
    float w = 1.0 - t * 0.30;
    acc += texture2D(uScene, clamp(uv, vec2(0.0005), vec2(0.9995))).rgb * w;
    wsum += w;
  }
  vec3 col = acc / wsum;

  // ⑫ cinematic grade — exposure + ACES Filmic → sRGB → S-curve contrast → saturation → split tint
  col = acesFilmic(col);
  col = linearToSRGB(col);
  col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = clamp(mix(vec3(luma), col, uSaturation), 0.0, 1.0);

  luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float shadowW = smoothstep(0.50, 0.06, luma);
  float highW = smoothstep(0.52, 0.96, luma);
  float centerProtect = mix(0.45, 1.0, mask);      // runner face keeps a natural skin tone
  float tAmt = uTintStrength * centerProtect;
  vec3 lumaV = vec3(0.2126, 0.7152, 0.0722);
  vec3 shT = uShadowTint * (luma / max(dot(uShadowTint, lumaV), 0.001));
  vec3 hiT = uHighlightTint * (luma / max(dot(uHighlightTint, lumaV), 0.001));
  col = mix(col, clamp(shT, 0.0, 1.0), shadowW * tAmt);
  col = mix(col, clamp(hiT, 0.0, 1.0), highW * tAmt);

  // vignette + faint boost speed-line rim
  float maxR = length(vec2(aspect * 0.5, 0.5));
  float r = clamp(dist / maxR, 0.0, 1.0);
  col *= 1.0 - smoothstep(0.52, 1.0, r) * uVignette;
  float rim = smoothstep(0.55, 1.0, r) * uBoost;
  if (rim > 0.001) {
    float ang = atan(d.y, d.x + 1e-5);
    float a01 = (ang / 6.2831853 + 0.5) * 72.0;
    float cell = floor(a01);
    float frac = fract(a01);
    float h = fract(sin(cell * 127.1 + 31.7) * 43758.5453);
    float flick = 0.55 + 0.45 * sin(uTime * (7.0 + h * 10.0) + cell * 2.3);
    float line = smoothstep(0.30, 0.50, frac) * (1.0 - smoothstep(0.50, 0.70, frac));
    float streak = line * step(0.52, h) * flick * smoothstep(0.55, 1.0, r);
    col = mix(col, clamp(col + uRimColor, 0.0, 1.0), clamp(streak * rim * 0.32, 0.0, 0.30));
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function buildAtmosphere() {
  try { buildPostProcess(); } catch (e0) {
    ppEnabled = false; ppFailed = true; ppMat = null; ppRT = null; ppScene = null; ppQuad = null;
  }
  try { buildReflection(); } catch (e) {
    reflEnabled = false; reflFailed = true; reflMat = null; reflOverlay = null; reflRT = null;
  }
  try { buildParticles(); } catch (e2) {
    ambientPts = null; ambientMat = null; splashPts = null; splashMat = null;
  }
  try { buildVolumetric(); } catch (e3) {
    volGroup = null; volShafts = []; lampCones = []; volEnabled = false;
  }
  atmosphereReady = true;
}

// ---------- Phase 4 — ⑪⑫ build the offscreen RT + fullscreen quad (boot only) ----------
function buildPostProcess() {
  const gl = renderer.getContext();
  let hasHalf = false, rendStr = '';
  try {
    hasHalf = !!(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    rendStr = String((dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
  } catch (e) { hasHalf = false; rendStr = ''; }
  ppHalfFloat = hasHalf;
  ppSoftwareGL = /swiftshader|llvmpipe|software|swangle/i.test(rendStr);
  ppSamples = ppSoftwareGL ? 0 : 4; // MSAA on real GPUs only — keeps the CPU renderer usable

  ppSizeVec = new THREE.Vector2();
  renderer.getDrawingBufferSize(ppSizeVec);
  let rw = Math.max(2, Math.round(ppSizeVec.x || 2));
  let rh = Math.max(2, Math.round(ppSizeVec.y || 2));
  const mx = Math.max(rw, rh);
  if (mx > POST_RT_MAX_DIM) { const s = POST_RT_MAX_DIM / mx; rw = Math.max(2, Math.round(rw * s)); rh = Math.max(2, Math.round(rh * s)); }
  ppRT = new THREE.WebGLRenderTarget(rw, rh, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat, type: ppHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthBuffer: true, stencilBuffer: false, generateMipmaps: false, samples: ppSamples
  });
  ppRT.texture.colorSpace = THREE.NoColorSpace; // raw linear scene radiance (tone mapping happens in POST_FS)
  ppRT.texture.wrapS = THREE.ClampToEdgeWrapping;
  ppRT.texture.wrapT = THREE.ClampToEdgeWrapping;
  ppRTW = rw; ppRTH = rh;

  ppMat = new THREE.ShaderMaterial({
    uniforms: {
      uScene: { value: ppRT.texture },
      uResolution: { value: new THREE.Vector2(rw, rh) },
      uCenter: { value: new THREE.Vector2(POST_CENTER_X, POST_CENTER_Y) },
      uBlurStrength: { value: POST_BLUR_BASE_LO },
      uBoost: { value: 0 },
      uSafeRadius: { value: POST_SAFE_RADIUS },
      uSafeSoft: { value: POST_SAFE_SOFT },
      uExposure: { value: 1.0 },
      uContrast: { value: 1.05 },
      uSaturation: { value: 1.0 },
      uShadowTint: { value: new THREE.Vector3(1, 1, 1) },
      uHighlightTint: { value: new THREE.Vector3(1, 1, 1) },
      uTintStrength: { value: 0 },
      uVignette: { value: 0.18 },
      uRimColor: { value: new THREE.Vector3(1, 1, 1) },
      uTime: { value: 0 }
    },
    vertexShader: POST_VS,
    fragmentShader: POST_FS,
    depthTest: false, depthWrite: false,
    transparent: false, blending: THREE.NoBlending, fog: false, toneMapped: false
  });
  ppScene = new THREE.Scene();
  ppCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  ppQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ppMat);
  ppQuad.frustumCulled = false;
  ppScene.add(ppQuad);
  ppEnabled = true;
  ppFailed = false;
  ppRenderedCount = 0;
  ppLastError = '';
  applyPostEnv(currentEnv || 'day');
}

// resize-safe RT update (called from resizeIfNeeded when stage size or dpr changes)
function resizePostRT() {
  if (!ppRT || ppFailed || !ppEnabled) return;
  try {
    if (!ppSizeVec) ppSizeVec = new THREE.Vector2();
    renderer.getDrawingBufferSize(ppSizeVec);
    let rw = Math.max(2, Math.round(ppSizeVec.x || 0));
    let rh = Math.max(2, Math.round(ppSizeVec.y || 0));
    const mx = Math.max(rw, rh);
    if (mx > POST_RT_MAX_DIM) { const s = POST_RT_MAX_DIM / mx; rw = Math.max(2, Math.round(rw * s)); rh = Math.max(2, Math.round(rh * s)); }
    if (rw === ppRTW && rh === ppRTH) return;
    ppRT.setSize(rw, rh);
    ppRTW = rw; ppRTH = rh;
    if (ppMat) ppMat.uniforms.uResolution.value.set(rw, rh);
  } catch (e) {
    ppFailed = true; ppEnabled = false; ppMat = null; ppRT = null;
    ppLastError = String((e && e.message) || e);
  }
}

// ⑫ env-specific grade uniforms (exposure × env exposure, S-curve, saturation, split-tone tint, vignette)
function applyPostEnv(env) {
  if (!ppMat) return;
  const e = ENV_CFG[env] ? env : 'day';
  const g = POST_GRADE_CFG[e] || POST_GRADE_CFG.day;
  const cfg = ENV_CFG[e];
  const u = ppMat.uniforms;
  u.uExposure.value = cfg.exposure * g.exposureMul;
  u.uContrast.value = g.contrast;
  u.uSaturation.value = g.saturation;
  u.uShadowTint.value.set(g.shadowTint[0], g.shadowTint[1], g.shadowTint[2]);
  u.uHighlightTint.value.set(g.highlightTint[0], g.highlightTint[1], g.highlightTint[2]);
  u.uTintStrength.value = g.tintStrength;
  u.uVignette.value = g.vignette;
  u.uRimColor.value.set(g.rimColor[0], g.rimColor[1], g.rimColor[2]);
  ppGradeEnv = e;
}

// ⑪ per-frame blur strength from the real game speed · boostTimer · turbo · runnerVy (jump)
function updatePost(t, nowMs) {
  if (!ppMat) return;
  let dt = (nowMs - ppLastNow) * 0.001;
  ppLastNow = nowMs;
  if (!(dt > 0)) dt = 0.016;
  if (dt > 0.05) dt = 0.05;

  let sp = 0;
  try { sp = (typeof getCurrentSpeed === 'function') ? getCurrentSpeed() : 0; } catch (e) { sp = 0; }
  if (!(sp > 0)) sp = POST_SPEED_MIN;
  ppSpeed = sp;
  const speedNorm = clamp01((sp - POST_SPEED_MIN) / (POST_SPEED_MAX - POST_SPEED_MIN));

  // boost target: ⚡ boostTimer (1.0) · turbo mode (0.45) · optional external hook (setBoostBlur)
  let boostTarget = 0;
  if (typeof boostTimer === 'number' && boostTimer > 0) boostTarget = 1;
  else if (GameState.turboActive) boostTarget = 0.45;
  const ext = clamp01(ppExternalBoost);
  if (ext > boostTarget) boostTarget = ext;
  ppBoost += (boostTarget - ppBoost) * (1 - Math.exp(-dt * 9));
  if (ppBoost < 0.0005 && boostTarget === 0) ppBoost = 0;

  const vy = (typeof runnerVy === 'number') ? Math.abs(runnerVy) : 0;
  const jumpF = clamp01(vy / 950);
  const baseBlur = mix(POST_BLUR_BASE_LO, POST_BLUR_BASE_HI, speedNorm);
  const blur = clamp(baseBlur + ppBoost * POST_BLUR_BOOST + jumpF * 0.0025, POST_BLUR_BASE_LO, POST_BLUR_MAX);
  ppBlur = blur;

  const u = ppMat.uniforms;
  u.uBlurStrength.value = blur;
  u.uBoost.value = ppBoost;
  u.uTime.value = t;
}

// minimal helper hook — external boost amount 0..1 (null/undefined clears it)
function setBoostBlur(amount) {
  if (amount === null || amount === undefined) {
    ppExternalBoost = 0;
  } else {
    const v = Number(amount);
    ppExternalBoost = isFinite(v) ? clamp(v, 0, 1) : 0;
  }
  return ppBlur;
}

// main pass: scene → ppRT → fullscreen quad (any failure falls straight back to a direct render)
function renderMainPass() {
  if (ppEnabled && !ppFailed && ppRT && ppMat && ppScene && ppCam) {
    try {
      renderer.setRenderTarget(ppRT);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(ppScene, ppCam);
      ppRenderedCount++;
      return;
    } catch (e) {
      ppFailed = true;
      ppEnabled = false;
      ppLastError = String((e && e.message) || e);
      try { renderer.setRenderTarget(null); } catch (e2) { /* ignore */ }
    }
  }
  renderer.render(scene, camera);
}

function buildReflection() {
  reflRT = new THREE.WebGLRenderTarget(REFL_SIZE, REFL_SIZE, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat, type: THREE.UnsignedByteType,
    depthBuffer: true, stencilBuffer: false, generateMipmaps: false
  });
  reflRT.texture.colorSpace = THREE.NoColorSpace;
  reflRT.texture.wrapS = THREE.ClampToEdgeWrapping;
  reflRT.texture.wrapT = THREE.ClampToEdgeWrapping;
  mirrorCam = new THREE.PerspectiveCamera(62, 0.462, 0.1, 600);
  reflBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  reflTexMat = new THREE.Matrix4();
  reflProjView = new THREE.Matrix4();
  reflMat = new THREE.ShaderMaterial({
    uniforms: {
      uReflTex: { value: reflRT.texture },
      uRoughMap: { value: envAssets.day.roadTex[2] },
      uReflMatrix: { value: new THREE.Matrix4() },
      uStrength: { value: REFLECT_CFG.day.strength },
      uGain: { value: REFLECT_CFG.day.gain },
      uWetFloor: { value: REFLECT_CFG.day.wetFloor },
      uTint: { value: new THREE.Color(REFLECT_CFG.day.tint) },
      uFresPow: { value: REFLECT_CFG.day.fresPow },
      uEdge: { value: REFLECT_CFG.day.edge },
      uMaskRepeatY: { value: GL_ROAD_LEN / GL_ROAD_TILE },
      uMaskOffsetY: { value: 0 },
      uMirage: { value: 0 }
    },
    vertexShader: REFL_VS,
    fragmentShader: REFL_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.FrontSide,
    fog: false,
    toneMapped: false
  });
  const oGeo = new THREE.PlaneGeometry(GL_ROAD_W, GL_ROAD_LEN);
  oGeo.rotateX(-Math.PI / 2);
  reflOverlay = new THREE.Mesh(oGeo, reflMat);
  reflOverlay.position.set(0, 0.022, GL_ROAD_Z_CENTER);
  reflOverlay.renderOrder = 1;
  reflOverlay.frustumCulled = false;
  scene.add(reflOverlay);
  reflEnabled = true;
  reflFailed = false;
}

function buildParticleSprite() {
  const N = 64;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0.00, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  g.addColorStop(0.82, 'rgba(255,255,255,0.08)');
  g.addColorStop(1.00, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

function buildParticles() {
  particleSpriteTex = buildParticleSprite();

  // --- ambient 3D particle pool (THREE.Points, per-env count 220–300 of 320 capacity) ---
  ambientGeo = new THREE.BufferGeometry();
  ambientPos = new Float32Array(AMBIENT_MAX * 3);
  ambientSize = new Float32Array(AMBIENT_MAX);
  ambientAlpha = new Float32Array(AMBIENT_MAX);
  ambientPhase = new Float32Array(AMBIENT_MAX);
  ambientVel = new Float32Array(AMBIENT_MAX * 3);
  ambientSway = new Float32Array(AMBIENT_MAX);
  ambientGeo.setAttribute('position', new THREE.BufferAttribute(ambientPos, 3));
  ambientGeo.setAttribute('aSize', new THREE.BufferAttribute(ambientSize, 1));
  ambientGeo.setAttribute('aAlpha', new THREE.BufferAttribute(ambientAlpha, 1));
  ambientGeo.setAttribute('aPhase', new THREE.BufferAttribute(ambientPhase, 1));
  ambientGeo.setDrawRange(0, 0);
  ambientMat = new THREE.ShaderMaterial({
    uniforms: {
      uSprite: { value: particleSpriteTex },
      uColor: { value: new THREE.Color('#ffffff') },
      uOpacity: { value: 0.85 },
      uTime: { value: 0 },
      uTwinkle: { value: 0.3 },
      uPxPerUnit: { value: particlePxPerUnit }
    },
    vertexShader: PARTICLE_VS,
    fragmentShader: PARTICLE_FS,
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.NormalBlending, fog: false, toneMapped: false
  });
  ambientPts = new THREE.Points(ambientGeo, ambientMat);
  ambientPts.frustumCulled = false;
  ambientPts.renderOrder = 5;
  ambientPts.visible = false;
  scene.add(ambientPts);
  ambient = { count: 0, env: '', swayFreq: 1.0 };

  // --- footstep / landing splash pool (48 reused particles) ---
  splashGeo = new THREE.BufferGeometry();
  splashPos = new Float32Array(SPLASH_MAX * 3);
  splashSizeArr = new Float32Array(SPLASH_MAX);
  splashAlphaArr = new Float32Array(SPLASH_MAX);
  splashPhase = new Float32Array(SPLASH_MAX);
  for (let i = 0; i < SPLASH_MAX; i++) splashPos[i * 3 + 1] = -60;
  splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
  splashGeo.setAttribute('aSize', new THREE.BufferAttribute(splashSizeArr, 1));
  splashGeo.setAttribute('aAlpha', new THREE.BufferAttribute(splashAlphaArr, 1));
  splashGeo.setAttribute('aPhase', new THREE.BufferAttribute(splashPhase, 1));
  splashGeo.setDrawRange(0, SPLASH_MAX);
  splashMat = new THREE.ShaderMaterial({
    uniforms: {
      uSprite: { value: particleSpriteTex },
      uColor: { value: new THREE.Color('#ffffff') },
      uOpacity: { value: 0.9 },
      uTime: { value: 0 },
      uTwinkle: { value: 0 },
      uPxPerUnit: { value: particlePxPerUnit }
    },
    vertexShader: PARTICLE_VS,
    fragmentShader: PARTICLE_FS,
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.NormalBlending, fog: false, toneMapped: false
  });
  splashPts = new THREE.Points(splashGeo, splashMat);
  splashPts.frustumCulled = false;
  splashPts.renderOrder = 6;
  splashPts.visible = true;
  scene.add(splashPts);
  splashLife = new Float32Array(SPLASH_MAX);
  splashMaxLife = new Float32Array(SPLASH_MAX);
  splashVel = new Float32Array(SPLASH_MAX * 3);
  splashSize0 = new Float32Array(SPLASH_MAX);
  splash = { cursor: 0, prevAir: false, strideIdx: 0, activeCount: 0, env: 'day', cfg: SPLASH_CFG.day };
}

function buildVolumetric() {
  volGroup = new THREE.Group();
  volGroup.visible = false;
  scene.add(volGroup);
  volShared = {
    uColor: { value: new THREE.Color('#ffffff') },
    uIntensity: { value: 0.4 },
    uTime: { value: 0 }
  };
  const shaftGeo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < VOL_SHAFT_COUNT; i++) {
    const d = SHAFT_DEFS[i % SHAFT_DEFS.length];
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: volShared.uColor, uIntensity: volShared.uIntensity, uTime: volShared.uTime,
        uSeed: { value: d.seed }
      },
      vertexShader: VOL_VS, fragmentShader: VOL_FS,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false, toneMapped: false
    });
    const m = new THREE.Mesh(shaftGeo, mat);
    m.frustumCulled = false;
    m.renderOrder = 3;
    m.visible = false;
    volGroup.add(m);
    volShafts.push(m);
  }
  lampConeShared = {
    uColor: { value: new THREE.Color('#53f9e6') },
    uIntensity: { value: 0.3 },
    uTime: volShared.uTime
  };
  const coneGeo = new THREE.ConeGeometry(1, 1, 16, 1, true);
  for (let i = 0; i < LAMP_CONE_COUNT; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: lampConeShared.uColor, uIntensity: lampConeShared.uIntensity, uTime: lampConeShared.uTime,
        uSeed: { value: LAMP_CONE_DEFS[i % LAMP_CONE_DEFS.length].seed }
      },
      vertexShader: VOL_VS, fragmentShader: LAMP_CONE_FS,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false, toneMapped: false
    });
    const m = new THREE.Mesh(coneGeo, mat);
    m.frustumCulled = false;
    m.renderOrder = 3;
    m.scale.set(1.25, 3.2, 1.25); // tip at +1.6 → lamp head y 3.22 when position.y = 1.62
    m.visible = false;
    volGroup.add(m);
    lampCones.push(m);
  }
  shaftDir = new THREE.Vector3();
  shaftCam = new THREE.Vector3();
  shaftBottom = new THREE.Vector3();
  shaftTop = new THREE.Vector3();
  shaftMid = new THREE.Vector3();
  shaftX = new THREE.Vector3();
  shaftZ = new THREE.Vector3();
  shaftMat4 = new THREE.Matrix4();
  volEnabled = true;
}

function orientShafts(env) {
  if (!volShafts.length) return;
  const cfg = ENV_CFG[env] || ENV_CFG.day;
  const sp = cfg.sunPos;
  // beams point from road toward the env sun/moon (sunPos far behind the horizon)
  shaftDir.set(sp[0], sp[1] - 2.0, sp[2] + 25).normalize();
  shaftCam.set(0, 0.28, 1).normalize();
  for (let i = 0; i < volShafts.length; i++) {
    const d = SHAFT_DEFS[i % SHAFT_DEFS.length];
    const m = volShafts[i];
    shaftBottom.set(d.bx, 0.05, d.bz);
    shaftTop.copy(shaftBottom).addScaledVector(shaftDir, d.len);
    shaftMid.addVectors(shaftBottom, shaftTop).multiplyScalar(0.5);
    shaftX.crossVectors(shaftDir, shaftCam).normalize();
    shaftZ.crossVectors(shaftX, shaftDir).normalize();
    shaftMat4.makeBasis(shaftX, shaftDir, shaftZ);
    m.quaternion.setFromRotationMatrix(shaftMat4);
    m.position.copy(shaftMid);
    m.scale.set(d.w, d.len, 1);
  }
}

function applyAtmosphereEnv(env) {
  if (!atmosphereReady) return;
  const e = ENV_CFG[env] ? env : 'day';
  // ⑦ reflection uniforms + roughness mask texture (the env's road roughness map)
  if (reflMat) {
    const rc = REFLECT_CFG[e];
    reflMat.uniforms.uRoughMap.value = envAssets[e].roadTex[2];
    reflMat.uniforms.uStrength.value = rc.strength;
    reflMat.uniforms.uGain.value = rc.gain;
    reflMat.uniforms.uWetFloor.value = rc.wetFloor;
    reflMat.uniforms.uTint.value.set(rc.tint);
    reflMat.uniforms.uFresPow.value = rc.fresPow;
    reflMat.uniforms.uEdge.value = rc.edge;
    reflMat.uniforms.uMirage.value = rc.mirage;
  }
  // ⑨ particles
  seedAmbient(e);
  seedSplashCfg(e);
  // ⑩ volumetric
  if (volShafts.length && volShared) {
    const vc = VOL_CFG[e];
    volShared.uColor.value.set(vc.color);
    volShared.uIntensity.value = vc.intensity;
    orientShafts(e);
    for (let i = 0; i < volShafts.length; i++) volShafts[i].visible = i < vc.shafts;
    lampConeShared.uColor.value.set(ENV_CFG[e].lamp);
    lampConeShared.uIntensity.value = vc.lampConeIntensity;
    if (volGroup) volGroup.visible = vc.shafts > 0 || vc.lampCones;
  }
  updateLampCones();
}

function seedAmbient(env) {
  if (!ambientGeo || !ambientMat || !ambient) return;
  const c = AMBIENT_CFG[env] || AMBIENT_CFG.day;
  ambient.count = c.count;
  ambient.env = env;
  ambient.swayFreq = c.swayFreq;
  for (let i = 0; i < c.count; i++) {
    const r1 = hash2(i, 11, 71), r2 = hash2(i, 23, 131), r3 = hash2(i, 37, 211);
    const r4 = hash2(i, 53, 307), r5 = hash2(i, 71, 401), r6 = hash2(i, 89, 509);
    const r7 = hash2(i, 97, 601), r8 = hash2(i, 103, 701), r9 = hash2(i, 109, 809);
    const i3 = i * 3;
    ambientPos[i3] = (r1 * 2 - 1) * 13.5;
    ambientPos[i3 + 1] = 0.25 + r2 * 11.5;
    ambientPos[i3 + 2] = -72 + r3 * 82; // -72 .. +10 (around the camera at z ≈ 10.5)
    ambientVel[i3] = mix(c.vxLo, c.vxHi, r4);
    ambientVel[i3 + 1] = mix(c.vyLo, c.vyHi, r5);
    ambientVel[i3 + 2] = mix(c.vzLo, c.vzHi, r6);
    ambientSway[i] = c.swayAmp * (0.5 + r7 * 0.8);
    ambientSize[i] = mix(c.sizeLo, c.sizeHi, r8);
    ambientAlpha[i] = 0.55 + r9 * 0.45;
    ambientPhase[i] = hash2(i, 113, 907);
  }
  ambientGeo.setDrawRange(0, c.count);
  ambientGeo.attributes.position.needsUpdate = true;
  ambientGeo.attributes.aSize.needsUpdate = true;
  ambientGeo.attributes.aAlpha.needsUpdate = true;
  ambientGeo.attributes.aPhase.needsUpdate = true;
  ambientMat.uniforms.uColor.value.set(c.color);
  ambientMat.uniforms.uOpacity.value = c.opacity;
  ambientMat.uniforms.uTwinkle.value = c.twinkle;
  ambientMat.blending = c.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
  ambientPts.visible = c.count > 0;
}

function seedSplashCfg(env) {
  if (!splashMat || !splash) return;
  const c = SPLASH_CFG[env] || SPLASH_CFG.day;
  splash.env = env;
  splash.cfg = c;
  splashMat.uniforms.uColor.value.set(c.color);
  splashMat.uniforms.uOpacity.value = c.opacity;
}

function updateAmbient(t, dt) {
  if (!ambientPts || !ambientPts.visible) return;
  const n = ambient.count;
  const f = ambient.swayFreq;
  for (let i = 0; i < n; i++) {
    const i3 = i * 3;
    const sway = Math.sin(t * f + ambientPhase[i] * 6.2831) * ambientSway[i];
    let x = ambientPos[i3] + (ambientVel[i3] + sway) * dt;
    let y = ambientPos[i3 + 1] + ambientVel[i3 + 1] * dt;
    let z = ambientPos[i3 + 2] + ambientVel[i3 + 2] * dt;
    if (x > 14) x -= 28; else if (x < -14) x += 28;
    if (y > 12.5) y -= 12.25; else if (y < 0.15) y += 12.25;
    if (z > 10) z -= 84; else if (z < -74) z += 84;
    ambientPos[i3] = x; ambientPos[i3 + 1] = y; ambientPos[i3 + 2] = z;
  }
  ambientGeo.attributes.position.needsUpdate = true;
}

function emitSplashAt(x, y, z, n, power, dirX) {
  if (!splash) return;
  const c = splash.cfg;
  for (let k = 0; k < n; k++) {
    const i = splash.cursor;
    splash.cursor = (splash.cursor + 1) % SPLASH_MAX;
    const i3 = i * 3;
    splashPos[i3] = x + (Math.random() - 0.5) * 0.42;
    splashPos[i3 + 1] = y + 0.02 + Math.random() * 0.05;
    splashPos[i3 + 2] = z + (Math.random() - 0.5) * 0.28;
    splashVel[i3] = (Math.random() - 0.5) * 1.5 * power + (dirX || 0);
    splashVel[i3 + 1] = (0.9 + Math.random() * 1.4) * power;
    splashVel[i3 + 2] = (0.45 + Math.random() * 1.25) * power;
    const ml = 0.30 + Math.random() * 0.34;
    splashLife[i] = ml;
    splashMaxLife[i] = ml;
    splashSize0[i] = mix(c.sizeLo, c.sizeHi, Math.random());
  }
}

function updateSplash(dt, t) {
  if (!splashPts || !splash) return;
  const scr = (typeof GameState !== 'undefined') ? GameState.screen : '';
  const playing = scr === 'playing';
  const rY = (typeof runnerY === 'number') ? runnerY : 0;
  const air = rY > 1.5;
  const lanePos = (typeof laneX === 'number') ? laneX : 1;
  const fx = (lanePos - 1) * GL_LANE_W;
  const strideMark = (typeof bobPhase === 'number') ? Math.floor(bobPhase / Math.PI) : 0;
  // footstep cadence — one small puff per stride half-cycle while running on the ground
  if (playing && !air && strideMark !== splash.strideIdx) {
    splash.strideIdx = strideMark;
    emitSplashAt(fx, 0.03, 0.18, 3, 0.62 * splash.cfg.power, 0);
  } else if (playing && air) {
    splash.strideIdx = strideMark;
  }
  // landing burst — touch down after a jump
  if (playing && splash.prevAir && !air) {
    emitSplashAt(fx, 0.03, 0.10, 12, 1.2 * splash.cfg.power, 0);
  }
  splash.prevAir = playing ? air : false;

  let active = 0;
  const g = splash.cfg.gravity;
  for (let i = 0; i < SPLASH_MAX; i++) {
    if (splashLife[i] <= 0) continue;
    splashLife[i] -= dt;
    const i3 = i * 3;
    if (splashLife[i] <= 0) {
      splashAlphaArr[i] = 0;
      splashSizeArr[i] = 0;
      splashPos[i3 + 1] = -60;
      continue;
    }
    active++;
    splashVel[i3 + 1] -= g * dt;
    splashPos[i3] += splashVel[i3] * dt;
    splashPos[i3 + 1] += splashVel[i3 + 1] * dt;
    splashPos[i3 + 2] += splashVel[i3 + 2] * dt;
    if (splashPos[i3 + 1] < 0.03) {
      splashPos[i3 + 1] = 0.03;
      splashVel[i3 + 1] *= -0.32;
      splashVel[i3] *= 0.6;
      splashVel[i3 + 2] *= 0.6;
    }
    const lf = splashLife[i] / splashMaxLife[i];
    splashAlphaArr[i] = Math.min(1, lf * 1.7) * (0.55 + 0.45 * lf);
    splashSizeArr[i] = splashSize0[i] * (0.55 + 0.55 * lf);
  }
  splash.activeCount = active;
  splashGeo.attributes.position.needsUpdate = true;
  splashGeo.attributes.aSize.needsUpdate = true;
  splashGeo.attributes.aAlpha.needsUpdate = true;
}

function updateLampCones() {
  if (!lampCones.length) return;
  const show = !!(VOL_CFG[currentEnv] && VOL_CFG[currentEnv].lampCones);
  let n = 0;
  if (show && propSlots && ENV_CFG[currentEnv]) {
    const pr = ENV_CFG[currentEnv].props;
    const scroll = roadScroll;
    for (let i = 0; i < pr.lamps && n < lampCones.length; i++) {
      const s = propSlots.lamps[i];
      const z = wrapPropZ(s.z0, scroll);
      if (z < -48 || z > 2.5) continue;
      const cone = lampCones[n++];
      cone.position.set(s.x - s.side * 0.32, 1.62, z);
      cone.visible = true;
    }
  }
  for (let i = n; i < lampCones.length; i++) lampCones[i].visible = false;
}

function updateAtmosphere(t, nowMs) {
  if (!atmosphereReady) return;
  let dt = (nowMs - atmLastNow) * 0.001;
  atmLastNow = nowMs;
  if (!(dt > 0)) dt = 0.016;
  if (dt > 0.05) dt = 0.05;
  if (volShared) volShared.uTime.value = t;
  if (ambientMat) {
    ambientMat.uniforms.uTime.value = t;
    ambientMat.uniforms.uPxPerUnit.value = particlePxPerUnit;
  }
  if (splashMat) splashMat.uniforms.uPxPerUnit.value = particlePxPerUnit;
  updateAmbient(t, dt);
  updateSplash(dt, t);
  updateLampCones();
}

// ⑦ mirrored camera render into the 256² target — hides the road/overlay/atmosphere to avoid self-reflection
function renderReflection() {
  if (!reflEnabled || reflFailed || !reflRT || !reflOverlay || !reflMat || !roadMesh) return;
  if ((reflFrame++ & 1) !== 0) return; // half-rate: 30Hz on 60fps devices, keeps SwiftShader usable
  try {
    // mirror camera: reflect position / look target / up vector across the road plane y = 0
    mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    camera.getWorldDirection(tmpVecA);
    const tx = camera.position.x + tmpVecA.x * 8;
    const ty = camera.position.y + tmpVecA.y * 8;
    const tz = camera.position.z + tmpVecA.z * 8;
    mirrorCam.up.set(0, -1, 0);
    mirrorCam.lookAt(tx, -ty, tz);
    mirrorCam.fov = camera.fov;
    mirrorCam.aspect = camera.aspect;
    mirrorCam.near = camera.near;
    mirrorCam.far = camera.far;
    mirrorCam.updateProjectionMatrix();
    mirrorCam.updateMatrixWorld(true);

    // projective texture matrix = bias * projection * viewInverse(mirror)
    reflProjView.multiplyMatrices(mirrorCam.projectionMatrix, mirrorCam.matrixWorldInverse);
    reflTexMat.multiplyMatrices(reflBias, reflProjView);
    reflMat.uniforms.uReflMatrix.value.copy(reflTexMat);
    const ras = envAssets[currentEnv] ? envAssets[currentEnv].roadTex[2] : null;
    reflMat.uniforms.uMaskOffsetY.value = ras ? ras.offset.y : 0;

    // hide the mirror plane itself + translucent atmosphere to prevent feedback
    roadMesh.visible = false;
    reflOverlay.visible = false;
    const volWas = volGroup ? volGroup.visible : false;
    if (volGroup) volGroup.visible = false;
    const ambWas = ambientPts ? ambientPts.visible : false;
    if (ambientPts) ambientPts.visible = false;
    const splWas = splashPts ? splashPts.visible : false;
    if (splashPts) splashPts.visible = false;
    const shadowAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;

    renderer.setRenderTarget(reflRT);
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);

    renderer.shadowMap.autoUpdate = shadowAuto;
    roadMesh.visible = true;
    reflOverlay.visible = true;
    if (volGroup) volGroup.visible = volWas;
    if (ambientPts) ambientPts.visible = ambWas;
    if (splashPts) splashPts.visible = splWas;
    reflRenderedCount++;
  } catch (e) {
    // safe disable: the main WebGL render (and 2D fallback) keep working
    reflEnabled = false;
    reflFailed = true;
    try { renderer.setRenderTarget(null); } catch (err) { /* ignore */ }
    try { renderer.shadowMap.autoUpdate = true; } catch (err) { /* ignore */ }
    try {
      if (roadMesh) roadMesh.visible = true;
      if (reflOverlay) reflOverlay.visible = false;
      if (volGroup) volGroup.visible = true;
      if (ambientPts) ambientPts.visible = true;
      if (splashPts) splashPts.visible = true;
    } catch (err2) { /* ignore */ }
  }
}

// ---------- apply env (no object creation; swap material refs + light/fog/sky/hdri/visibilities) ----------
function applyEnv(env) {
  const asset = envAssets[env] || envAssets.day;
  const cfg = asset.cfg;
  currentEnv = envAssets[env] ? env : 'day';

  roadMesh.material = asset.roadMat;
  terrainMesh.material = asset.terrainMat;
  scene.fog = asset.fog;
  // ⑤ HDRI PMREM sky on scene.environment → true sky reflections on coins / glass / ice patches
  scene.environment = asset.hdri;
  if (typeof scene.environmentIntensity === 'number') scene.environmentIntensity = cfg.envIntensity;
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

  // lights + soft shadow direction
  lights.hemi.color.set(cfg.hemiSky);
  lights.hemi.groundColor.set(cfg.hemiGround);
  lights.hemi.intensity = cfg.hemiInt;
  lights.dir.color.set(cfg.dirColor);
  lights.dir.intensity = cfg.dirInt;
  lights.dir.position.set(cfg.dirPos[0], cfg.dirPos[1], cfg.dirPos[2]);
  lights.ambient.color.set(cfg.ambient);
  lights.ambient.intensity = cfg.ambientInt;

  // ⑧ subsurface light direction (world → view updated per frame) + runner rim tint
  sssLightDirWorld.set(cfg.dirPos[0], cfg.dirPos[1], cfg.dirPos[2] + 6).normalize();
  if (player && player.sssUniforms) {
    for (let i = 0; i < player.sssUniforms.length; i++) player.sssUniforms[i].uSssColor.value.set(cfg.sss.color);
  }

  curbMat.color.set(cfg.curb);
  railMat.color.set(cfg.rail);
  postMat.color.set(cfg.rail);
  dashMat.color.set(cfg.dash);
  lampHeadMat.color.set(cfg.lamp);
  lampGlowMat.color.set(cfg.lamp);

  // env normal-scale tuning for shared detail-normal materials
  const ds = cfg.detailScale * 1.35;
  for (let i = 0; i < detailMats.length; i++) {
    const dm = detailMats[i];
    const ns = Math.max(0.1, ds * dm.factor);
    dm.mat.normalScale.set(ns, ns);
  }

  // prop counts per env (rounded snow-dome pine layers / smooth rocks / round lamps / capsule cacti)
  const pr = cfg.props;
  propInst.treeTrunk.count = pr.trees;
  propInst.treeLower.count = pr.trees; propInst.treeMid.count = pr.trees; propInst.treeTop.count = pr.trees;
  propInst.snowLower.count = pr.snow ? pr.trees : 0;
  propInst.snowMid.count = pr.snow ? pr.trees : 0;
  propInst.snowTop.count = pr.snow ? pr.trees : 0;
  propInst.rock.count = pr.rocks;
  propInst.lampPole.count = pr.lamps; propInst.lampHead.count = pr.lamps; propInst.lampGlow.count = pr.lamps;
  propInst.cactusBody.count = pr.cacti; propInst.cactusArm.count = pr.cacti; propInst.cactusArmH.count = pr.cacti; propInst.cactusFlower.count = pr.cacti;
  postInst.count = pr.posts;
  propInst.treeTrunk.visible = pr.trees > 0; propInst.treeLower.visible = pr.trees > 0; propInst.treeMid.visible = pr.trees > 0; propInst.treeTop.visible = pr.trees > 0;
  propInst.snowLower.visible = pr.snow; propInst.snowMid.visible = pr.snow; propInst.snowTop.visible = pr.snow;
  propInst.rock.visible = pr.rocks > 0;
  propInst.lampPole.visible = pr.lamps > 0; propInst.lampHead.visible = pr.lamps > 0; propInst.lampGlow.visible = pr.lamps > 0;
  propInst.cactusBody.visible = pr.cacti > 0; propInst.cactusArm.visible = pr.cacti > 0; propInst.cactusArmH.visible = pr.cacti > 0; propInst.cactusFlower.visible = pr.cacti > 0;

  // reset texture scroll offsets for the newly active textures
  const oR = (roadScroll / GL_ROAD_TILE) % 1;
  const oT = (roadScroll / GL_TERRAIN_TILE) % 1;
  for (let i = 0; i < asset.roadTex.length; i++) asset.roadTex[i].offset.set(0, oR);
  for (let i = 0; i < asset.terrainTex.length; i++) asset.terrainTex[i].offset.set(0, oT);

  // ⑦⑨⑩ Phase 3 env switch (uniforms / particle seed / shaft orientation only — no allocation, no DOM)
  applyAtmosphereEnv(currentEnv);
  // ⑫ Phase 4 grade LUT tint per env (no allocation, no DOM)
  applyPostEnv(currentEnv);
}

// ============================================================================
// Per-frame scene update (read-only over globals; zero allocations / DOM work)
// ============================================================================
function wrapPropZ(z0, scroll) {
  let z = (z0 + scroll - GL_PROP_MIN_Z) % GL_PROP_SPAN;
  if (z < 0) z += GL_PROP_SPAN;
  return GL_PROP_MIN_Z + z;
}

function setInstance(mesh, idx, x, y, z, sx, sy, sz, ry, rz) {
  tmpDummy.position.set(x, y, z);
  tmpDummy.rotation.set(0, ry || 0, rz || 0);
  tmpDummy.scale.set(sx || 1, sy !== undefined ? sy : (sx || 1), sz !== undefined ? sz : (sx || 1));
  tmpDummy.updateMatrix();
  mesh.setMatrixAt(idx, tmpDummy.matrix);
}

function updateInstancedProps() {
  const pr = ENV_CFG[currentEnv].props;
  const scroll = roadScroll;
  let aoIdx = 0;
  // snow-dome pines (3 stacked flattened puffs + round trunk + snow domes)
  for (let i = 0; i < pr.trees; i++) {
    const s = propSlots.trees[i];
    const z = wrapPropZ(s.z0, scroll);
    const sc = s.scale;
    setInstance(propInst.treeTrunk, i, s.x, 0.65 * sc, z, sc, sc, sc, s.rot);
    setInstance(propInst.treeLower, i, s.x, 1.62 * sc, z, 1.24 * sc, 0.868 * sc, 1.24 * sc, s.rot);
    setInstance(propInst.treeMid, i, s.x, 2.36 * sc, z, 0.98 * sc, 0.706 * sc, 0.98 * sc, s.rot + 0.4);
    setInstance(propInst.treeTop, i, s.x, 2.98 * sc, z, 0.70 * sc, 0.56 * sc, 0.70 * sc, s.rot + 0.9);
    if (pr.snow) {
      setInstance(propInst.snowLower, i, s.x, 2.18 * sc, z, 0.98 * sc, 0.50 * sc, 0.98 * sc, s.rot);
      setInstance(propInst.snowMid, i, s.x, 2.82 * sc, z, 0.98 * sc, 0.50 * sc, 0.98 * sc, s.rot + 0.4);
      setInstance(propInst.snowTop, i, s.x, 3.36 * sc, z, 0.98 * sc, 0.52 * sc, 0.98 * sc, s.rot + 0.9);
    }
    setInstance(propAOInst, aoIdx++, s.x, -0.018, z, 1.85 * sc, 1, 1.85 * sc, 0);
  }
  // street lamps (rounded capsule pole + round glowing head + additive halo)
  for (let i = 0; i < pr.lamps; i++) {
    const s = propSlots.lamps[i];
    const z = wrapPropZ(s.z0, scroll);
    setInstance(propInst.lampPole, i, s.x, 1.58, z, 1, 1, 1, 0);
    setInstance(propInst.lampHead, i, s.x - s.side * 0.32, 3.22, z, 1, 1, 1, 0);
    setInstance(propInst.lampGlow, i, s.x - s.side * 0.32, 3.22, z, 1, 1, 1, 0);
    setInstance(propAOInst, aoIdx++, s.x, -0.018, z, 0.62, 1, 0.62, 0);
  }
  // smooth pebble rocks
  for (let i = 0; i < pr.rocks; i++) {
    const s = propSlots.rocks[i];
    const z = wrapPropZ(s.z0, scroll);
    const sc = s.scale;
    setInstance(propInst.rock, i, s.x, 0.52 * sc, z, sc * 1.12, sc * 0.82, sc, s.rot);
    setInstance(propAOInst, aoIdx++, s.x, -0.018, z, 1.5 * sc, 1, 1.35 * sc, 0);
  }
  // capsule cacti with rounded side arms + pink flower
  for (let i = 0; i < pr.cacti; i++) {
    const s = propSlots.cacti[i];
    const z = wrapPropZ(s.z0, scroll);
    const sc = s.scale;
    setInstance(propInst.cactusBody, i, s.x, 1.2 * sc, z, sc, sc, sc, s.rot);
    setInstance(propInst.cactusArm, i, s.x - s.side * 0.42 * sc, 1.55 * sc, z, sc, sc, sc, 0);
    setInstance(propInst.cactusArmH, i, s.x - s.side * 0.29 * sc, 1.36 * sc, z, sc, sc, sc, 0, Math.PI / 2);
    setInstance(propInst.cactusFlower, i, s.x, 2.52 * sc, z, sc, sc, sc, 0);
    setInstance(propAOInst, aoIdx++, s.x, -0.018, z, 0.95 * sc, 1, 0.95 * sc, 0);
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
  propAOInst.count = aoIdx;
  propAOInst.visible = aoIdx > 0;

  // flag instance matrix uploads
  const instList = [
    propInst.treeTrunk, propInst.treeLower, propInst.treeMid, propInst.treeTop,
    propInst.snowLower, propInst.snowMid, propInst.snowTop,
    propInst.rock, propInst.lampPole, propInst.lampHead, propInst.lampGlow,
    propInst.cactusBody, propInst.cactusArm, propInst.cactusArmH, propInst.cactusFlower,
    postInst, dashInst, propAOInst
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
  const runBob = (playing && !airborne) ? Math.abs(Math.sin(bob)) * 0.085 : 0;

  player.root.position.set(x, baseY + runBob, 0);
  const tilt = clamp(-((g.lane || 1) - lanePos) * 0.34, -0.34, 0.34);
  player.root.rotation.set(airborne ? clamp(rVy / 2600, -0.16, 0.12) : -0.04, 0, tilt);

  // squishy vinyl-toy squash & stretch (stretches on the way up, squashes on the way down)
  const sq = airborne ? (1 + clamp(rVy / 5600, -0.09, 0.09)) : (1 + Math.sin(bob * 2) * 0.028);
  const inv = 1 / Math.sqrt(sq);
  player.body.scale.set(inv, sq, inv);

  // limb swing (more bouncy & cute)
  const stride = airborne ? 0 : Math.sin(bob);
  if (airborne) {
    player.legs[0].rotation.x = -0.62;
    player.legs[1].rotation.x = 0.52;
    player.arms[0].rotation.x = -1.9;
    player.arms[1].rotation.x = -1.35;
    player.arms[0].rotation.z = 0.55;
    player.arms[1].rotation.z = -0.55;
  } else {
    const sway = stride * 0.92;
    player.legs[0].rotation.x = sway;
    player.legs[1].rotation.x = -sway;
    player.arms[0].rotation.x = -stride * 1.0;
    player.arms[1].rotation.x = stride * 1.0;
    player.arms[0].rotation.z = 0.25 + Math.abs(stride) * 0.14;
    player.arms[1].rotation.z = -(0.25 + Math.abs(stride) * 0.14);
  }
  // head bob + tilt, pom-pom jiggle
  player.head.rotation.z = tilt * 0.35 + Math.sin(bob) * 0.04;
  player.head.rotation.x = airborne ? 0.08 : Math.sin(bob * 2) * 0.035;
  player.head.position.y = 1.92 + (airborne ? 0 : Math.abs(Math.sin(bob * 2)) * 0.025);
  const pomSq = 1 + Math.sin(bob * 2 + 0.8) * 0.07;
  player.pom.scale.set(1 / Math.sqrt(pomSq), pomSq, 1 / Math.sqrt(pomSq));

  // flowing scarf tail wave (streams +Z toward camera, whips faster in the air / turbo)
  const boostOn = !!g.turboActive || ((typeof boostTimer === 'number') && boostTimer > 0);
  const waveSpeed = boostOn ? 13 : (airborne ? 9.5 : 7);
  const waveAmp = boostOn ? 0.32 : (airborne ? 0.28 : 0.20);
  player.scarfTail.rotation.x = -0.24 + Math.sin(t * waveSpeed * 0.5) * 0.10;
  player.scarfTail.rotation.y = 0.42 + Math.sin(t * 2.4) * 0.18;
  for (let i = 0; i < player.scarfSegs.length; i++) {
    const seg = player.scarfSegs[i];
    seg.rotation.x = 0.14 + Math.sin(t * waveSpeed - i * 0.9) * waveAmp;
    seg.rotation.y = -0.16 + Math.sin(t * waveSpeed * 0.7 - i * 1.1) * waveAmp * 0.8;
  }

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

  // ④ AO grounding disc (stays on the ground, shrinks & fades with jump height)
  const shScale = clamp(1 - rY / 520, 0.40, 1);
  player.shadow.position.set(x, 0.032, 0);
  player.shadow.scale.set(2.0 * shScale, 1, 2.0 * shScale);
  player.shadow.material.opacity = 0.55 * (0.35 + 0.65 * shScale);

  // shield / turbo flame
  player.shield.visible = !!g.shieldActive;
  if (player.shield.visible) {
    const ps = 1 + Math.sin(t * 6) * 0.03;
    player.shield.scale.set(ps, ps, ps);
  }
  player.flame.visible = boostOn;
  player.flameBlue.visible = boostOn;
  if (boostOn) {
    const fs = 0.9 + Math.sin(t * 26) * 0.16;
    player.flame.scale.set(1, fs, 1);
    player.flameBlue.scale.set(1, 0.85 + Math.sin(t * 31 + 1) * 0.14, 1);
  }
  // invulnerability blink (matches 2D alpha blink)
  const invT = (typeof invulnTimer === 'number') ? invulnTimer : 0;
  if (invT > 0 && !boostOn && playing) {
    player.body.visible = (Math.sin(t * 22) > -0.35);
  } else {
    player.body.visible = true;
  }
}

function updateEntities(t, now) {
  // hide previously visible pool meshes (+ their AO discs)
  for (let i = 0; i < lastVisiblePool.length; i++) {
    const o = lastVisiblePool[i];
    o.visible = false;
    const ao = o.userData.ao;
    if (ao) ao.visible = false;
  }
  lastVisiblePool.length = 0;
  if (typeof entities === 'undefined' || !entities) return;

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

    // ④ grounding AO disc (shrinks + fades when the entity is lifted off the ground)
    const ao = item.ao || obj.userData.ao;
    if (ao) {
      const hFade = clamp(1 - baseY / 2.6, 0.35, 1);
      const aoBase = (ent.type === 'obs') ? Math.max(item.designW, item.designH * 0.8) * 0.72 : item.designW * 0.58;
      const s = aoBase * hFade;
      ao.visible = true;
      ao.position.set(wx, 0.034, wz);
      ao.scale.set(s, 1, s);
      ao.material.opacity = (ent.type === 'obs' ? 0.46 : 0.42) * (0.35 + 0.65 * hFade);
    }

    if (ent.type === 'coin') {
      obj.position.set(wx, baseY + 0.55 + Math.sin(t * 4 + ent.z * 0.5) * 0.05, wz);
      obj.rotation.y = t * 5.2 + ent.z * 0.35;
      obj.rotation.z = Math.sin(t * 2.2 + ent.z) * 0.08;
    } else if (ent.type === 'star') {
      obj.position.set(wx, baseY + 0.62 + Math.sin(t * 4 + ent.z) * 0.08, wz);
      obj.rotation.y = t * 2.6 + ent.z * 0.2;
      obj.rotation.z = Math.sin(t * 3 + ent.z) * 0.16;
    } else if (ent.type === 'powerup') {
      obj.position.set(wx, baseY + 0.70 + Math.sin(t * 4 + ent.z) * 0.09, wz);
      obj.rotation.y = t * 1.6 + ent.z * 0.2;
      const ring = obj.userData.ring;
      if (ring) ring.rotation.z = t * 2.4;
      const icon = obj.userData.icon;
      if (icon) {
        icon.position.y = Math.sin(t * 3 + ent.z) * 0.04;
        icon.rotation.y = Math.sin(t * 1.7 + ent.z) * 0.5;
      }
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

  // ⑧ update view-space subsurface light direction for all SSS materials
  camera.updateMatrixWorld(true);
  tmpVecA.copy(sssLightDirWorld).transformDirection(camera.matrixWorldInverse);
  for (let i = 0; i < sssMats.length; i++) sssMats[i].u.uSssDirView.value.copy(tmpVecA);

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
  updateAtmosphere(t, now);
  updatePost(t, now);
}

// ============================================================================
// Phase 5 — side3d-1.0: 좌>>우 횡스크롤(2D) 모드를 투명 배경 풀 3D로 합성
//   · 같은 WebGLRenderer(alpha:true) · 두 번째 THREE.Scene(투명 clear, background null)
//   · 기존 풀(코인·별·파워업·장애물 9종)·러너 리그·좀비를 그대로 공유(전환 시 re-parent만)
//   · 카메라 밑면 z=0 평면이 게임 px와 정확히 1:1 (SIDE_PX=0.02 → 50px=1unit), 지면은 14° 내려다보기
//   · z3d 모드는 scene/applyEnv/후처리 100% 무변경 (전환 시 useSceneForZ3d()로 복귀)
// ============================================================================
const SIDE_PATH_CFG = {
  day:    { seed: 311, base: [208, 178, 124], var: 22, dark: [150, 116, 72], line: [255, 250, 235], ice: false, roughBase: [0.86, 0.96] },
  night:  { seed: 331, base: [40, 56, 104], var: 18, dark: [14, 22, 48], line: [83, 249, 230], ice: true, iceColor: [110, 180, 248], roughBase: [0.80, 0.95] },
  desert: { seed: 347, base: [226, 172, 102], var: 20, dark: [168, 112, 56], line: [255, 246, 205], ice: false, roughBase: [0.86, 0.96] },
  winter: { seed: 359, base: [226, 236, 250], var: 14, dark: [160, 190, 228], line: [127, 227, 255], ice: true, iceColor: [120, 190, 246], roughBase: [0.72, 0.92] }
};

// procedural running-path texture (albedo + Sobel normal + roughness): tileable along u (scroll axis), dashed edge lines
function generateSidePathTextures(env) {
  const cfg = SIDE_PATH_CFG[env] || SIDE_PATH_CFG.day;
  const N = 128;
  const albedo = new Uint8ClampedArray(N * N * 4);
  const roughOnly = new Uint8ClampedArray(N * N * 4);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N;
    for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / N;
      const i = y * N + x;
      const nBig = fbm(u, v, 4, 3, cfg.seed);
      const nMid = fbm(u, v, 12, 2, cfg.seed + 41);
      const nFine = fbm(u, v, 40, 2, cfg.seed + 97);
      const grain = (nFine - 0.5) * cfg.var + (nMid - 0.5) * cfg.var * 0.8;
      let col = [cfg.base[0] + grain, cfg.base[1] + grain, cfg.base[2] + grain];
      // worn darker edges near v=0 / v=1 (dirt border of the path)
      const edgeD = Math.min(v, 1 - v);
      const edge = 1 - smoothstep(0.03, 0.15, edgeD);
      col = mix3(col, cfg.dark, edge * 0.5);
      // two soft worn bands (foot bands)
      const band = Math.max(1 - smoothstep(0.02, 0.09, Math.abs(v - 0.36)), 1 - smoothstep(0.02, 0.09, Math.abs(v - 0.64)));
      col = mix3(col, cfg.dark, band * 0.20);
      // ice patches (night / winter)
      let ice = 0;
      if (cfg.ice) {
        ice = smoothstep(0.52, 0.68, fbm(u, v, 3, 2, cfg.seed + 211));
        ice = smoothstep(0.2, 0.8, ice);
        col = mix3(col, [cfg.iceColor[0], cfg.iceColor[1], cfg.iceColor[2]], ice * 0.85);
      }
      // dashed edge lines — 2 dashes per tile at v≈0.11~0.16 and v≈0.84~0.89
      const bandLine = (v > 0.105 && v < 0.155) || (v > 0.845 && v < 0.895);
      const dash = bandLine && ((u * 2) % 1) < 0.58;
      if (dash) col = mix3(col, cfg.line, 0.92);
      const o = i * 4;
      albedo[o] = col[0]; albedo[o + 1] = col[1]; albedo[o + 2] = col[2]; albedo[o + 3] = 255;
      // height
      let h = 0.35 + nMid * 0.3 + nFine * 0.25 + nBig * 0.1 - band * 0.06;
      if (dash) h += 0.05;
      if (cfg.ice) h = mix(h, 0.52 + (nFine - 0.5) * 0.06, ice);
      height[i] = clamp01(h);
      // roughness
      let ro = mix(cfg.roughBase[0], cfg.roughBase[1], clamp01(0.5 + (nMid - 0.5) * 0.9 + (nFine - 0.5) * 0.5));
      if (cfg.ice) ro = mix(ro, mix(0.10, 0.22, clamp01((nFine - 0.2) / 0.6)), ice);
      rough[i] = clamp(ro, 0.08, 0.96);
      const rv = Math.round(rough[i] * 255);
      roughOnly[o] = rv; roughOnly[o + 1] = rv; roughOnly[o + 2] = rv; roughOnly[o + 3] = 255;
    }
  }
  const normal = heightToNormal(height, N, cfg.ice ? 3.0 : 2.4);
  return {
    mapCanvas: makeCanvasPixels(albedo, N),
    normalCanvas: makeCanvasPixels(normal, N),
    roughCanvas: makeCanvasPixels(roughOnly, N)
  };
}

function buildSideParticles() {
  // side bokeh / dust drift (subtle over the wallpaper — lower opacity than the z3d ambient pool)
  sideAmbGeo = new THREE.BufferGeometry();
  sideAmbPos = new Float32Array(SIDE_AMB_MAX * 3);
  sideAmbSize = new Float32Array(SIDE_AMB_MAX);
  sideAmbAlpha = new Float32Array(SIDE_AMB_MAX);
  sideAmbPhase = new Float32Array(SIDE_AMB_MAX);
  sideAmbVel = new Float32Array(SIDE_AMB_MAX * 3);
  sideAmbSway = new Float32Array(SIDE_AMB_MAX);
  sideAmbGeo.setAttribute('position', new THREE.BufferAttribute(sideAmbPos, 3));
  sideAmbGeo.setAttribute('aSize', new THREE.BufferAttribute(sideAmbSize, 1));
  sideAmbGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sideAmbAlpha, 1));
  sideAmbGeo.setAttribute('aPhase', new THREE.BufferAttribute(sideAmbPhase, 1));
  sideAmbGeo.setDrawRange(0, 0);
  sideAmbMat = new THREE.ShaderMaterial({
    uniforms: {
      uSprite: { value: particleSpriteTex },
      uColor: { value: new THREE.Color('#ffffff') },
      uOpacity: { value: 0.5 },
      uTime: { value: 0 },
      uTwinkle: { value: 0.3 },
      uPxPerUnit: { value: sidePxPerUnit }
    },
    vertexShader: PARTICLE_VS,
    fragmentShader: PARTICLE_FS,
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.NormalBlending, fog: false, toneMapped: false
  });
  sideAmbPts = new THREE.Points(sideAmbGeo, sideAmbMat);
  sideAmbPts.frustumCulled = false;
  sideAmbPts.renderOrder = 5;
  sideAmbPts.visible = false;
  sideScene.add(sideAmbPts);
  sideAmb = { count: 0, env: '', swayFreq: 1 };

  // footstep & landing dust pool
  sideSplashGeo = new THREE.BufferGeometry();
  sideSplashPos = new Float32Array(SIDE_SPLASH_MAX * 3);
  sideSplashSize = new Float32Array(SIDE_SPLASH_MAX);
  sideSplashAlpha = new Float32Array(SIDE_SPLASH_MAX);
  sideSplashPhase = new Float32Array(SIDE_SPLASH_MAX);
  sideSplashVel = new Float32Array(SIDE_SPLASH_MAX * 3);
  sideSplashLife = new Float32Array(SIDE_SPLASH_MAX);
  sideSplashMaxLife = new Float32Array(SIDE_SPLASH_MAX);
  sideSplashSize0 = new Float32Array(SIDE_SPLASH_MAX);
  for (let i = 0; i < SIDE_SPLASH_MAX; i++) sideSplashPos[i * 3 + 1] = -60;
  sideSplashGeo.setAttribute('position', new THREE.BufferAttribute(sideSplashPos, 3));
  sideSplashGeo.setAttribute('aSize', new THREE.BufferAttribute(sideSplashSize, 1));
  sideSplashGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sideSplashAlpha, 1));
  sideSplashGeo.setAttribute('aPhase', new THREE.BufferAttribute(sideSplashPhase, 1));
  sideSplashGeo.setDrawRange(0, SIDE_SPLASH_MAX);
  sideSplashMat = new THREE.ShaderMaterial({
    uniforms: {
      uSprite: { value: particleSpriteTex },
      uColor: { value: new THREE.Color('#ffffff') },
      uOpacity: { value: 0.9 },
      uTime: { value: 0 },
      uTwinkle: { value: 0 },
      uPxPerUnit: { value: sidePxPerUnit }
    },
    vertexShader: PARTICLE_VS,
    fragmentShader: PARTICLE_FS,
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.NormalBlending, fog: false, toneMapped: false
  });
  sideSplashPts = new THREE.Points(sideSplashGeo, sideSplashMat);
  sideSplashPts.frustumCulled = false;
  sideSplashPts.renderOrder = 6;
  sideSplashPts.visible = true;
  sideScene.add(sideSplashPts);
  sideSplash = { cursor: 0, prevAir: false, strideIdx: 0, activeCount: 0, cfg: SPLASH_CFG.day };
}

function buildSideShafts() {
  sideVolShared = {
    uColor: { value: new THREE.Color('#ffffff') },
    uIntensity: { value: 0.12 },
    uTime: { value: 0 }
  };
  const geo = new THREE.PlaneGeometry(1, 1);
  // slanted beams over the wallpaper area (in front of the runner plane so they never hide the track/characters)
  const defs = [
    { bx: 3.6, by: 0.1, z: 4.0, w: 1.7, len: 9.6, tilt: 0.42, seed: 0.23 },
    { bx: 1.0, by: 0.1, z: 4.6, w: 1.3, len: 8.4, tilt: 0.34, seed: 0.47 },
    { bx: -2.2, by: 0.1, z: 4.3, w: 1.5, len: 8.8, tilt: 0.46, seed: 0.71 }
  ];
  for (let i = 0; i < SIDE_SHAFT_COUNT; i++) {
    const d = defs[i % defs.length];
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: sideVolShared.uColor, uIntensity: sideVolShared.uIntensity, uTime: sideVolShared.uTime,
        uSeed: { value: d.seed }
      },
      vertexShader: VOL_VS, fragmentShader: VOL_FS,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false, toneMapped: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = 3;
    const sinT = Math.sin(d.tilt), cosT = Math.cos(d.tilt);
    m.position.set(d.bx + sinT * d.len * 0.5, d.by + cosT * d.len * 0.5, d.z);
    m.rotation.z = -d.tilt;
    m.scale.set(d.w, d.len, 1);
    m.visible = true;
    sideScene.add(m);
    sideShafts.push(m);
  }
  sideShaftDir = new THREE.Vector3();
  sideShaftCam = new THREE.Vector3();
  sideShaftMat4 = new THREE.Matrix4();
  sideShaftX = new THREE.Vector3();
  sideShaftZ = new THREE.Vector3();
}

// boot-time side world: transparent scene, track slab + running path + bevels + lights (soft shadow) + particles + shafts
function buildSideWorld() {
  sideScene = new THREE.Scene();
  sideScene.background = null;
  sideScene.fog = null;
  sideCamera = new THREE.PerspectiveCamera(SIDE_FOV, 0.462, 1, 120);
  sideCamera.position.set(0, 10.85, 21.19);
  sideCamera.lookAt(0, 5.5, 0);

  sideLights = {
    hemi: new THREE.HemisphereLight(0xffffff, 0x888888, 1.4),
    dir: new THREE.DirectionalLight(0xffffff, 2.6),
    ambient: new THREE.AmbientLight(0xffffff, 0.3)
  };
  sideLights.dir.castShadow = true;
  sideLights.dir.shadow.mapSize.set(1024, 1024);
  sideLights.dir.shadow.radius = 4;
  sideLights.dir.shadow.bias = -0.0006;
  sideLights.dir.shadow.normalBias = 0.035;
  const sc = sideLights.dir.shadow.camera;
  sc.left = -12; sc.right = 12; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 60;
  sc.updateProjectionMatrix();
  sideLights.dir.target.position.set(1.6, 0, 1.0);
  sideLights.dir.position.set(-4.0, 13.0, -4.0);
  sideScene.add(sideLights.hemi, sideLights.dir, sideLights.ambient, sideLights.dir.target);

  // --- ground slab (grass / ice tundra / sand / snow) + running path strip, both receiving the soft shadow ---
  const depth = SIDE_Z_FRONT - SIDE_Z_BACK;
  const zMid = (SIDE_Z_FRONT + SIDE_Z_BACK) / 2;
  const groundGeo = new THREE.PlaneGeometry(SIDE_TRACK_W, depth);
  groundGeo.rotateX(-Math.PI / 2);
  sideGroundMesh = new THREE.Mesh(groundGeo, null);
  sideGroundMesh.position.set(0, -0.012, zMid);
  sideGroundMesh.receiveShadow = true;
  sideScene.add(sideGroundMesh);

  const pathDepth = SIDE_PATH_NEAR - SIDE_PATH_FAR;
  const pathMid = (SIDE_PATH_NEAR + SIDE_PATH_FAR) / 2;
  const pathGeo = new THREE.PlaneGeometry(SIDE_TRACK_W, pathDepth);
  pathGeo.rotateX(-Math.PI / 2);
  sidePathMesh = new THREE.Mesh(pathGeo, null);
  sidePathMesh.position.set(0, 0.006, pathMid);
  sidePathMesh.receiveShadow = true;
  sideScene.add(sidePathMesh);

  // --- beveled curbs: back curb (far edge of the track, near the ground line) + front bevel (bottom of the screen) ---
  sideCurbMat = new THREE.MeshStandardMaterial({ color: 0x8d94a8, roughness: 0.82, metalness: 0.03, normalMap: detailNormalTex });
  sideCurbMat.normalScale.set(0.6, 0.6);
  detailMats.push({ mat: sideCurbMat, factor: 0.6 });
  const backCurbGeo = roundedBoxGeo(SIDE_TRACK_W, 0.22, 0.34, 0.10, 0.06);
  sideBackCurb = new THREE.Mesh(backCurbGeo, sideCurbMat);
  sideBackCurb.position.set(0, 0.10, -0.94);
  sideBackCurb.receiveShadow = true;
  sideScene.add(sideBackCurb);
  sideRailMat = new THREE.MeshBasicMaterial({ color: 0xffdd46, toneMapped: false });
  sideBackRail = new THREE.Mesh(new THREE.BoxGeometry(SIDE_TRACK_W, 0.05, 0.05), sideRailMat);
  sideBackRail.position.set(0, 0.30, -0.94);
  sideScene.add(sideBackRail);
  const frontCurbGeo = roundedBoxGeo(SIDE_TRACK_W, 0.26, 0.55, 0.12, 0.07);
  sideFrontCurb = new THREE.Mesh(frontCurbGeo, sideCurbMat);
  sideFrontCurb.position.set(0, 0.02, 4.95);
  sideFrontCurb.receiveShadow = true;
  sideScene.add(sideFrontCurb);
  sideFrontRail = new THREE.Mesh(new THREE.BoxGeometry(SIDE_TRACK_W, 0.05, 0.05), sideRailMat);
  sideFrontRail.position.set(0, 0.25, 4.68);
  sideScene.add(sideFrontRail);

  // --- per-env procedural PBR materials (terrain albedo/normal/roughness + running-path set) ---
  sideAssets = {};
  for (const env of Object.keys(ENV_CFG)) {
    const cfg = ENV_CFG[env];
    const g = generateTerrainTextures(env);
    const gMap = makeTex(g.mapCanvas, true);
    const gNor = makeTex(g.normalCanvas, false);
    const gRgh = makeTex(g.roughCanvas, false);
    const gTile = 1.7;
    gMap.repeat.set(SIDE_TRACK_W / gTile, depth / gTile);
    gNor.repeat.copy(gMap.repeat); gRgh.repeat.copy(gMap.repeat);
    const groundMat = new THREE.MeshStandardMaterial({
      map: gMap, normalMap: gNor, roughnessMap: gRgh,
      roughness: 1.0, metalness: 0.0, color: 0xffffff,
      envMapIntensity: cfg.envMapIntensity * 0.7
    });
    groundMat.normalScale.set(cfg.normalScale * 0.8, cfg.normalScale * 0.8);
    const pr = generateSidePathTextures(env);
    const pMap = makeTex(pr.mapCanvas, true);
    const pNor = makeTex(pr.normalCanvas, false);
    const pRgh = makeTex(pr.roughCanvas, false);
    const pTile = 2.2;
    pMap.repeat.set(SIDE_TRACK_W / pTile, 1);
    pNor.repeat.copy(pMap.repeat); pRgh.repeat.copy(pMap.repeat);
    const pathMat = new THREE.MeshStandardMaterial({
      map: pMap, normalMap: pNor, roughnessMap: pRgh,
      roughness: 1.0, metalness: 0.02, color: 0xffffff,
      envMapIntensity: cfg.envMapIntensity
    });
    pathMat.normalScale.set(cfg.normalScale * 0.9, cfg.normalScale * 0.9);
    sideAssets[env] = {
      groundMat, pathMat,
      groundTex: [gMap, gNor, gRgh], pathTex: [pMap, pNor, pRgh],
      groundTile: gTile, pathTile: pTile
    };
  }

  buildSideParticles();
  buildSideShafts();
}

// per-env side scene tuning (lights / environment / track materials / particle colors / shaft intensity)
function applySideEnv(env) {
  const asset = envAssets[env] || envAssets.day;
  const cfg = asset.cfg;
  sideEnv = envAssets[env] ? env : 'day';
  const sa = sideAssets[sideEnv];
  if (!sa) return;
  sideGroundMesh.material = sa.groundMat;
  sidePathMesh.material = sa.pathMat;
  sideScene.environment = asset.hdri;
  if (typeof sideScene.environmentIntensity === 'number') sideScene.environmentIntensity = cfg.envIntensity;

  // lights — same env color script as z3d; shadow falls to the front-right (+X, +Z) so it reads on the path
  sideLights.hemi.color.set(cfg.hemiSky);
  sideLights.hemi.groundColor.set(cfg.hemiGround);
  sideLights.hemi.intensity = cfg.hemiInt * 1.05;
  sideLights.dir.color.set(cfg.dirColor);
  sideLights.dir.intensity = cfg.dirInt;
  sideLights.ambient.color.set(cfg.ambient);
  sideLights.ambient.intensity = cfg.ambientInt;
  const dp = cfg.dirPos;
  const lx = dp[0], ly = dp[1], lz = -(Math.abs(dp[2]) + 4);
  const ll = Math.hypot(lx, ly, lz) || 1;
  const ld = 18;
  const tp = sideLights.dir.target.position;
  sideLights.dir.position.set(tp.x + (lx / ll) * ld, tp.y + (ly / ll) * ld, tp.z + (lz / ll) * ld);

  sideCurbMat.color.set(cfg.curb);
  sideRailMat.color.set(cfg.rail);

  seedSideAmbient(sideEnv);
  seedSideSplashCfg(sideEnv);
  if (sideVolShared) {
    const vc = VOL_CFG[sideEnv] || VOL_CFG.day;
    sideVolShared.uColor.value.set(vc.color);
    sideVolShared.uIntensity.value = Math.round(vc.intensity * 0.36 * 1000) / 1000;
    for (let i = 0; i < sideShafts.length; i++) sideShafts[i].visible = true;
  }
}

function seedSideAmbient(env) {
  if (!sideAmbGeo || !sideAmbMat || !sideScene) return;
  const c = AMBIENT_CFG[env] || AMBIENT_CFG.day;
  const count = Math.min(SIDE_AMB_MAX, Math.round(c.count * 0.55));
  sideAmb.count = count;
  sideAmb.env = env;
  sideAmb.swayFreq = c.swayFreq * 0.8;
  for (let i = 0; i < count; i++) {
    const r1 = hash2(i, 7, 91), r2 = hash2(i, 13, 151), r3 = hash2(i, 19, 241);
    const r4 = hash2(i, 29, 331), r5 = hash2(i, 41, 431), r6 = hash2(i, 53, 541);
    const r7 = hash2(i, 61, 641), r8 = hash2(i, 71, 751), r9 = hash2(i, 83, 851);
    const i3 = i * 3;
    sideAmbPos[i3] = -8.5 + r1 * 19;
    sideAmbPos[i3 + 1] = 0.25 + r2 * 8.6;
    sideAmbPos[i3 + 2] = 0.3 + r3 * 4.2;
    const spd = 0.35 + r4 * 0.5;
    sideAmbVel[i3] = mix(c.vxLo, c.vxHi, r5) * spd - 0.22;
    sideAmbVel[i3 + 1] = mix(c.vyLo, c.vyHi, r6) * 0.42;
    sideAmbVel[i3 + 2] = 0;
    sideAmbSway[i] = c.swayAmp * (0.4 + r7 * 0.7) * 0.8;
    sideAmbSize[i] = mix(c.sizeLo, c.sizeHi, r8) * 1.15;
    sideAmbAlpha[i] = 0.45 + r9 * 0.45;
    sideAmbPhase[i] = hash2(i, 97, 953);
  }
  sideAmbGeo.setDrawRange(0, count);
  sideAmbGeo.attributes.position.needsUpdate = true;
  sideAmbGeo.attributes.aSize.needsUpdate = true;
  sideAmbGeo.attributes.aAlpha.needsUpdate = true;
  sideAmbGeo.attributes.aPhase.needsUpdate = true;
  sideAmbMat.uniforms.uColor.value.set(c.color);
  sideAmbMat.uniforms.uOpacity.value = Math.min(0.62, c.opacity * 0.62);
  sideAmbMat.uniforms.uTwinkle.value = c.twinkle;
  sideAmbMat.blending = c.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
  sideAmbPts.visible = count > 0;
}

function seedSideSplashCfg(env) {
  if (!sideSplashMat || !sideSplash) return;
  const c = SPLASH_CFG[env] || SPLASH_CFG.day;
  sideSplash.cfg = c;
  sideSplashMat.uniforms.uColor.value.set(c.color);
  sideSplashMat.uniforms.uOpacity.value = c.opacity;
}

// re-parent the shared boot-built objects (entity pools + AO discs + runner rig + zombies) between the two scenes
function useSceneForSide() {
  if (!sideScene || !pools || !player) return;
  for (let i = 0; i < pools.allMeshes.length; i++) {
    const it = pools.allMeshes[i];
    sideScene.add(it.obj);
    if (it.ao) sideScene.add(it.ao);
  }
  sideScene.add(player.root);
  sideScene.add(player.shadow);
  for (let i = 0; i < zombiePool.length; i++) sideScene.add(zombiePool[i]);
  for (let i = 0; i < lastVisiblePool.length; i++) {
    const o = lastVisiblePool[i];
    o.visible = false;
    const ao = o.userData.ao;
    if (ao) ao.visible = false;
  }
  lastVisiblePool.length = 0;
  for (let i = 0; i < zombiePool.length; i++) zombiePool[i].visible = false;
  sideSplash.prevAir = false;
  sideAtmLastNow = 0;
  sideSceneMode = true;
}

function useSceneForZ3d() {
  if (!sideSceneMode) return;
  for (let i = 0; i < pools.allMeshes.length; i++) {
    const it = pools.allMeshes[i];
    scene.add(it.obj);
    if (it.ao) scene.add(it.ao);
  }
  scene.add(player.root);
  scene.add(player.shadow);
  for (let i = 0; i < zombiePool.length; i++) { scene.add(zombiePool[i]); zombiePool[i].visible = false; }
  for (let i = 0; i < lastVisiblePool.length; i++) {
    const o = lastVisiblePool[i];
    o.visible = false;
    const ao = o.userData.ao;
    if (ao) ao.visible = false;
  }
  lastVisiblePool.length = 0;
  // restore the z3d runner rig defaults (side mode rescales / re-orients the shared rig)
  player.root.scale.setScalar(0.95);
  player.body.visible = true;
  player.flame.rotation.x = Math.PI / 2;
  player.flame.position.set(0, 1.0, 0.75);
  player.flameBlue.rotation.x = 0;
  player.flameBlue.position.set(0.22, 0.9, 0.62);
  player.scarfTail.position.set(0.24, 1.40, 0.12);
  player.shadow.material.opacity = 0.55;
  player.shadow.scale.set(2.0, 1, 2.0);
  // reset the shared entity pools & zombies the side view rescaled / re-oriented (side3d → z3d handoff):
  // z3d updateEntities/updateZombies only set positions + rotation.y/z, so stale scale/rotation would persist.
  for (let i = 0; i < pools.allMeshes.length; i++) {
    const obj = pools.allMeshes[i].obj;
    obj.scale.setScalar(1);
    obj.rotation.set(0, 0, 0);
  }
  for (let i = 0; i < zombiePool.length; i++) {
    zombiePool[i].scale.setScalar(0.92);
    zombiePool[i].rotation.set(0, 0, 0);
  }
  sideSceneMode = false;
}

// camera calibration: at any w×h, the plane z=0 maps 1:1 to game px (world x = (px - w/2)·SIDE_PX)
// and the ground line (y=0, z=0) lands on py = h · 0.82 (same as stageMetrics.groundY).
function calibrateSideCamera(w, h) {
  const tanH = Math.tan(SIDE_FOV * Math.PI / 360);
  const th = SIDE_PITCH, s = Math.sin(th), c = Math.cos(th);
  const R1 = (h * SIDE_PX) / (2 * tanH);
  const ndcG = 1 - 2 * SIDE_GROUND_FRAC; // -0.64 → py = 0.82 h
  const yv = ndcG * R1 * tanH;
  const H = -c * yv + s * R1;
  const D = s * yv + c * R1;
  sideCamCal.w = w; sideCamCal.h = h; sideCamCal.H = H; sideCamCal.D = D; sideCamCal.R1 = R1; sideCamCal.tanH = tanH;
  sideCamera.fov = SIDE_FOV;
  sideCamera.aspect = w / h;
  sideCamera.near = Math.max(0.5, D * 0.05);
  sideCamera.far = D + 70;
  sideCamera.updateProjectionMatrix();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  sidePxPerUnit = Math.round((h * dpr) / (2 * tanH));
}

function updateSideScene(now, w, h) {
  const t = now * 0.001;
  const g = GameState;
  if (sideCamCal.w !== w || sideCamCal.h !== h) calibrateSideCamera(w, h);
  // camera is fixed at world x = 0 → on the z=0 plane screen px maps 1:1 to world x = (px − w/2)·SIDE_PX
  // (the runner sits at the game's runnerX = 22% column, world x = (runnerX − w/2)·SIDE_PX)
  sideCamera.position.set(0, sideCamCal.H, sideCamCal.D);
  sideCamera.lookAt(0, sideCamCal.H - sideCamCal.D * Math.tan(SIDE_PITCH), 0);

  // track scroll: entities travel speed*dt px → distance*28 px → world units (texture offset.x scrolls left with them)
  const distPx = (typeof g.distance === 'number' ? g.distance : 0) * 28;
  sideScroll = distPx * SIDE_PX;
  const sa = sideAssets[sideEnv];
  if (sa) {
    const gx = (sideScroll / sa.groundTile) % 1;
    const px = (sideScroll / sa.pathTile) % 1;
    for (let i = 0; i < 3; i++) { sa.groundTex[i].offset.x = gx; sa.pathTex[i].offset.x = px; }
  }

  updateSidePlayer(t, now);
  updateSideEntities(t, now);
  updateSideZombies(t);
  updateSideAtmosphere(t, now);
}

function updateSidePlayer(t, now) {
  if (!player) return;
  const g = GameState;
  const w = sideCamCal.w;
  const rY = (typeof runnerY === 'number') ? runnerY : 0;
  const rVy = (typeof runnerVy === 'number') ? runnerVy : 0;
  const bob = (typeof bobPhase === 'number') ? bobPhase : 0;
  const playing = g.screen === 'playing';
  const airborne = rY > 1;
  const rpx = (typeof getRunnerX === 'function') ? getRunnerX() : w * 0.22;
  const wx = (rpx - w / 2) * SIDE_PX;
  const baseY = rY * SIDE_PX;
  const runBob = (playing && !airborne) ? Math.abs(Math.sin(bob)) * 0.05 : 0;

  player.root.scale.setScalar(0.46);
  player.root.position.set(wx, baseY + runBob, 0);
  // 3/4 right view: the vinyl-toy face (local +Z) turns 49° toward the running direction (+X) so both the face
  // and the stride read from the side camera; small forward lean + jump pitch
  const lean = airborne ? clamp(rVy / 12000, -0.10, 0.10) : 0.05 + Math.sin(bob) * 0.015;
  player.root.rotation.set(lean, 0.72, 0);

  // squishy vinyl-toy squash & stretch
  const sq = airborne ? (1 + clamp(rVy / 6000, -0.09, 0.09)) : (1 + Math.sin(bob * 2) * 0.028);
  const inv = 1 / Math.sqrt(sq);
  player.body.scale.set(inv, sq, inv);

  // limb swing (local X rotation → world XY plane = side-view stride)
  const stride = airborne ? 0 : Math.sin(bob);
  if (airborne) {
    player.legs[0].rotation.x = -0.62;
    player.legs[1].rotation.x = 0.52;
    player.arms[0].rotation.x = -1.9;
    player.arms[1].rotation.x = -1.35;
    player.arms[0].rotation.z = 0.55;
    player.arms[1].rotation.z = -0.55;
  } else {
    const sway = stride * 0.95;
    player.legs[0].rotation.x = sway;
    player.legs[1].rotation.x = -sway;
    player.arms[0].rotation.x = -stride * 1.05;
    player.arms[1].rotation.x = stride * 1.05;
    player.arms[0].rotation.z = 0.25 + Math.abs(stride) * 0.14;
    player.arms[1].rotation.z = -(0.25 + Math.abs(stride) * 0.14);
  }
  // head bob + pom-pom jiggle
  player.head.rotation.z = Math.sin(bob) * 0.04;
  player.head.rotation.x = airborne ? 0.08 : Math.sin(bob * 2) * 0.035;
  player.head.position.y = 1.92 + (airborne ? 0 : Math.abs(Math.sin(bob * 2)) * 0.025);
  const pomSq = 1 + Math.sin(bob * 2 + 0.8) * 0.07;
  player.pom.scale.set(1 / Math.sqrt(pomSq), pomSq, 1 / Math.sqrt(pomSq));

  // scarf streams backward: flip the tail group toward local -Z (which the +90° yaw maps to world -X = behind the runner)
  const boostOn = !!g.turboActive || ((typeof boostTimer === 'number') && boostTimer > 0);
  const waveSpeed = boostOn ? 13 : (airborne ? 9.5 : 7);
  const waveAmp = boostOn ? 0.32 : (airborne ? 0.28 : 0.20);
  player.scarfTail.position.set(0.20, 1.40, -0.10);
  player.scarfTail.rotation.x = -0.15 + Math.sin(t * waveSpeed * 0.5) * 0.10;
  player.scarfTail.rotation.y = Math.PI + Math.sin(t * 2.4) * 0.18;
  for (let i = 0; i < player.scarfSegs.length; i++) {
    const seg = player.scarfSegs[i];
    seg.rotation.x = 0.12 + Math.sin(t * waveSpeed - i * 0.9) * waveAmp;
    seg.rotation.y = -0.16 + Math.sin(t * waveSpeed * 0.7 - i * 1.1) * waveAmp * 0.8;
  }

  // palette sync (same as z3d — face upload changes zPalette colors)
  if (typeof zPalette !== 'undefined' && zPalette) {
    if (lastPalette.jacket !== zPalette.jacket) {
      lastPalette.jacket = zPalette.jacket;
      player.jacketMat.color.set(zPalette.jacket).lerp(tmpColor.set(0x3fa4f5), 0.55);
    }
    if (lastPalette.accent !== zPalette.accent) { lastPalette.accent = zPalette.accent; player.accentMat.color.set(zPalette.accent); }
    if (lastPalette.cap !== zPalette.cap) { lastPalette.cap = zPalette.cap; player.capMat.color.set(zPalette.cap); }
    if (lastPalette.hair !== zPalette.hair) { lastPalette.hair = zPalette.hair; player.hairMat.color.set(zPalette.hair); }
  }

  // soft grounding shadow on the path (shrinks + fades with jump height, same law as the flat DOM shadow)
  const shScale = clamp(1 - rY / 180, 0.35, 1);
  player.shadow.position.set(wx, 0.02, 0.02);
  player.shadow.scale.set(1.30 * shScale, 1, 0.72 * shScale);
  player.shadow.material.opacity = 0.52 * shScale;
  player.shadow.visible = true;

  // shield bubble / turbo flame trailing behind (-X)
  player.shield.visible = !!g.shieldActive;
  if (player.shield.visible) {
    const ps = 1 + Math.sin(t * 6) * 0.03;
    player.shield.scale.set(ps, ps, ps);
  }
  player.flame.visible = boostOn;
  player.flameBlue.visible = boostOn;
  if (boostOn) {
    player.flame.rotation.x = -Math.PI / 2;
    player.flame.position.set(0, 1.02, -0.72);
    player.flameBlue.rotation.x = -Math.PI / 2;
    player.flameBlue.position.set(0.20, 0.9, -0.58);
    const fs = 0.9 + Math.sin(t * 26) * 0.16;
    player.flame.scale.set(1, fs, 1);
    player.flameBlue.scale.set(1, 0.85 + Math.sin(t * 31 + 1) * 0.14, 1);
  }
  // invulnerability blink
  const invT = (typeof invulnTimer === 'number') ? invulnTimer : 0;
  if (invT > 0 && !boostOn && playing) {
    player.body.visible = (Math.sin(t * 22) > -0.35);
  } else {
    player.body.visible = true;
  }
}

// read-only mapping of the live 2D `entities` array (x,y,w,h in game px) onto the shared 3D vinyl-toy pools
function updateSideEntities(t, now) {
  for (let i = 0; i < lastVisiblePool.length; i++) {
    const o = lastVisiblePool[i];
    o.visible = false;
    const ao = o.userData.ao;
    if (ao) ao.visible = false;
  }
  lastVisiblePool.length = 0;
  const st = sideEntityStats;
  st.obs = 0; st.coin = 0; st.star = 0; st.powerup = 0; st.total = 0;
  if (typeof entities === 'undefined' || !entities) return;
  const w = sideCamCal.w;
  const counters = { coin: 0, star: 0 };
  const puCounters = {};
  const obsCounters = {};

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

    const wx = (ent.x - w / 2) * SIDE_PX;
    const baseY = (ent.y || 0) * SIDE_PX;
    const sc = (ent.w * SIDE_PX) / (item.designW || 1);
    const bobT = Math.sin(t * 4 + ent.x * 0.04);

    // grounding AO disc — shrinks + fades as the token / obstacle is lifted off the ground
    const ao = item.ao || obj.userData.ao;
    if (ao) {
      const hFade = clamp(1 - baseY / 3.4, 0.35, 1);
      const aoBase = (ent.type === 'obs') ? Math.max(item.designW, item.designH * 0.8) * 0.58 : item.designW * 0.52;
      const s = aoBase * sc;
      ao.visible = true;
      ao.position.set(wx, 0.024, 0.03);
      ao.scale.set(s, 1, s * 0.68);
      ao.material.opacity = (ent.type === 'obs' ? 0.44 : 0.36) * (0.35 + 0.65 * hFade);
    }

    if (ent.type === 'coin') {
      obj.scale.setScalar(sc);
      obj.position.set(wx, baseY + ent.h * 0.5 * SIDE_PX + bobT * 0.025, 0);
      obj.rotation.set(0, t * 5.2 + ent.x * 0.03, Math.sin(t * 2.2 + ent.x * 0.02) * 0.08);
      st.coin++;
    } else if (ent.type === 'star') {
      obj.scale.setScalar(sc);
      obj.position.set(wx, baseY + ent.h * 0.5 * SIDE_PX + bobT * 0.045, 0);
      obj.rotation.set(0, t * 2.6 + ent.x * 0.02, Math.sin(t * 3 + ent.x * 0.02) * 0.16);
      st.star++;
    } else if (ent.type === 'powerup') {
      obj.scale.setScalar(sc);
      obj.position.set(wx, baseY + ent.h * 0.5 * SIDE_PX + bobT * 0.045, 0);
      obj.rotation.set(0, -0.35 + Math.sin(t * 1.3 + ent.x * 0.01) * 0.25, 0);
      const ring = obj.userData.ring;
      if (ring) ring.rotation.z = t * 2.4;
      const icon = obj.userData.icon;
      if (icon) {
        icon.position.y = Math.sin(t * 3 + ent.x * 0.02) * 0.04;
        icon.rotation.y = Math.sin(t * 1.7) * 0.5;
      }
      st.powerup++;
    } else if (ent.type === 'obs') {
      obj.scale.setScalar(sc);
      obj.position.set(wx, baseY, 0);
      obj.rotation.set(0, -0.72, 0); // 3/4 view: front turned toward the runner (left) and the camera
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
        parts.tail.rotation.z = -0.4 + Math.sin(t * 5 + ent.x * 0.02) * 0.12;
      }
      st.obs++;
    }
    st.total++;
  }
}

// 3D zombie chasers for the side view (same game formula as the flat DOM chasers: baseX = -76 + pi*(rx-20+76) - xOff)
function updateSideZombies(t) {
  const w = sideCamCal.w;
  let shown = false;
  if (GameState.screen === 'playing' || GameState.screen === 'paused' || GameState.screen === 'countdown') {
    const zd = (typeof zombieDistance === 'number') ? zombieDistance : 100;
    const p = clamp01((55 - zd) / 55);
    if (p > 0.02) {
      shown = true;
      const rx = (typeof getRunnerX === 'function') ? getRunnerX() : w * 0.22;
      const frozen = ((typeof freezeTimer === 'number') && freezeTimer > 0);
      for (let i = 0; i < zombiePool.length; i++) {
        const g = zombiePool[i];
        const lag = i * 0.085;
        const pi = clamp01((p - lag) / (1 - lag));
        if (pi <= 0.002) { g.visible = false; continue; }
        g.visible = true;
        const px = -76 + pi * (rx - 20 + 76) - i * 7;
        const wx = (px + 20 - w / 2) * SIDE_PX;
        const bobY = frozen ? 0 : Math.abs(Math.sin(t * 7 + i * 1.37)) * 0.07;
        g.position.set(wx, bobY, -0.02 - i * 0.06);
        g.scale.setScalar(0.5 * (1 - i * 0.045));
        g.rotation.set(0, Math.PI / 2 - 0.30 + Math.sin(t * 3 + i) * 0.08, 0);
      }
    }
  }
  if (!shown) {
    for (let i = 0; i < zombiePool.length; i++) zombiePool[i].visible = false;
  }
}

function updateSideAtmosphere(t, now) {
  let dt = (now - sideAtmLastNow) * 0.001;
  sideAtmLastNow = now;
  if (!(dt > 0)) dt = 0.016;
  if (dt > 0.05) dt = 0.05;
  if (sideVolShared) sideVolShared.uTime.value = t;
  if (sideAmbMat) {
    sideAmbMat.uniforms.uTime.value = t;
    sideAmbMat.uniforms.uPxPerUnit.value = sidePxPerUnit;
    updateSideAmbient(t, dt);
  }
  if (sideSplashMat) {
    sideSplashMat.uniforms.uTime.value = t;
    sideSplashMat.uniforms.uPxPerUnit.value = sidePxPerUnit;
    updateSideSplash(dt, t);
  }
}

function updateSideAmbient(t, dt) {
  if (!sideAmbPts || !sideAmbPts.visible) return;
  const n = sideAmb.count;
  const f = sideAmb.swayFreq;
  for (let i = 0; i < n; i++) {
    const i3 = i * 3;
    const sway = Math.sin(t * f + sideAmbPhase[i] * 6.2831) * sideAmbSway[i];
    let x = sideAmbPos[i3] + (sideAmbVel[i3] + sway) * dt;
    let y = sideAmbPos[i3 + 1] + sideAmbVel[i3 + 1] * dt;
    if (x < -8.5) x += 19; else if (x > 10.5) x -= 19;
    if (y > 8.9) y -= 8.6; else if (y < 0.25) y += 8.6;
    sideAmbPos[i3] = x; sideAmbPos[i3 + 1] = y;
  }
  sideAmbGeo.attributes.position.needsUpdate = true;
}

function emitSideSplash(wx, n, power) {
  if (!sideSplash || !sideSplash.cfg) return;
  const c = sideSplash.cfg;
  for (let k = 0; k < n; k++) {
    const i = sideSplash.cursor;
    sideSplash.cursor = (sideSplash.cursor + 1) % SIDE_SPLASH_MAX;
    const i3 = i * 3;
    sideSplashPos[i3] = wx - 0.08 + (Math.random() - 0.5) * 0.22;
    sideSplashPos[i3 + 1] = 0.03 + Math.random() * 0.04;
    sideSplashPos[i3 + 2] = (Math.random() - 0.5) * 0.26;
    sideSplashVel[i3] = -(0.25 + Math.random() * 0.85) * power;
    sideSplashVel[i3 + 1] = (0.8 + Math.random() * 1.25) * power;
    sideSplashVel[i3 + 2] = (0.2 + Math.random() * 0.7) * power;
    const ml = 0.28 + Math.random() * 0.30;
    sideSplashLife[i] = ml;
    sideSplashMaxLife[i] = ml;
    sideSplashSize0[i] = mix(c.sizeLo, c.sizeHi, Math.random()) * 1.1;
    sideSplashPhase[i] = Math.random();
  }
}

function updateSideSplash(dt, t) {
  if (!sideSplashPts || !sideSplash || !sideSplash.cfg) return;
  const scr = (typeof GameState !== 'undefined') ? GameState.screen : '';
  const playing = scr === 'playing';
  const rY = (typeof runnerY === 'number') ? runnerY : 0;
  const air = rY > 1.5;
  const w = sideCamCal.w;
  const rx = (typeof getRunnerX === 'function') ? getRunnerX() : w * 0.22;
  const wx = (rx - w / 2) * SIDE_PX;
  const strideMark = (typeof bobPhase === 'number') ? Math.floor(bobPhase / Math.PI) : 0;
  if (playing && !air && strideMark !== sideSplash.strideIdx) {
    sideSplash.strideIdx = strideMark;
    emitSideSplash(wx - 0.04, 2, 0.58 * sideSplash.cfg.power);
  } else if (playing && air) {
    sideSplash.strideIdx = strideMark;
  }
  if (playing && sideSplash.prevAir && !air) {
    emitSideSplash(wx, 10, 1.15 * sideSplash.cfg.power);
  }
  sideSplash.prevAir = playing ? air : false;

  let active = 0;
  const g = sideSplash.cfg.gravity;
  for (let i = 0; i < SIDE_SPLASH_MAX; i++) {
    if (sideSplashLife[i] <= 0) continue;
    sideSplashLife[i] -= dt;
    const i3 = i * 3;
    if (sideSplashLife[i] <= 0) {
      sideSplashAlpha[i] = 0;
      sideSplashSize[i] = 0;
      sideSplashPos[i3 + 1] = -60;
      continue;
    }
    active++;
    sideSplashVel[i3 + 1] -= g * dt;
    sideSplashPos[i3] += sideSplashVel[i3] * dt;
    sideSplashPos[i3 + 1] += sideSplashVel[i3 + 1] * dt;
    sideSplashPos[i3 + 2] += sideSplashVel[i3 + 2] * dt;
    if (sideSplashPos[i3 + 1] < 0.03) {
      sideSplashPos[i3 + 1] = 0.03;
      sideSplashVel[i3 + 1] *= -0.32;
      sideSplashVel[i3] *= 0.6;
      sideSplashVel[i3 + 2] *= 0.6;
    }
    const lf = sideSplashLife[i] / sideSplashMaxLife[i];
    sideSplashAlpha[i] = Math.min(1, lf * 1.7) * (0.55 + 0.45 * lf);
    sideSplashSize[i] = sideSplashSize0[i] * (0.55 + 0.55 * lf);
  }
  sideSplash.activeCount = active;
  sideSplashGeo.attributes.position.needsUpdate = true;
  sideSplashGeo.attributes.aSize.needsUpdate = true;
  sideSplashGeo.attributes.aAlpha.needsUpdate = true;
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
