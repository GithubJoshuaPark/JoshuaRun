// ===== Joshua Run · jr-config-i18n.js — STORAGE keys · I18N · GameState · core game constants =====
'use strict';

// ================= STORAGE KEYS =================
const STORAGE = {
  BEST: 'jr_best_v1',
  LANG: 'jr_lang_v1',
  TARGET: 'jr_target_v1',
  FACE: 'jr_face_v1',
  RUNNER_NAME: 'jr_runner_name_v1',
  WALLPAPERS: 'jr_wallpapers_v1',
  MUTED: 'jr_muted_v1',
  RESUME: 'jr_resume_v1'
};
const DEFAULT_FACE = './assets/joshua-face.webp';

// ================= SAFE STORAGE HELPERS =================
// localStorage can be blocked (private mode / disabled storage / embedded webview) or throw on quota.
// Every read/write/remove goes through these so a storage error can never break boot or play.
function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
function storageRemove(key) {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}

// ================= I18N =================
const I18N = {
  ko: {
    bestLabel: '최고 기록',
    changeFace: '얼굴 바꾸기',
    resetFace: '원래 얼굴로 되돌리기',
    facePrivacy: '사진은 이 기기에만 저장되고, 이 게임에서만 사용됩니다.',
    namePlaceholder: '이름 (예: Joshua)',
    step1: '탭해서 점프',
    step2: '공중에서 더블 점프',
    step3: '코인·별 수집',
    coinName: '코인',
    starName: '별',
    clearName: '통과',
    crashName: '충돌',
    gameOverShort: '게임 오버',
    turboLine: '⚡ 터보 중엔 무적 돌진(SMASH +200)! 급강하로 밟기(STOMP +300)! 게이지 가득 차면 점수 2배!',
    targetLabel: '목표 레벨',
    endless: '끝없이',
    descEndless: '레벨은 15초마다 1씩 올라가며, 끝이 없어요.',
    descTarget: '목표 레벨에 도달하면 run이 끝나요. (레벨은 15초마다 상승)',
    changeWallpapers: '배경 바꾸기',
    wallpapersCount: (n) => `배경 ${n}장`,
    play: '시작',
    jumpBtn: '점프',
    fastFallBtn: '급강하',
    quickGo: 'GO!',
    challengeLabel: (who, beat) => `🎯 ${who} ${beat}점 도전`,
    challengeWin: (who) => `👑 ${who} 기록 격파!`,
    challengeCopy: '도전장 링크',
    challengeCopied: '⚔️ 도전장 링크 복사됨!',
    scoreCard: '점수 카드',
    cardGameOver: '게임 오버',
    cardTargetClear: '목표 달성!',
    cardScoreLabel: '최종 점수',
    cardLevel: '레벨',
    cardCombo: '최고 콤보',
    cardNearMiss: '니어 미스',
    cardTauntOver: '😎 이 정도는 워밍업! 너도 도전해 봐!',
    cardTauntClear: '🔥 완벽 클리어! 나를 이길 자, 나와라! 🔥',
    scoreShareCta: '너도 도전해 봐! 😎',
    magnetPop: '🧲 자석 6초!',
    shieldPop: '🛡️ 쉴드 장착!',
    shieldBreakPop: '🛡️ 쉴드 방어!',
    boostPop: '⚡ BOOST!',
    freezePop: '❄️ FREEZE!',
    bombPop: '💣 BOOM! +400',
    heartPop: '💖 +1 하트!',
    heartFullPop: '💖 +250',
    zombieWarnText: '⚠️ ZOMBIE!',
    zombieCaught: '좀비에게 잡혔어요!',
    reviveBtn: '💖 이어하기 (부활)',
    reviveUsed: '💖 이어하기 완료',
    revivePop: '💖 부활!',
    resumeBtn: (lv, score) => `▶ 이어서 하기 (레벨 ${lv} · ${score.toLocaleString()}점)`,
    resumeRestored: '▶ 이어서 달려요!',
    tapToJump: '탭해서 점프하세요',
    pauseTitle: '일시정지',
    resume: '계속하기',
    restart: '다시 시작',
    home: '처음 화면',
    soundOn: '🔊 소리 켜짐',
    soundOff: '🔇 음소거',
    wipeout: '부딪혔어요!',
    newBest: '★ 새 최고 기록! ★',
    runAgain: '다시 하기',
    targetReachedTitle: '★ 목표 달성! ★',
    targetReachedPill: '목표 달성 ✓',
    hypeBanner: '🔥 우쭈쭈 우리 조슈아님 최고!! 완벽 클리어!! 🔥',
    changeTarget: '목표 변경',
    wpModalTitle: '배경이미지 꾸미기',
    wpModalMain: '각 레벨별로 게임 진행 시에 보여질 배경 이미지를 꾸밀 수 있어요',
    wpModalAux: '사진 개수는 목표 레벨과 같지 않아도 돼요. 레벨마다 순서대로 바뀌며, 사진이 끝나면 처음부터 다시 반복돼요.',
    addPhotos: '사진 추가',
    removeAll: '모두 지우기',
    wpEmpty: '아직 사진이 없어요. 사진을 추가하면 레벨마다 배경으로 나와요.',
    wpPrivacy: '사진은 이 기기에만 저장되고, 이 게임의 배경으로만 사용됩니다.',
    done: '완료',
    promptNoWp: '레벨 배경이 아직 없어요. 배경 사진을 설정할까요?',
    setWallpapers: '배경 설정하기',
    startWithoutWp: '그냥 시작',
    hudLevelTarget: (lv, t) => `레벨 ${lv} / ${t}`,
    hudLevelEndless: (lv) => `레벨 ${lv}`,
    missedTarget: (lv, t) => `목표 미달성 — 레벨 ${lv} / ${t}`,
    statDist: '거리',
    statCoins: '코인',
    statCombo: '최고 콤보',
    statTurbo: '터보 횟수',
    statLevel: '레벨',
    statBest: '최고 기록',
    ranks: ['★ 워밍업 완료! ★', '★ 멋진 질주! ★', '★ 너무 대단해 ★', '★ 전설의 러너! ★']
  },
  en: {
    bestLabel: 'BEST',
    changeFace: 'Change face',
    resetFace: 'Reset to original face',
    facePrivacy: 'Your photo stays on this device and is only used in this game.',
    namePlaceholder: 'Name (e.g. Joshua)',
    step1: 'Tap to jump',
    step2: 'Tap again mid-air',
    step3: 'Grab coins & stars',
    coinName: 'Coin',
    starName: 'Star',
    clearName: 'Clear',
    crashName: 'Crash',
    gameOverShort: 'GAME OVER',
    turboLine: '⚡ TURBO Smash (+200)! Fast-fall Stomp (+300)! Full gauge = double points!',
    targetLabel: 'Target level',
    endless: 'Endless',
    descEndless: 'LEVEL rises by 1 every 15 seconds, with no maximum.',
    descTarget: 'The run ends when you reach your target level. (Level up every 15s)',
    changeWallpapers: 'Change wallpapers',
    wallpapersCount: (n) => `${n} wallpaper${n > 1 ? 's' : ''}`,
    play: 'PLAY',
    jumpBtn: 'JUMP',
    fastFallBtn: 'DIVE',
    quickGo: 'GO!',
    challengeLabel: (who, beat) => `🎯 Chase ${who} · ${beat}`,
    challengeWin: (who) => `👑 Beat ${who}'s record!`,
    challengeCopy: 'Challenge Link',
    challengeCopied: '⚔️ Challenge link copied!',
    scoreCard: 'Score Card',
    cardGameOver: 'GAME OVER',
    cardTargetClear: 'TARGET CLEAR!',
    cardScoreLabel: 'FINAL SCORE',
    cardLevel: 'LEVEL',
    cardCombo: 'BEST COMBO',
    cardNearMiss: 'NEAR MISS',
    cardTauntOver: '😎 Just warming up! Think you can beat me?',
    cardTauntClear: '🔥 Flawless clear! Who dares to challenge me? 🔥',
    scoreShareCta: 'Think you can beat me? 😎',
    magnetPop: '🧲 MAGNET 6s!',
    shieldPop: '🛡️ SHIELD ON!',
    shieldBreakPop: '🛡️ SHIELD BLOCK!',
    boostPop: '⚡ BOOST!',
    freezePop: '❄️ FREEZE!',
    bombPop: '💣 BOOM! +400',
    heartPop: '💖 +1 HEART!',
    heartFullPop: '💖 +250',
    zombieWarnText: '⚠️ ZOMBIE!',
    zombieCaught: 'Caught by zombies!',
    reviveBtn: '💖 Revive',
    reviveUsed: '💖 Revive used',
    revivePop: '💖 REVIVED!',
    resumeBtn: (lv, score) => `▶ RESUME (LV ${lv} · ${score.toLocaleString()})`,
    resumeRestored: '▶ Back in the run!',
    tapToJump: 'Tap to jump',
    pauseTitle: 'PAUSE',
    resume: 'RESUME',
    restart: 'RESTART',
    home: 'Home',
    soundOn: '🔊 Sound ON',
    soundOff: '🔇 Muted',
    wipeout: 'WIPEOUT!',
    newBest: '★ NEW BEST! ★',
    runAgain: 'RUN AGAIN',
    targetReachedTitle: '★ Target reached! ★',
    targetReachedPill: 'Target reached ✓',
    hypeBanner: '🔥 WOOHOO!! JOSHUA IS UNSTOPPABLE!! 🔥',
    changeTarget: 'Change target',
    wpModalTitle: 'Customize Background Images',
    wpModalMain: 'You can customize the background image shown for each level as you play.',
    wpModalAux: "The number of photos doesn't need to match the target level. They change in order each level, and repeat from the first one when they run out.",
    addPhotos: 'Add photos',
    removeAll: 'Remove all',
    wpEmpty: 'No photos yet. Add photos to show them as backgrounds each level.',
    wpPrivacy: 'Your photos stay on this device and are only used as backgrounds in this game.',
    done: 'Done',
    promptNoWp: 'No level wallpapers set yet. Set wallpapers first?',
    setWallpapers: 'Set wallpapers',
    startWithoutWp: 'Start without wallpapers',
    hudLevelTarget: (lv, t) => `LV ${lv} / ${t}`,
    hudLevelEndless: (lv) => `LV ${lv}`,
    missedTarget: (lv, t) => `Target missed — Level ${lv} / ${t}`,
    statDist: 'DISTANCE',
    statCoins: 'COINS',
    statCombo: 'BEST COMBO',
    statTurbo: 'TURBO',
    statLevel: 'LEVEL',
    statBest: 'BEST',
    ranks: ['★ GOOD START! ★', '★ NICE RUN! ★', '★ SO AWESOME! ★', '★ LEGENDARY! ★']
  }
};

// ================= GAME STATE =================
const GameState = {
  screen: 'start', // 'start' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'success'
  lang: 'ko',
  targetLevel: 3, // 3 | 5 | 10 | 15 | 20 | 'endless'
  level: 1,
  elapsedActive: 0,
  score: 0,
  coins: 0,
  stars: 0,
  bestCombo: 1,
  combo: 1,
  hearts: 3,
  maxHearts: 3,
  nearMissCount: 0,
  stompCount: 0,
  smashCount: 0,
  goldRushCount: 0,
  goldRushActive: false,
  biome: 'dawn',
  // 4.0 — 5-level view cycles + environments + weather + Z-axis lane
  viewMode: '2d',    // '2d' | 'z3d'
  biomeEnv: 'day',   // 'day' | 'night' | 'desert' | 'winter'
  weatherType: 'clear', // 'clear' | 'rain' | 'hail' | 'snow'
  lane: 1,           // 0 = left, 1 = center, 2 = right (z3d)
  laneX: 1,
  challengeActive: false,
  challengeBeat: 0,
  challengeWho: '',
  challengeBroken: false,
  shieldActive: false,
  magnetTimer: 0,
  zombieDistance: 100,
  reviveUsed: false,
  gameOverReason: 'crash', // 'crash' | 'zombie'
  lastRun: null,
  turbo: 0,
  turboActive: false,
  turboTimer: 0,
  turboCount: 0,
  distance: 0,
  best: 0,
  muted: false,
  faceImage: DEFAULT_FACE,
  runnerName: 'Joshua',
  wallpapers: []
};

// ================= GAME CONSTANTS (physics · gold rush · object pools) =================
const RUNNER_W = 38.4;
const RUNNER_H = 50.4;
const GRAVITY = 2150;
const JUMP_VEL = 730;
const DOUBLE_JUMP_VEL = 660;

const GOLD_RUSH_START = 10.5;
const GOLD_RUSH_DURATION = 4.5;

// Sized from real play peaks (portrait 390×844 and landscape 844×390 dense token waves)
// so pools never exhaust during normal play; acquire* still expands safely if ever needed.
const POOL_SIZES = { coin: 96, star: 40, obsPerKind: 4, powerupPerKind: 3, spark: 96, pop: 32 };
const FX_TIMING = { pop: 620, popRelease: 630, spark: 380, sparkRelease: 390 };
const OBS_DEFS = {
  squirrel: { cls: 'obs-squirrel', w: 34, h: 28, html: '<div class="sq-tail"></div><div class="sq-ear"></div><div class="sq-body"></div><div class="sq-eye"></div>' },
  cone: { cls: 'obs-cone', w: 26, h: 34, html: '<div class="cone-body"></div><div class="cone-outline"></div>' },
  crate: { cls: 'obs-crate', w: 34, h: 34, html: '' },
  tallCrate: { cls: 'obs-tall-crate', w: 34, h: 54, html: '' },
  barrier: { cls: 'obs-barrier', w: 44, h: 36, html: '<div class="bar-leg1"></div><div class="bar-leg2"></div><div class="bar-top"></div>' },
  bomb: { cls: 'obs-bomb', w: 32, h: 34, html: '<div class="bomb-spark"></div><div class="bomb-ball"></div>' },
  drone: { cls: 'obs-drone', w: 38, h: 26, html: '<div class="dr-body"></div><div class="dr-eye"></div><div class="dr-rotor l"></div><div class="dr-rotor r"></div>' },
  bird: { cls: 'obs-bird', w: 36, h: 24, html: '<div class="bd-wing"></div><div class="bd-body"></div><div class="bd-beak"></div><div class="bd-eye"></div>' },
  // 3.0 — front zombie (walker): ground/low obstacle, stomp (+350) or smash
  walker: { cls: 'obs-walker', w: 30, h: 36, html: '<div class="wk-head"></div><div class="wk-eye"></div><div class="wk-mouth"></div><div class="wk-body"></div><div class="wk-arm l"></div><div class="wk-arm r"></div>' }
};
const POWERUP_DEFS = {
  magnet: { cls: 'pu-magnet', emoji: '🧲', w: 32, h: 32 },
  shield: { cls: 'pu-shield', emoji: '🛡️', w: 32, h: 32 },
  boost: { cls: 'pu-boost', emoji: '⚡', w: 32, h: 32 },
  freeze: { cls: 'pu-freeze', emoji: '❄️', w: 32, h: 32 },
  bomb: { cls: 'pu-bomb', emoji: '💣', w: 32, h: 32 },
  heart: { cls: 'pu-heart', emoji: '💖', w: 32, h: 32 }
};
const ZOMBIE_CHASER_COUNT = 4;
