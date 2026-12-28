// ===== Joshua Run · jr-boot.js — EVENT WIRING · BOOT entry point =====
'use strict';

// ================= EVENT WIRING =================
function bindEvents() {
  // Language toggle
  $('btn-lang-ko').onclick = () => { SFX.click(); setLang('ko'); };
  $('btn-lang-en').onclick = () => { SFX.click(); setLang('en'); };

  // Face change & reset
  $('btn-change-face').onclick = () => {
    SFX.click();
    $('input-face-file').click();
  };
  $('input-face-file').onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressFaceImage(file);
      GameState.faceImage = dataUrl;
      localStorage.setItem(STORAGE.FACE, dataUrl);
      applyFaceUI();
    } catch {
      // keep existing face quietly
    }
  };
  $('btn-reset-face').onclick = () => {
    SFX.click();
    GameState.faceImage = DEFAULT_FACE;
    GameState.runnerName = 'Joshua';
    localStorage.removeItem(STORAGE.FACE);
    localStorage.removeItem(STORAGE.RUNNER_NAME);
    applyFaceUI();
    applyRunnerNameUI();
  };

  $('input-runner-name').addEventListener('input', (e) => {
    const val = e.target.value.trim();
    GameState.runnerName = val || 'Joshua';
    if (val) {
      localStorage.setItem(STORAGE.RUNNER_NAME, val);
    } else {
      localStorage.removeItem(STORAGE.RUNNER_NAME);
    }
    applyRunnerNameUI();
  });

  // Target level pills: tap selects, saves, highlights ONLY that pill, and opens wallpaper modal
  document.querySelectorAll('.target-pill').forEach((btn) => {
    btn.onclick = () => {
      SFX.click();
      const raw = btn.getAttribute('data-target');
      GameState.targetLevel = raw === 'endless' ? 'endless' : parseInt(raw, 10);
      localStorage.setItem(STORAGE.TARGET, raw);
      applyTargetUI();
      wallpaperModal.classList.add('active');
    };
  });

  // Wallpaper modal controls
  $('btn-open-wallpapers').onclick = () => {
    SFX.click();
    wallpaperModal.classList.add('active');
  };
  const closeWpModal = () => {
    SFX.click();
    wallpaperModal.classList.remove('active');
  };
  $('btn-wp-done').onclick = closeWpModal;
  $('btn-wp-close-x').onclick = closeWpModal;
  wallpaperModal.onclick = (e) => { if (e.target === wallpaperModal) closeWpModal(); };

  $('btn-wp-add').onclick = () => {
    SFX.click();
    $('input-wp-files').click();
  };
  $('input-wp-files').onchange = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    for (const f of files) {
      try {
        const dataUrl = await compressWallpaperImage(f);
        GameState.wallpapers.push(dataUrl);
      } catch {
        // skip invalid image
      }
    }
    saveWallpapers();
  };
  $('btn-wp-remove-all').onclick = () => {
    SFX.click();
    GameState.wallpapers = [];
    saveWallpapers();
  };

  // Start button (ask-once if 0 wallpapers)
  $('btn-start-play').onclick = () => {
    SFX.click();
    ensureAudio();
    if (GameState.wallpapers.length > 0) {
      startRun();
    } else {
      promptWpModal.classList.add('active');
    }
  };
  $('btn-prompt-set').onclick = () => {
    SFX.click();
    promptWpModal.classList.remove('active');
    wallpaperModal.classList.add('active');
  };
  $('btn-prompt-go').onclick = () => {
    SFX.click();
    promptWpModal.classList.remove('active');
    startRun();
  };
  const closePromptWp = () => {
    SFX.click();
    promptWpModal.classList.remove('active');
  };
  $('btn-prompt-close-x').onclick = closePromptWp;
  promptWpModal.onclick = (e) => { if (e.target === promptWpModal) closePromptWp(); };

  // Jump pad visual effect (fluorescent glow + 2 concentric ripples)
  function triggerJumpPadEffect() {
    const pad = $('btn-jump-pad');
    const wrap = $('jump-pad-wrap');
    if (!pad || !wrap) return;
    pad.classList.remove('glow');
    void pad.offsetWidth;
    pad.classList.add('glow');
    setTimeout(() => pad.classList.remove('glow'), 180);

    const ripples = [$('jump-ripple-1'), $('jump-ripple-2')];
    ripples.forEach((r) => {
      if (!r) return;
      r.style.animation = 'none';
      r.style.opacity = '0';
    });
    void wrap.offsetWidth;
    ripples.forEach((r) => {
      if (!r) return;
      r.style.animation = '';
      r.style.opacity = '';
    });
  }

  $('btn-jump-pad').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    triggerJumpPadEffect();
    jumpAction();
  });

  // Play stage tap / pointerdown for instant jump + swipe-down fast fall (2D)
  // In 3D Z-run: left/right swipe steers lanes, a quick tap jumps
  stageEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    if (GameState.screen === 'playing') {
      swipeStart = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false };
    }
    if (GameState.viewMode === 'z3d') return;
    jumpAction();
  });
  window.addEventListener('pointermove', (e) => {
    if (!swipeStart || e.pointerId !== swipeStart.id) return;
    if (GameState.screen !== 'playing') { swipeStart = null; return; }
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    if (GameState.viewMode === 'z3d') {
      if (!swipeStart.moved && Math.abs(dx) > 22 && Math.abs(dx) > Math.abs(dy) * 1.1 && performance.now() - swipeStart.t < 600) {
        swipeStart.moved = true;
        changeLane(dx > 0 ? 1 : -1);
      }
      return;
    }
    if (dy > 34 && dy > Math.abs(dx) * 1.2 && performance.now() - swipeStart.t < 700) {
      swipeStart = null;
      if (runnerY > 1) fastFallAction();
    }
  });
  const clearSwipe = () => { swipeStart = null; };
  const endSwipeTap = (e) => {
    if (swipeStart && GameState.viewMode === 'z3d' && GameState.screen === 'playing' && e && typeof e.clientX === 'number') {
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      if (!swipeStart.moved && Math.abs(dx) < 16 && Math.abs(dy) < 16 && performance.now() - swipeStart.t < 420) {
        jumpAction();
        if (btnZJump) {
          btnZJump.classList.remove('glow');
          void btnZJump.offsetWidth;
          btnZJump.classList.add('glow');
          setTimeout(() => btnZJump.classList.remove('glow'), 150);
        }
      }
    }
    swipeStart = null;
  };
  window.addEventListener('pointerup', endSwipeTap);
  window.addEventListener('pointercancel', clearSwipe);

  // 4.0 — Z-run touch controls: ◀ / ▲ 점프 / ▶
  if (btnZLeft) btnZLeft.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); changeLane(-1); });
  if (btnZRight) btnZRight.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); changeLane(1); });
  if (btnZJump) btnZJump.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (GameState.screen !== 'playing') return;
    jumpAction();
    btnZJump.classList.remove('glow');
    void btnZJump.offsetWidth;
    btnZJump.classList.add('glow');
    setTimeout(() => btnZJump.classList.remove('glow'), 150);
  });

  // Left-bottom fast fall button
  $('btn-fastfall').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    fastFallAction();
  });

  // Pause & Mute
  function togglePause() {
    if (GameState.screen === 'playing') {
      if (rafId) cancelAnimationFrame(rafId);
      showScreen('paused');
      saveActiveRun();
    } else if (GameState.screen === 'paused') {
      showScreen('playing');
      lastTime = performance.now();
      rafId = requestAnimationFrame(gameLoop);
    }
  }
  function toggleMute() {
    GameState.muted = !GameState.muted;
    localStorage.setItem(STORAGE.MUTED, String(GameState.muted));
    applyLang();
    if (!GameState.muted) { ensureAudio(); SFX.click(); }
    syncBgm();
  }
  $('btn-pause').onclick = () => { SFX.click(); togglePause(); };
  $('btn-resume').onclick = () => { SFX.click(); togglePause(); };
  $('btn-mute-toggle').onclick = toggleMute;
  $('btn-pause-restart').onclick = () => { SFX.click(); startRun(); };
  const goHome = () => {
    SFX.click();
    // Leaving an active run mid-way: keep it resumable from the start screen
    if (GameState.screen === 'playing' || GameState.screen === 'paused') saveActiveRun();
    if (rafId) cancelAnimationFrame(rafId);
    if (countdownTimerId) { clearInterval(countdownTimerId); clearTimeout(countdownTimerId); countdownTimerId = null; }
    endGoldRush();
    countdownOverlay.classList.remove('active');
    showScreen('start');
    updateStageWallpaper(1, true);
    setBiome(1);
    // 4.0 — leaving to home resets the view/environment/weather
    if (viewShiftBanner) viewShiftBanner.classList.remove('active');
    if (viewShiftFlash) viewShiftFlash.classList.remove('on');
    if (stageEl) stageEl.classList.remove('view-shift-zoom');
    applyViewMode('2d', { clear: true, resetTimers: false, invuln: 0 });
    applyEnvWeather(envForLevel(1), weatherForLevel(1));
    // Phase 1 preview (?view=z3d) leaves the in-memory target override when going home
    if (typeof z3dPreviewActive !== 'undefined' && z3dPreviewActive) {
      z3dPreviewActive = false;
      GameState.targetLevel = z3dPreviewPrevTarget;
      applyTargetUI();
    }
    clearZCanvas();
    applyLang();
    refreshResumeUI();
  };
  $('btn-pause-home').onclick = goHome;
  // 3.0 — Start-screen resume button
  if (btnResume) {
    btnResume.onclick = () => {
      SFX.click();
      ensureAudio();
      const saved = readSavedRun();
      if (!saved) { refreshResumeUI(); return; }
      startResume(saved);
    };
  }
  // 3.0 — Game Over revive button
  if (btnGoRevive) btnGoRevive.onclick = () => { reviveRun(); };
  // 3.0 — Auto-save on tab hide / page leave
  const onAutoSaveLeave = () => {
    if (GameState.screen === 'playing' || GameState.screen === 'paused') saveActiveRun();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') onAutoSaveLeave();
  });
  window.addEventListener('pagehide', onAutoSaveLeave);
  window.addEventListener('beforeunload', onAutoSaveLeave);
  // Step 4 — 0.5s instant restart from game over / success
  $('btn-go-again').onclick = () => { SFX.click(); startRun(true); };
  $('btn-go-home').onclick = goHome;
  $('btn-go-card').onclick = () => { shareScoreCard(); };
  $('btn-go-challenge').onclick = () => { copyChallengeLink(); };
  $('btn-suc-again').onclick = () => { SFX.click(); startRun(true); };
  $('btn-suc-home').onclick = goHome;
  $('btn-suc-card').onclick = () => { shareScoreCard(); };
  $('btn-suc-challenge').onclick = () => { copyChallengeLink(); };

  // Keyboard controls (Space, P, M, ArrowDown)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      if (GameState.screen === 'playing') {
        e.preventDefault();
        triggerJumpPadEffect();
        jumpAction();
      }
    } else if (e.code === 'ArrowDown' || e.key === 'ArrowDown') {
      if (GameState.screen === 'playing') {
        e.preventDefault();
        fastFallAction();
      }
    } else if (e.code === 'ArrowLeft' || e.key === 'ArrowLeft' || e.code === 'KeyA' || e.key === 'a' || e.key === 'A') {
      if (GameState.screen === 'playing' && GameState.viewMode === 'z3d') {
        e.preventDefault();
        changeLane(-1);
      }
    } else if (e.code === 'ArrowRight' || e.key === 'ArrowRight' || e.code === 'KeyD' || e.key === 'd' || e.key === 'D') {
      if (GameState.screen === 'playing' && GameState.viewMode === 'z3d') {
        e.preventDefault();
        changeLane(1);
      }
    } else if (e.key === 'p' || e.key === 'P') {
      if (GameState.screen === 'playing' || GameState.screen === 'paused') {
        togglePause();
      }
    } else if (e.key === 'm' || e.key === 'M') {
      toggleMute();
    }
  });
}

// ================= BOOT =================
initStageMetricsSync();
initPools();
initZombieChasers();
initStars();
loadSavedState();
applyFaceUI();
applyTargetUI();
applyLang();
resetZombies();
setBiome(1);
initZRunSystem();
updateHudHearts();
updateShieldUI();
updateRunnerVisuals();
bindEvents();
refreshResumeUI();
// Phase 1 preview shortcut (?view=z3d[&env=...]) — no-op without the query
startZ3dPreview();
