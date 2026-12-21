// ===== Joshua Run · jr-audio.js — Web Audio SFX · 64-step BGM · iOS Safari unlock =====
'use strict';

// ================= WEB AUDIO SYNTH (iOS Safari Unlock Included) =================
let audioCtx = null;
let audioUnlocked = false;
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && !GameState.muted) {
    if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
      audioCtx.resume().catch(() => {});
    }
    if (!audioUnlocked) {
      try {
        const buf = audioCtx.createBuffer(1, 1, 22050);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.connect(audioCtx.destination);
        src.start(0);
        audioUnlocked = true;
      } catch {
        // ignore
      }
    }
  }
}
function playTone(freqStart, freqEnd, duration, type = 'sine', vol = 0.14, delay = 0) {
  if (GameState.muted) return;
  ensureAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}
let coinStreak = 0;
let lastCollectTime = 0;
const STREAK_PITCHES = [1, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888, 2.0];
const SFX = {
  click: () => playTone(520, 660, 0.045, 'triangle', 0.08),
  jump: () => playTone(280, 560, 0.11, 'square', 0.09),
  doubleJump: () => playTone(440, 880, 0.13, 'square', 0.1),
  coin: (pitch = 1) => { playTone(880 * pitch, 1175 * pitch, 0.07, 'sine', 0.12); playTone(1175 * pitch, 1396 * pitch, 0.08, 'sine', 0.11, 0.045); },
  star: (pitch = 1) => { playTone(1046 * pitch, 1568 * pitch, 0.09, 'triangle', 0.15); playTone(1568 * pitch, 2093 * pitch, 0.12, 'triangle', 0.14, 0.055); },
  clear: () => playTone(523, 659, 0.07, 'sine', 0.07),
  crash: () => { playTone(160, 48, 0.28, 'sawtooth', 0.18); playTone(110, 40, 0.32, 'triangle', 0.16, 0.04); },
  tick: () => playTone(660, 660, 0.06, 'sine', 0.1),
  go: () => { playTone(523, 784, 0.12, 'triangle', 0.14); playTone(784, 1046, 0.18, 'triangle', 0.14, 0.07); },
  turbo: () => {
    playTone(440, 880, 0.12, 'sawtooth', 0.1);
    playTone(660, 1320, 0.16, 'sawtooth', 0.1, 0.08);
  },
  fanfare: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, idx) => playTone(f, f * 1.03, 0.24, 'triangle', 0.2, idx * 0.085));
    playTone(1046.5, 1046.5, 0.55, 'sine', 0.18, 0.52);
    playTone(1567.98, 2093.0, 0.45, 'triangle', 0.15, 0.65);
    // Firework pops
    [0.18, 0.55, 0.95].forEach((d) => {
      playTone(180, 55, 0.16, 'sawtooth', 0.12, d);
      playTone(1400, 2400, 0.14, 'sine', 0.1, d + 0.04);
    });
  },
  hit: () => { playTone(230, 68, 0.16, 'square', 0.17); playTone(150, 55, 0.24, 'sawtooth', 0.13, 0.03); },
  nearMiss: () => { playTone(1318.5, 1975.5, 0.07, 'sine', 0.13); playTone(1975.5, 2637.0, 0.12, 'triangle', 0.13, 0.05); },
  magnet: () => { playTone(523.25, 1046.5, 0.11, 'sine', 0.12); playTone(784, 1568, 0.14, 'triangle', 0.12, 0.08); },
  shield: () => { playTone(659.25, 987.77, 0.1, 'triangle', 0.13); playTone(987.77, 1318.5, 0.15, 'sine', 0.13, 0.07); },
  shieldBreak: () => { playTone(987.77, 329.63, 0.16, 'triangle', 0.15); },
  fastFall: () => { playTone(760, 240, 0.1, 'sine', 0.09); },
  // 3.0 — Zombie chase & new powerup SFX (zero external files)
  zombieWarn: () => {
    // Low menacing growl pulse
    playTone(62, 46, 0.42, 'sawtooth', 0.15);
    playTone(48, 38, 0.5, 'triangle', 0.13, 0.16);
    playTone(96, 70, 0.2, 'square', 0.05, 0.3);
  },
  freeze: () => {
    // Icy crystal chime
    playTone(2093, 2637, 0.12, 'sine', 0.13);
    playTone(2637, 3136, 0.14, 'sine', 0.11, 0.06);
    playTone(1568, 2093, 0.18, 'triangle', 0.09, 0.12);
    playTone(3136, 2093, 0.24, 'sine', 0.07, 0.18);
  },
  bomb: () => {
    // Punchy low boom
    playTone(130, 32, 0.4, 'sawtooth', 0.24);
    playTone(84, 24, 0.5, 'square', 0.18, 0.02);
    playTone(1100, 140, 0.12, 'triangle', 0.11, 0.0);
  },
  boost: () => {
    // Ascending turbo sweep
    playTone(220, 880, 0.18, 'sawtooth', 0.1);
    playTone(440, 1760, 0.2, 'square', 0.09, 0.07);
    playTone(880, 2637, 0.24, 'triangle', 0.1, 0.15);
  },
  heal: () => {
    // Warm harp chord (arpeggio)
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => playTone(f, f * 1.01, 0.3, 'triangle', 0.13, i * 0.055));
    playTone(1567.98, 1567.98, 0.4, 'sine', 0.08, 0.26);
  },
  // Step 1 — Stomp / Smash impact sounds
  stomp: () => { playTone(340, 150, 0.09, 'square', 0.16); playTone(520, 900, 0.1, 'triangle', 0.13, 0.02); },
  smash: () => { playTone(190, 60, 0.14, 'sawtooth', 0.16); playTone(720, 1500, 0.08, 'square', 0.1, 0.02); },
  // Step 3/4 — Gold Rush & Challenge broken jingles
  goldRush: () => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => playTone(f, f * 1.05, 0.14, 'triangle', 0.15, i * 0.055));
  },
  // 4.0 — View shift whoosh + lane dash
  viewShift: () => {
    playTone(240, 1180, 0.32, 'sawtooth', 0.09);
    playTone(480, 1920, 0.3, 'triangle', 0.1, 0.1);
    playTone(960, 1440, 0.22, 'sine', 0.08, 0.22);
  },
  lane: () => { playTone(520, 700, 0.055, 'triangle', 0.07); },
  challengeBreak: () => {
    [659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => playTone(f, f * 1.03, 0.2, 'triangle', 0.18, i * 0.07));
    playTone(1567.98, 2093.0, 0.4, 'sine', 0.16, 0.44);
  }
};

// ================= WEB AUDIO BGM (8-bar synth loop, zero external files) =================
const BGM_BASE_BPM = 128;
const BGM_TURBO_BPM = 164;
const BGM_STEPS = 64; // 8 bars x 8 eighth-notes
// Cheerful C-major loop (MIDI note numbers, 0 = rest)
const BGM_LEAD_MIDI = [
  76, 79, 84, 79, 76, 79, 84, 79,
  74, 77, 81, 77, 74, 77, 81, 77,
  72, 76, 79, 76, 72, 76, 79, 76,
  74, 79, 83, 79, 74, 79, 83, 79,
  84, 81, 79, 76, 79, 81, 84, 88,
  81, 77, 74, 77, 81, 84, 81, 77,
  79, 76, 72, 76, 79, 83, 79, 76,
  74, 79, 83, 86, 83, 79, 74, 0
];
const BGM_BASS_MIDI = [
  48, 0, 48, 0, 55, 0, 48, 0,
  50, 0, 50, 0, 57, 0, 50, 0,
  52, 0, 52, 0, 59, 0, 52, 0,
  50, 0, 50, 0, 55, 0, 50, 0,
  48, 0, 48, 0, 55, 0, 48, 0,
  53, 0, 53, 0, 57, 0, 53, 0,
  55, 0, 55, 0, 59, 0, 55, 0,
  50, 0, 50, 0, 57, 0, 50, 0
];
const BGM = { timerId: null, running: false, nextTime: 0, step: 0, gain: null };

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function bgmScheduleStep(step, time, stepDur, transpose) {
  if (!audioCtx || !BGM.gain) return;
  const lead = BGM_LEAD_MIDI[step % BGM_STEPS];
  if (lead) {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(lead + transpose), time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.1, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.92);
    osc.connect(g);
    g.connect(BGM.gain);
    osc.start(time);
    osc.stop(time + stepDur);
  }
  const bass = BGM_BASS_MIDI[step % BGM_STEPS];
  if (bass) {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(midiToFreq(bass + transpose - 12), time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.055, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.8);
    osc.connect(g);
    g.connect(BGM.gain);
    osc.start(time);
    osc.stop(time + stepDur);
  }
  // soft hi-hat tick every eighth note, accent on off-beats
  const tick = audioCtx.createOscillator();
  const tg = audioCtx.createGain();
  tick.type = 'square';
  tick.frequency.setValueAtTime(step % 2 === 1 ? 1760 : 1320, time);
  const tickVol = step % 2 === 1 ? 0.016 : 0.009;
  tg.gain.setValueAtTime(tickVol, time);
  tg.gain.exponentialRampToValueAtTime(0.0001, time + 0.03);
  tick.connect(tg);
  tg.connect(BGM.gain);
  tick.start(time);
  tick.stop(time + 0.04);
}

function bgmTick() {
  if (!BGM.running || !audioCtx || !BGM.gain) return;
  try {
    const bpm = GameState.turboActive ? BGM_TURBO_BPM : BGM_BASE_BPM;
    const stepDur = 60 / bpm / 2;
    const transpose = GameState.turboActive ? 5 : 0;
    if (BGM.nextTime < audioCtx.currentTime - 0.25) {
      BGM.nextTime = audioCtx.currentTime + 0.05;
    }
    const ahead = audioCtx.currentTime + 0.14;
    let guard = 0;
    while (BGM.nextTime < ahead && guard < 8) {
      bgmScheduleStep(BGM.step, BGM.nextTime, stepDur, transpose);
      BGM.step = (BGM.step + 1) % BGM_STEPS;
      BGM.nextTime += stepDur;
      guard += 1;
    }
  } catch { /* keep silent on audio quirks */ }
}

function bgmStart() {
  if (BGM.running) return;
  if (GameState.muted || GameState.screen !== 'playing') return;
  ensureAudio();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
    audioCtx.resume().catch(() => {});
  }
  try {
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.55, audioCtx.currentTime);
    g.connect(audioCtx.destination);
    BGM.gain = g;
  } catch { return; }
  BGM.running = true;
  BGM.step = 0;
  BGM.nextTime = audioCtx.currentTime + 0.06;
  BGM.timerId = setInterval(bgmTick, 30);
  bgmTick();
}

function bgmStop() {
  if (BGM.timerId) {
    clearInterval(BGM.timerId);
    BGM.timerId = null;
  }
  BGM.running = false;
  const g = BGM.gain;
  BGM.gain = null;
  if (g && audioCtx) {
    try {
      const now = audioCtx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + 0.03);
    } catch { /* ignore */ }
    setTimeout(() => { try { g.disconnect(); } catch { /* ignore */ } }, 90);
  }
}

function syncBgm() {
  if (GameState.screen === 'playing' && !GameState.muted) bgmStart();
  else bgmStop();
}
