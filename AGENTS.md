# AGENTS.md — Joshua Run 정본 지침서

> 최종 확인: 2026-12-29 (KST) · 대상 저장소: `GithubJoshuaPark/JoshuaRun` (`main`, GitHub Pages 루트 배포) · 로컬 폴더 `JoshuaRun/`
> 2026-12-21 PR #1(`dev` → `main`): 단일 `index.html`을 `index.html`(마크업) + `css/joshua-run.css` + `js/` 6모듈로 분리했다. 코드·CSS 내용은 분리 전과 동일하다.
> 2026-12-28 Phase 1(`dev` → `main` PR #2): 3D Z런 렌더러에 **Three.js WebGL 코어**(`js/jr-zrun-three.js`, 로컬 `js/vendor/three.module.min.js` + `three.core.min.js` · r185) · ① 프로시저럴 노이즈 · ② Sobel 노멀 맵 · ③ 러프니스 맵을 추가했다. 기존 클래식 `<script defer>` 6줄 순서·내용은 그대로이고, `importmap` + `type="module"`은 그 아래에 붙는다. WebGL 실패/컨텍스트 손실 시 기존 `#zrun-canvas`(Canvas 2D)로 자동 폴백한다.
> 2026-12-28 Phase 2(`dev` → `main` PR #3): 같은 모듈에 **동글동글 큐트 비닐 토이 3D 리모델링**(러너·코인·별·파워업 6종·장애물 9종·소나무/바위/가로등/선인장) + **④ AO 접지 음영 · ⑤ PMREM 절차적 HDRI 환경맵 · ⑥ PCFSoftShadowMap 소프트 섀도우(1024²·radius 4) · ⑧ 눈 SSS(wrap+rim 서브서피스 텐트)**를 추가했다. 클래식 6파일·DOM·게임 로직·2D 모드는 변경 없음(어댑터 버전 `phase2-1.0`).
> 2026-12-28 Phase 3(`dev` → `main` PR #4): 같은 모듈에 **⑦ 플래너 리플렉션**(도로 평면 y=0 반전 `mirrorCamera` → 256² `WebGLRenderTarget` · Fresnel + 러프니스 역수 얼음 마스크 `ShaderMaterial` 오버레이) · **⑨ 환경별 3D 파티클**(눈보라 300·모래 먼지 280·반딧불 240·꽃가루 220 + 48개 발밑/착지 스플래시 풀) · **⑩ 볼류메트릭 라이트**(가산 `ShaderMaterial` 빛줄기 6개 + 야간 가로등 후광 콘 3개)를 추가했다. 클래식 6파일·`index.html`·CSS·DOM·2D 모드 무변경(어댑터 버전 `phase3-1.0`).
> 2026-12-29 Phase 4(`dev` → `main` PR #5, **3D 효과 12종 12/12 완성**): 같은 모듈에 **⑪ 속도 연동 모션 블러**(중앙 소실점 기준 7-tap 방사형 블러 + 내부 안전 반경 마스크 + 부스트 스피드라인 림) · **⑫ 시네마틱 컬러 그레이드**(노출 + ACES Filmic 톤매핑 + S-커브 대비 + 채도 + 환경별 LUT 분할 틴트 + 비녜트)를 **단일 통합 후처리 패스**(오프스크린 `WebGLRenderTarget` → 풀스크린 쿼드 `OrthographicCamera` + `ShaderMaterial`)로 추가했다. 클래식 6파일·`index.html`·CSS·DOM·2D 모드·자동 폴백 무변경(어댑터 버전 `phase4-1.0`).
> 2026-12-29 Phase 5(`dev` → `main` PR #6, **side3d-1.0 · 좌>>우 횡스크롤 풀 3D**): `WebGLRenderer({ alpha: true })` 투명 배경 위에 **2D 사이드 스크롤(`viewMode==='2d'`, Lv.1~5 등)을 3D로 합성**한다 — 사용자 배경 사진(`#wp-layer-a/b`)은 그대로 보이고, 그 위에 같은 부팅 풀의 비닐 토이(러너·코인·별·파워업·장애물 9종·좀비) + 3D 잔디/러닝 패스 트랙(측면 베벨·PBR 노멀/러프니스) + 소프트 섀도우(PBR 1024²·radius 4 + 접지 AO) + 은은한 보케 파티클·빛줄기가 합성된다. 물리·판정·HUD·2D 폴백·`z3d` 파이프라인은 무변경(어댑터 `phase4-1.0` 유지 + `sideVersion: 'side3d-1.0'`).
> 이 문서는 **사실의 정본(아키텍처 · 게임 상수·오브젝트 풀 · 2D↔3D · DOM · 저장소 키 · 명령)**이다.
> "반드시 지킬 규칙"은 `.agents/rules/`, "단계별 실행 레시피"는 `.agents/skills/`에 있다. 같은 내용을 여기에 복붙하지 않는다.

## 0. 읽는 순서 (처음 이 저장소를 연 에이전트)

1. 이 문서 전체.
2. `.agents/rules/00-design-ui.md` — UI·디자인·게임 화면 불변식(2026-12-19 전역 원칙 포함).
3. `.agents/rules/01-deploy-and-verify.md` — 배포·검증 절대 규칙(소유자 메뉴 금지 포함).
4. 작업별 스킬:
   - 게임 튜닝·스폰·풀링·2D↔3D·환경/날씨를 고친다 → `.agents/skills/game-tuning-and-pooling/SKILL.md`
   - 화면·배포를 확인한다 → `.agents/skills/verify-mobile-390/SKILL.md`
5. `CLAUDE.md`는 이 문서로 안내하는 연결 문서다.

---

## 1. 프로젝트 개요 & 현재 상태 (2.0 → 3.0 → 4.0 리부트 반영)

| 항목 | 값 |
|---|---|
| 이름 | 《Joshua Run》 (`JOSHUA RUN`) |
| 식별자 키 | `[PKL:PRJ:joshua-run]` |
| 라이브 URL | https://githubjoshuapark.github.io/JoshuaRun/ |
| 저장소 | `GithubJoshuaPark/JoshuaRun` (`main`) |
| 장르 | 얼굴 커스텀 엔드리스 러너. 2D 사이드 러너 ↔ **3D Z축 레이싱** 시점 전환, 좀비 추격, 파워업 6종, 이어하기, 환경 4종·날씨 4종 |
| 타깃 | 모바일 세로 `390×844` 우선 + 가로 `844×390`(`@media (max-height: 500px) and (orientation: landscape), (max-height: 460px)`), 데스크톱 반응형. `manifest.orientation = portrait` |
| 기술 스택 | **정적 HTML + CSS + Vanilla JS 6모듈 + Three.js 로컬 ES 모듈(Phase 1+2+3+4+5)** — `index.html`(마크업만, 약 367줄 · 20 KB) + `css/joshua-run.css`(약 2,831줄 · 80 KB, 분리 전 `<style>` 그대로) + `js/` 클래식 6파일(약 5,267줄 · 183 KB): `jr-config-i18n.js` · `jr-audio.js` · `jr-dom-ui.js` · `jr-zrun-weather.js` · `jr-engine.js` · `jr-boot.js` + Phase 1+2+3+4+5 ES 모듈 `js/jr-zrun-three.js`(약 4,763줄 · 214 KB) + `js/vendor/three.module.min.js`(365,552 B) · `three.core.min.js`(385,390 B) · `LICENSE`(1,081 B, 합계 **752,023 B**, three r185.0 — min 빌드를 제공하는 최신 안정판). `<script defer>` 클래식 스크립트 6개가 하나의 전역 스코프를 공유한다(로드 순서 고정). 프레임워크·번들러·빌드·외부 오디오 파일 0, CDN 의존 0 |
| Service Worker | **없음** (`sw.js` 없음 — 오프라인 캐시 없음. docs의 한계 항목이 아직 유효) |
| 사운드 | Web Audio API 실시간 합성(오실레이터 + 게인). 파일 0개. iOS Safari `AudioContext.resume()` 재시도 포함 |
| 그래픽 | CSS/DOM 벡터 스티커 + `<canvas>` 3개(`#zrun-canvas` Canvas 2D 3D Z축 레이싱(폴백 포함), `#zrun-gl-canvas` Three.js WebGL PBR + 큐트 토이/AO/HDRI/소프트섀도우/SSS/리플렉션/파티클/볼류메트릭 + 모션 블러·컬러 그레이드 후처리(Phase 1+2+3+4, 12/12) **및 Phase 5 side3d-1.0 투명 배경 횡스크롤 3D**(같은 캔버스, `viewMode==='2d'`), `#weather-canvas` 날씨 파티클). WebGL이 활성일 때만 `#zrun-gl-canvas`가 표시되고 `#zrun-canvas`·평면 2D DOM(`.runner`·`.ground-fill`·`.obs` 등)이 숨는다 |
| 기본 얼굴 | `assets/joshua-face.webp` (WebP 360×348 RGBA 컷아웃, `DEFAULT_FACE = './assets/joshua-face.webp'`) |
| 개인정보 | 업로드한 얼굴·배경 사진은 서버로 전송하지 않고 `localStorage`에만 저장(화면 문구로 안내) |
| 문서 | `docs/ARCHITECTURE_AND_UPGRADE.md`·`docs/COMMIT_HISTORY.md`는 **2026-12-11 1.0 시점 스냅샷**이다(현재 코드와 다름). 사실은 이 `AGENTS.md`와 실제 `index.html`·`css/`·`js/`가 정본 |

### 1.1 게임 흐름 요약

- **시작 화면(`#start-screen`)**: 상단 언어(`한`/`En`) · 최고 기록 · 타이틀 · 얼굴(바꾸기/되돌리기) · 러너 이름 · 목표 레벨 알약(`3 / 5 / 10 / 15 / 20 / 끝없이`) · 배경(월페이퍼) · 이어하기(`#btn-jr-resume`) · 시작(`#btn-start-play`).
- **플레이 화면(`#play-screen`)**: HUD(점수·하트 3·레벨·일시정지), 챌린지 바, 터보 게이지, 2D 무대(`#stage`: 러너·`#entities-layer`·점프 패드·빠른 낙하) 또는 3D 무대(캔버스 + 좌/점프/우 `#zrun-controls`), 환경/날씨 오버레이, 골드 러시, 좀비 경고(`#zombie-warning`).
- **오버레이**: 카운트다운(`#countdown-overlay`) · 일시정지(`#pause-overlay`) · 게임오버(`#gameover-overlay`: 부활 1회 `#btn-go-revive`, 다시 하기, 도전장, 카드 공유, 홈) · 목표 달성(`#success-overlay`: 우쭈쭈 축하·통계·다시/도전장/카드/홈).
- **모달**: 월페이퍼 관리(`#wallpaper-modal`), 월페이퍼 권유(`#prompt-wp-modal`), 토스트(`#jr-toast`), 컨펀티(`#confetti-layer`).

### 1.2 버전별 핵심 변화(코드 주석 기준)

- **2.0 리부트**: 고정 DOM 오브젝트 풀링(플레이 중 `createElement` 0건), `ResizeObserver` 치수 캐시, `translate3d` 이동, 월페이퍼/터보/골드 러시 등.
- **3.0**: 좀비 추격(뒤 4마리 `zombie-chaser` + 앞 워커 장애물), 하트 3, 파워업 6종(magnet·shield·boost·freeze·bomb·heart), 게임오버 부활(런당 1회), 자동 저장·이어하기(`jr_resume_v1`), 도전장 링크.
- **4.0**: 5레벨 주기 **2D ↔ 3D Z축 레이싱** 시점 전환(목표 레벨 10 이상 또는 끝없이에서 활성), 환경 4종·날씨 4종, 바이옴 4종, 레인(0/1/2) 이동, 3D 캔버스 렌더링.
- **Phase 5 (`side3d-1.0`)**: 좌>>우 횡스크롤(`viewMode==='2d'`)도 **투명 배경 Three.js WebGL 3D**로 렌더 — 사용자 배경 사진 위에 3D 트랙·비닐 토이·소프트 섀도우·파티클/빛줄기를 합성(WebGL 불가·실패 시 기존 flat DOM 2D 자동 폴백).

---

## 2. 파일 구조

```text
JoshuaRun/                          (저장소 루트 = 로컬 폴더 JoshuaRun/)
├── AGENTS.md                       # (이 문서) 정본 지침서
├── CLAUDE.md                       # AGENTS.md 연결 문서
├── LICENSE                         # MIT (Copyright (c) 2026 Joshua Park) — 유지
├── README.md                       # 프로젝트 소개 (1.0 시점 서술 포함 — 상단 안내와 AGENTS.md가 최신)
├── index.html                      # ★ 마크업만 (약 367줄 · 20 KB). <head>에서 CSS 1개 + JS 6개를 순서대로 로드
├── css/
│   └── joshua-run.css              # 스타일 전체 (약 2,831줄 · 80 KB). 분리 전 인라인 <style>과 바이트 동일
├── js/                             # 클래식 스크립트 6개(각 파일 'use strict';) — 전역 스코프 공유, <head>의 <script defer> 순서대로 실행
│   ├── jr-config-i18n.js           # ① STORAGE 키 8종 · DEFAULT_FACE · I18N · GameState · 핵심 게임 상수(물리·골드러시·풀 정의)
│   ├── jr-audio.js                 # ② Web Audio SFX · 64스텝 BGM · iOS Safari AudioContext 언락
│   ├── jr-dom-ui.js                # ③ DOM refs · initStars/loadSavedState · UI sync · biome · challenge · 이미지 압축 · 월페이퍼 모달 · 1080×1350 점수 카드
│   ├── jr-zrun-weather.js          # ④ 4.0 5레벨 2D↔3D Z축 레이싱 캔버스 · 환경 4종·날씨 파티클 엔진 · renderZ3d()에서 JoshuaRunGL.renderFrame() 호출 · ?view=z3d 미리보기 · window.__jrState 진단 스냅샷
│   ├── jr-engine.js                # ⑤ 물리·러너 · 322노드 고정 풀링(initPools/initZombieChasers) · 좀비 추격 · stomp/smash · 게임 라이프사이클 · jr_resume_v1 자동 저장/이어하기
│   ├── jr-boot.js                  # ⑥ EVENT WIRING(bindEvents) + BOOT 진입점(마지막에 부팅 호출 · startZ3dPreview())
│   ├── jr-zrun-three.js            # ★ Phase 1+2+3+4 ES 모듈(importmap "three") — window.JoshuaRunGL 어댑터 · Three.js WebGL 씬 · ①②③ PBR · 큐트 토이 · ④AO ⑤HDRI ⑥소프트섀도우 ⑧눈SSS · ⑦리플렉션 ⑨파티클 ⑩볼류메트릭 · ⑪모션블러 ⑫컬러그레이드 · Phase 5 side3d-1.0 투명 배경 횡스크롤 3D · 폴백
│   └── vendor/
│       ├── three.module.min.js     # three r185.0 build/three.module.min.js (365,552 B) — 로컬 정적 모듈(CDN 0)
│       ├── three.core.min.js       # three r185.0 build/three.core.min.js (385,390 B) — three.module.min.js가 상대 import
│       └── LICENSE                 # three.js MIT 라이선스 (1,081 B)
├── manifest.webmanifest            # name "JOSHUA RUN", start_url "./index.html", orientation portrait, theme #2a1e5c
├── assets/
│   └── joshua-face.webp            # 기본 러너 얼굴 컷아웃 (360×348 RGBA)
├── og-image.png                    # 1200×630 OpenGraph/Twitter 카드
├── apple-touch-icon.png            # 180×180 iOS 아이콘
├── icon-192.png / icon-512.png     # PWA 아이콘 (any maskable)
├── favicon-32.png                  # 파비콘
├── docs/
│   ├── ARCHITECTURE_AND_UPGRADE.md # 2026-12-11 1.0 스냅샷 분석 (역사 기록)
│   └── COMMIT_HISTORY.md           # 2026-12-11 이전 커밋 이력 (역사 기록)
└── .agents/
    ├── rules/00-design-ui.md · 01-deploy-and-verify.md
    └── skills/verify-mobile-390/SKILL.md · game-tuning-and-pooling/SKILL.md
```

> `docs/` 두 문서는 저장소에 추적되지 않는다(로컬 전용). 업로드 대상은 루트 파일·`assets/`·`css/`·`js/`·`.agents/`다.

### 2.1 모듈 규약 (2026-12-21 분리 이후 · 2026-12-29 Phase 1+2+3+4 추가)

- **로드 순서 고정**: `js/jr-config-i18n.js` → `js/jr-audio.js` → `js/jr-dom-ui.js` → `js/jr-zrun-weather.js` → `js/jr-engine.js` → `js/jr-boot.js` (`index.html` `<head>`의 `<script defer>` 6줄). `defer`라 DOM 파싱 후 순서대로 실행된다. 이 6줄은 **순서·내용 무변경**이다.
- **Phase 1+2+3+4+5 ES 모듈(3D 전용)**: 그 아래 `<script type="importmap">{ "imports": { "three": "./js/vendor/three.module.min.js" } }</script>` + `<script type="module" src="js/jr-zrun-three.js"></script>`가 붙는다. `jr-zrun-three.js`는 `import * as THREE from 'three'`를 쓰고 `window.JoshuaRunGL`을 노출한다. 클래식 스크립트는 `window.JoshuaRunGL && ...isAvailable()` 가드로만 호출한다(모듈이 없거나 실패해도 2D로 동작 — `jr-zrun-weather.js`의 `renderZ3d()`·`renderSide3d()`·`onScreenChangeSide3d()`). 모듈은 전역 `GameState`·`entities`·`laneX`·`runnerY`·`runnerVy`·`bobPhase`·`zRoadDist`·`runnerFaceImg`·`stageMetrics`·`getRunnerX()`·`zPalette`·`invulnTimer`·`boostTimer`·`freezeTimer`·`zombieDistance` 등을 **읽기 전용**으로 참조한다. 클래식 6파일에 새 IIFE·`type="module"`을 만들지 않는다(Phase 1+2 모듈 1개만 예외).
- **전역 스코프 공유**: 각 클래식 JS는 IIFE 없이 파일 최상위 선언(`const`/`let`/`function`)을 그대로 두고, 파일 첫 줄에 `'use strict';`를 둔다. 최상위 `const`/`let`은 전역 렉시컬 환경을, `function` 선언은 `window` 속성을 공유하므로 어느 파일에서든 서로를 참조한다. **되돌리지 말 것**: 클래식 6파일에 새 IIFE·`type="module"`·중복 전역 이름 금지, 파일별 `'use strict';` 유지.
- **부팅 호출은 `jr-boot.js`에만**: 다른 모듈 최상위에서는 선언·리터럴 초기화만 한다(다른 모듈의 함수를 최상위 초기화에서 호출하지 않는다). `bindEvents()`와 부팅 호출 16줄이 `jr-boot.js` 끝에 있다.
- **상수 위치**: 물리·골드러시·풀 정의 상수(`RUNNER_W/H`, `GRAVITY`, `JUMP_VEL`, `DOUBLE_JUMP_VEL`, `GOLD_RUSH_START/DURATION`, `POOL_SIZES`, `FX_TIMING`, `OBS_DEFS`, `POWERUP_DEFS`, `ZOMBIE_CHASER_COUNT`)는 `jr-config-i18n.js`; `STREAK_PITCHES`·`BGM_*`는 `jr-audio.js`; `Z_*`·`ENV_CYCLE`·`WEATHER_CYCLE`·`WEATHER_MAX`·`SPLASH_MAX`·`ENV_PALETTES`는 `jr-zrun-weather.js`; `BIOMES`는 `jr-dom-ui.js`.
- **CSS**: `css/joshua-run.css` 한 파일. 캐스케이드 순서를 지키려고 분리 전 `<style>` 내용을 바이트 그대로 옮겼다 — 규칙 순서 변경·재정렬 금지.

---

## 3. 아키텍처 · 게임 상수 · 규약

### 3.1 최상위 상태 (`GameState`, `js/jr-config-i18n.js`)

| 필드 | 초기값 | 의미 / 허용 값 |
|---|---|---|
| `screen` | `'start'` | `'start' \| 'countdown' \| 'playing' \| 'paused' \| 'gameover' \| 'success'` |
| `lang` | `'ko'` | `'ko' \| 'en'` (URL `?lang=` → 저장값 → `ko` 순) |
| `targetLevel` | `3` | `3 \| 5 \| 10 \| 15 \| 20 \| 'endless'` (`#target-pills`) |
| `level` / `elapsedActive` | `1` / `0` | 레벨 = `1 + floor(경과초 / 15)` (카운트다운·일시정지 제외) |
| `score` / `coins` / `stars` | `0` | 점수·코인·별 |
| `combo` / `bestCombo` | `1` | 콤보 |
| `hearts` / `maxHearts` | `3` / `3` | 목숨 |
| `nearMissCount` / `stompCount` / `smashCount` | `0` | 니어미스·밟기·부수기 통계 |
| `goldRushActive` / `goldRushCount` | `false` / `0` | 골드 러시(레벨 중 1회, 시작 `GOLD_RUSH_START = 10.5`s, 지속 `GOLD_RUSH_DURATION = 4.5`s) |
| `biome` | `'dawn'` | `BIOMES = ['dawn','sunset','neon','cosmos']` → 레벨 1,2,3,4+ (`html[data-biome]`) |
| `viewMode` | `'2d'` | `'2d' \| 'z3d'` (`html[data-view]`, `.stage.mode-z3d`, `body.view-z3d`) |
| `biomeEnv` | `'day'` | `ENV_CYCLE = ['day','night','desert','winter']` (`html[data-env]`) — 레벨 `(level-1)%4` |
| `weatherType` | `'clear'` | `WEATHER_CYCLE = ['clear','rain','hail','snow']` (`html[data-weather]`) — 레벨 `(level-1)%4` |
| `lane` / `laneX` | `1` / `1` | 3D Z런 레인 `0=left, 1=center, 2=right` / 보간 위치 |
| `challengeActive` / `challengeBeat` / `challengeWho` / `challengeBroken` | `false` / `0` / `''` / `false` | 도전장 링크(`?beat=<점수>&who=<이름 ≤16자>`, `?lang=ko|en`) 대결 상태 |
| `shieldActive` / `magnetTimer` | `false` / `0` | 파워업 지속 |
| `zombieDistance` | `100` | 좀비와의 거리(0 = 잡힘 → `triggerGameOver('zombie')`). 회복/감소는 `updateZombieDistance` |
| `reviveUsed` | `false` | 부활 사용 여부(런당 1회) |
| `gameOverReason` | `'crash'` | `'crash' \| 'zombie'` |
| `turbo` / `turboActive` / `turboTimer` / `turboCount` | `0` / `false` / `0` / `0` | 터보 게이지·상태 |
| `distance` | `0` | 주행 거리 |
| `best` / `muted` / `faceImage` / `runnerName` / `wallpapers` | — | 저장값 복원 |

### 3.2 핵심 상수 (변경 시 이 표도 갱신)

| 상수 | 값 | 의미 |
|---|---|---|
| `GRAVITY` | `2150` | 중력(px/s²) |
| `JUMP_VEL` / `DOUBLE_JUMP_VEL` | `730` / `660` | 점프·더블 점프 초기 속도 |
| `RUNNER_W` / `RUNNER_H` | `38.4` / `50.4` | 러너 시각 크기(히트박스는 더 관대) |
| `POOL_SIZES` | `{coin:96, star:40, obsPerKind:4, powerupPerKind:3, spark:96, pop:32}` | 오브젝트 풀 크기 |
| `FX_TIMING` | `{pop:620, popRelease:630, spark:380, sparkRelease:390}` | 팝·스파크 이펙트 수명(ms) |
| `OBS_DEFS` | 9종: `squirrel`, `cone`, `crate`, `tallCrate`, `barrier`, `bomb`, `drone`, `bird`, `walker` | 장애물 종류별 클래스(`obs-<kind>`)·크기·내부 HTML |
| `POWERUP_DEFS` | 6종: `magnet`(🧲), `shield`(🛡️), `boost`(⚡), `freeze`(❄️), `bomb`(💣), `heart`(💖) | 파워업 (`item-powerup pu-<kind>`) |
| `ZOMBIE_CHASER_COUNT` | `4` | 뒤따르는 좀비 스프라이트 수 |
| `Z_FAR` / `Z_CAM` / `Z_BEHIND` / `Z_PLANE` / `Z_HIT_LANE` / `Z_SPEED_FACTOR` | `85` / `14` / `-4.5` / `0.8` / `0.55` / `0.21` | 3D Z축 좌표·속도 계수 |
| `WEATHER_MAX` / `SPLASH_MAX` | `140` / `30` | 날씨 파티클 풀 / 물보라 풀 상한 |
| `BGM_BASE_BPM` / `BGM_TURBO_BPM` | `128` / `164` | Web Audio BGM 템포(스텝 64) |
| `STREAK_PITCHES` | 8단계 `[1, 1.122, …, 2.0]` | 연속 수집 피치 |
| `targetLevel` | `3` 기본 | 목표 달성 시 `success` |

### 3.3 오브젝트 풀링 — **플레이 중 `createElement` 0건 원칙** (2.0 리부트 핵심)

- 부팅 시 `initPools()` + `initZombieChasers()`가 `#entities-layer` 안에 **고정 노드 322개**를 한 번에 만든다.
  - `coin` 96 + `star` 40 + 장애물 `9종 × 4 = 36` + 파워업 `6종 × 3 = 18` + `spark` 96 + `pop` 32 = **318** + `zombie-chaser` **4** = **322**.
- 풀 구조: `pools = { coin:{free,all}, star:{…}, spark:{…}, pop:{…}, obs:{<kind>:{free,all}}, powerup:{<kind>:{free,all}} }`. 항목은 `{el, kind, active, expiresAt, timerId, …}`.
- **획득/반환**: 스폰 함수(`spawnObstacle`, `spawnCollectible`, `spawnPowerup`, `zAcquireToken`, `zAcquireObstacle`, `zAcquirePowerup`, FX 스폰)는 `pool.free.pop()`으로 꺼내 보여 주고(`display` 복원·`transform: translate3d(...)`), 끝나면 `hidePoolEl(el)`(WAAPI 애니메이션 cancel + `display:none`) 후 `pool.free.push(entry)`로 돌려놓는다. **새로 `document.createElement`·`appendChild`·`remove()` 하지 않는다.**
- 3D Z런도 같은 풀을 재사용한다(`zAcquire*` 함수 — 풀 노드를 숨긴 채 좌표만 바꿔 그린다). 3D 캔버스는 배경/레일/가이드를 그리고, 아이템·장애물 DOM은 유지된다.
- `createElement` 호출은 **부팅·설정 UI(월페이퍼 그리드 `thumb-grid`, 공유 카드 canvas 등)·토스트 등 비플레이 순간에만** 허용된다. 게임 루프(`playing`) 동안 신규 DOM 생성이 0건인지가 검증 항목이다(→ `../skills/verify-mobile-390/SKILL.md`).
- 이펙트(`spark`/`pop`)는 WAAPI(`el.animate`)로 `translate3d` 이동하고 타이머로 회수한다. CSS `@keyframes`와 JS 애니메이션을 같은 속성에 이중 적용하지 않는다.

### 3.4 치수 캐시 · 레이아웃 읽기 금지

- `stageMetrics = { w, h, groundY, runnerX }` — `groundY = round(h * 0.82)`, `runnerX = round(w * 0.22)`.
- `ResizeObserver`로 `#stage` 크기가 바뀔 때만 `stageMetrics`를 갱신한다. **게임 루프·렌더 함수에서 `clientWidth`/`clientHeight`/`getBoundingClientRect`를 매 프레임 읽지 않는다**(`getGroundY()`·`getRunnerX()`는 캐시 반환).
- 위치 이동은 `transform: translate3d(x, y, 0)` 단일 속성으로 한다(레이아웃 유발 속성 금지).
- 3D 캔버스는 `resizeZCanvases()`에서 `devicePixelRatio`를 반영해 크기를 맞추고 `setTransform(dpr,0,0,dpr,0,0)`로 그린다.

### 3.5 2D ↔ 3D Z축 시점 전환 (4.0)

- `zRunEnabled()`: `targetLevel === 'endless'` 이거나 `Number(targetLevel) >= 10`일 때만 참. (목표 3·5는 항상 2D)
- `viewModeForLevel(level)`: `idx = floor((max(1, level) - 1) / 5)`; `idx`가 홀수면 `'z3d'`, 짝수면 `'2d'`. → 레벨 1~5 = 2D, 6~10 = 3D, 11~15 = 2D, 16~20 = 3D, …
- `applyViewMode(mode, opts)`가 `GameState.viewMode`·속성(`data-view`·`.mode-z3d`·`.view-z3d`)을 바꾸고, `switchViewMode`는 전환 시 `#view-shift-flash`/`#view-shift-banner`를 띄우고 1.5s 무적·엔티티 초기화·타이머 리셋을 한다.
- 3D 조작: `#btn-z-left` ◀ / `#btn-z-jump` ▲ 점프 / `#btn-z-right` ▶ (`.zrun-controls`는 `mode-z3d`에서만 표시). 키보드: Space(점프), ←/→(레인), P(일시정지), M(음소거).
- **`side3d-1.0` (Phase 5)**: `viewMode==='2d'`이고 WebGL이 살아 있으면 `jr-engine.js` 게임 루프 끝에서 `renderSide3d(now)`(→ `JoshuaRunGL.renderSide(now)`)가 매 프레임 호출된다. 카운트다운은 `onScreenChangeSide3d('countdown')`의 idle rAF, 일시정지·게임오버·성공은 1프레임 갱신. 렌더 성공 시 `#stage`에 `side-gl-active` 클래스를 붙여 `#zrun-gl-canvas`를 보이고 평면 DOM(`.runner`·`.runner-shadow`·`.ground-fill`·`.ground-line`·`.obs`·`.item-*`·`.zombie-chaser`)만 숨긴다(터치 버튼·HUD·스파크/팝·combo-pop 유지). WebGL 불가·`webglcontextlost`·`forceSideFallback`·렌더 예외 시 클래스가 빠지고 기존 flat DOM 2D가 그대로 보인다.
- 환경·날씨: `applyEnvWeather(env, weather)`가 `data-env`/`data-weather` 설정 + `initWeatherParticles(weather)`. 바이옴은 `setBiome(level)`이 `data-biome` 설정.

### 3.6 DOM 인벤토리 (ID 114개, 화면별)

**전역**: `app` · `bg-stars` · `wp-layer-a` · `wp-layer-b` · `wp-scrim` · `zrun-palette`(오프스크린 팔레트 canvas) · `jr-toast` · `confetti-layer`.

**시작 화면 (`#start-screen`)**: `btn-lang-ko` · `btn-lang-en` · `start-best-val` · `game-title` · `start-face-img` · `btn-change-face` · `btn-reset-face` · `input-runner-name` · `input-face-file` · `btn-open-wallpapers` · `wp-btn-text` · `target-pills` · `target-desc` · `btn-jr-resume` · `btn-jr-resume-text` · `btn-start-play`.

**플레이 화면 (`#play-screen`)**: `fever-neon` · `speed-lines` · `gold-rush-glow` · `gold-rush-banner` · `view-shift-flash` · `view-shift-banner` · `zombie-danger-vignette` · `zombie-warning` · `turbo-edge-wrap` · `turbo-edge-fill` · `hud-score` · `hud-hearts` · `hud-level` · `btn-pause` · `challenge-bar` · `challenge-label` · `challenge-fill` · `challenge-win` · `stage` · `zrun-canvas` · `zrun-gl-canvas` · `weather-canvas` · `ground-stripes` · `ground-line` · `runner-shadow` · `runner` · `runner-aura` · `runner-head-wrap` · `runner-face-img` · `runner-emoji` · `runner-sunglasses` · `runner-shield` · `runner-wind` · `runner-arm` · `runner-leg-l` · `runner-leg-r` · `combo-pop` · `entities-layer`(풀 노드 322개가 사는 곳) · `jump-pad-wrap` · `jump-ripple-1` · `jump-ripple-2` · `btn-jump-pad` · `fastfall-wrap` · `btn-fastfall` · `zrun-controls` · `btn-z-left` · `btn-z-jump` · `btn-z-right`.

**오버레이**: `countdown-overlay` · `countdown-num` · `pause-overlay` · `btn-resume` · `btn-mute-toggle` · `btn-pause-restart` · `btn-pause-home` · `gameover-overlay` · `go-title` · `go-rank` · `go-score` · `go-new-best` · `go-missed-pill` · `go-stats` · `btn-go-revive` · `btn-go-again` · `btn-go-challenge` · `btn-go-card` · `btn-go-home` · `success-overlay` · `cheer-face-img` · `hype-banner` · `suc-score` · `suc-new-best` · `suc-stats` · `btn-suc-again` · `btn-suc-challenge` · `btn-suc-card` · `btn-suc-home`.

**모달**: `wallpaper-modal` · `btn-wp-close-x` · `btn-wp-add` · `btn-wp-remove-all` · `input-wp-files` · `wp-grid-container` · `btn-wp-done` · `prompt-wp-modal` · `btn-prompt-close-x` · `btn-prompt-set` · `btn-prompt-go`.

**주요 클래스**: `.lang-btn`(`.active`), `.lang-pill`, `.name-input`, `.hud-hearts`, `.zrun-controls`/`.zrun-ctrl`/`.zrun-left`/`.zrun-jump`/`.zrun-right`(`.pressed`, `.glow`), `.stage.mode-z3d`, `.stage.mode-z3d.zr-gl-active`(WebGL 활성: `#zrun-gl-canvas` 표시·`#zrun-canvas` 숨김), `body.view-z3d`,  `.obs.obs-<kind>`(9종: `obs-squirrel`, `obs-cone`, `obs-crate`, `obs-tall-crate`, `obs-barrier`, `obs-bomb`, `obs-drone`, `obs-bird`, `obs-walker`), `.item-powerup.pu-<kind>`(6종), `.zombie-chaser`(+`.zc-hair`·`.zc-head`·`.zc-eye`·`.zc-mouth`·`.zc-body`·`.zc-arm`·`.zc-leg`), `.thumb-grid`/`.thumb-item`/`.thumb-num`/`.thumb-del`, `.bg-star`, `.confetti-emoji`/`.confetti-piece`, `.fw-spark`.

### 3.7 오디오 (Web Audio 합성)

- `AC = window.AudioContext || window.webkitAudioContext`. `ensureAudio()`가 미생성 시 생성하고, `state === 'suspended' | 'interrupted'`이면 `resume().catch(()=>{})`를 호출한다. 첫 사용자 제스처에서 1프레임 무음 버퍼로 언락.
- `SFX` 객체: click, jump, doubleJump, coin, star, clear, crash, tick, go, turbo, fanfare, nearMiss, zombie, powerup, viewWhoosh, laneDash, goldRush 등(함수형 합성음). `GameState.muted`·`jr_muted_v1`로 음소거.
- BGM은 `BGM` 객체가 64스텝 루프를 스케줄(BPM 128, 터보 164). 외부 음원 파일 없음 — 새 소리를 추가해도 합성으로만 넣는다.

### 3.8 Phase 1+2+3+4 · Three.js WebGL 코어 · ①②③ PBR · 큐트 3D 토이 · ④AO ⑤HDRI ⑥소프트섀도우 ⑧눈 SSS · ⑦리플렉션 ⑨파티클 ⑩볼류메트릭 · ⑪모션 블러 ⑫컬러 그레이드 (12/12) + Phase 5 `side3d-1.0` 횡스크롤 풀 3D (`js/jr-zrun-three.js`)

- **어댑터 `window.JoshuaRunGL`** (`version: 'phase4-1.0'`, `sideVersion: 'side3d-1.0'`): `isAvailable()`(WebGL2 지원 + 렌더러 정상 + 실패/상실 없음) · `isActive()`(사용 가능 + `viewMode==='z3d'` + 첫 렌더 성공) · `isSideActive()`(사용 가능 + `sideActiveFlag` + `viewMode==='2d'`) · `renderFrame(now)`(z3d; 렌더 성공 시 `true`, 실패 시 내부 폴백 후 `false`) · `renderSide(now)`(2d side3d; 성공 시 `true`) · `getInfo()`(z3d 진단) · `getSideInfo()`(side3d 진단) · `simulateContextLoss()`·`forceFallback(reason)`·`forceSideFallback(reason)` · `setBoostBlur(amount)`(Phase 4 보조 훅). `getInfo()` 필드: Phase 1(`textures`·`allEnvTextures`·`normalScale`) + Phase 2(`hdri`·`hdriApplied`·`ao`·`sss`·`shadow`·`renderer.shadowMap`·`materials.coinParts`/`starPuffyBevel`/`powerupGlass`/`runnerClothRoughness`·`counts.poolMeshes=102`·`counts.poolEntityMeshes=659`·`counts.sceneChildren=251`) + Phase 3(`reflection`·`particles`·`volumetric`) + Phase 4(`postProcess`) + Phase 5(`sideVersion`·`sideActive`·`renderer.alpha`·`renderer.clearAlpha`).
- **렌더러 옵션**: `THREE.WebGLRenderer({ canvas: #zrun-gl-canvas, antialias: true, powerPreference: 'high-performance' })`, `setPixelRatio(Math.min(devicePixelRatio, 2))`, `outputColorSpace = SRGB`, `toneMapping = ACESFilmic`, `toneMappingExposure = cfg.exposure`. 부팅 시 `getContext('webgl2')` 조용한 사전 프로브로 실패 시 Three.js 콘솔 에러 없이 `webgl-unavailable` 폴백.
- **폴백(검은 화면 0)**: 초기화 실패 · `webglcontextlost` · `renderFrame` 예외 → `stage.classList.remove('zr-gl-active')`, `activeFlag=false`, 다음 틱에 `window.renderZ3d()`(Canvas 2D) 재호출. `renderZ3d()`는 매 프레임 `JoshuaRunGL.isAvailable()`이면 `renderFrame(now)`를 먼저 시도하고 `true`면 조기 반환, 아니면 기존 2D 캔버스 코드를 실행한다.
- **① Procedural noise**: 오프스크린 Canvas 256×256(도로)·128×128(지형)·128×128(디테일 노멀), 외부 이미지 0. `hash2` × 타일링 가능한 value-noise fBM(주기 격자 wrap). 환경 4종별 알베도 + 높이 배열을 생성하고 `CanvasTexture` `RepeatWrapping`으로 `offset.y`를 `zRoadDist`에 연동해 스크롤(도로 타일 10 world units × repeat.y 24, 지형 타일 13 × repeat.y 20).
- **② Normal map (Sobel)**: fBM 높이 + 3레인 × 2바퀴 자국(6 grooves, `u=(lane+0.5)/3` 중심 ±0.086, wobble) 패턴을 3×3 Sobel(wrap)로 `normalMap` 변환. `MeshStandardMaterial.normalScale` 환경별: day 1.15 · night 1.45 · desert 1.30 · winter 1.35 (지형 ×0.85, 장애물·러너·프롭 공용 디테일 노멀은 `detailScale × factor`로 동일 배율 적용).
- **③ Roughness map**: 동일 UV의 `roughnessMap`(G 채널 그레이스케일). `getInfo().allEnvTextures[env].*roughness` 통계 — 얼음 패치 0.08~0.20(winter·night, 도로+night 지형) · 눈/설원 0.72~0.92(winter 도로 base·지형) · 바퀴 자국/도로/사막/초원 0.85~0.96(도로·지형).
- **④ AO (접지 음영)**: `buildAOTexture()`가 128×128 방사형 알파 그라디언트 캔버스 텍스처(6-stop + 2차 페넘브라 겹층, `ClampToEdge`)를 부팅 시 1회 생성. 눕힌 공유 `PlaneGeometry(1,1)` + `MeshBasicMaterial` clone으로 — ① 러너 `player.shadow`(점프 `runnerY`에 따라 축소·투명도 저하) ② 풀 엔티티 102개(코인 32·별 16·파워업 18·장애물 36) 각자 `item.ao`(공중 `ent.y` 높이에 따라 축소·페이드) ③ 프롭 `propAOInst` 인스턴스(소나무·가로등·바위·선인장, cap 80, 매 프레임 행렬 갱신) ④ 좀비 4. 추가로 **도로 알베도에 가장자리 AO(−26%) + 바퀴 자국 주변 소프트 AO(−13%)**를 구워 넣었다.
- **⑤ HDRI 스카이**: `makeHdriCanvas(cfg)`가 환경별 512×256 Equirectangular 캔버스(천정→수평선→지면 그라디언트 + 태양/달 글로우·지면 바운스 + 구름/밀키웨이·별)를 절차적으로 그리고 `THREE.PMREMGenerator.compileEquirectangularShader()` → `fromEquirectangular()`로 환경별 PMREM CubeUV 환경맵을 부팅 시 생성한다. winter: 맑은 알프스 설원 + 황금빛/하늘빛 반사 · desert(`sunset`): 남보라→분홍→복숭아/골드 노을 + 앰버 지면 · night: 남보라 + 은하수 + 달빛 글로우 · day: 파랑 + 태양 + 초록 지면. `scene.environment = asset.hdri`, `scene.environmentIntensity` day 0.75 · night 1.05 · desert 0.85 · winter 0.95. `env=sunset` 별칭은 `desert`(노을/사막 트랙, 라벨 `노을/사막 · 황토 트랙`)로 매핑된다.
- **⑥ 소프트 섀도우**: `renderer.shadowMap.enabled = true`, `renderer.shadowMap.type = THREE.PCFSoftShadowMap`. **three r185 메모**: r185는 `PCFSoftShadowMap`을 폐기 예고(console.warn 1회)하고 내부적으로 `PCFShadowMap`으로 바꿔 `shadow.radius`로 부드럽게 처리한다 → `getInfo().shadow.requestedType='PCFSoftShadowMap'`, `type='PCFShadowMap'`(경고 1회, 콘솔 에러 0). `DirectionalLight.castShadow = true`, `shadow.mapSize 1024×1024`, `shadow.radius 4`, `bias -0.0006`, `normalBias 0.035`, 직교 그림자 카메라 `left/right ±15 · top/bottom ±24 · near 0.5 · far 75`, target `(0,0,-6)`. 캐스터: 러너·장애물·토큰·프롭 인스턴스·좀비(투명 재질 제외, 부팅 시 `casters 612`), 리시버: 도로·지형·커브. `dirPos`는 그림자가 옆으로 보이게 측면(z≈2) 조정(day [-10,15,2] · night [10,14,2] · desert [-12,11,2] · winter [-11,15,2]).
- **⑧ 눈 SSS**: `applySubsurface(mat, color, strength)`가 `onBeforeCompile`로 `#include <lights_fragment_end>` 뒤에 wrap-diffuse(`pow(dot(N,-L)*0.5+0.5, 1.6)`) + rim(`pow(1-dot(N,V), 2)`) 항을 `totalEmissiveRadiance`에 더한다. uniform `uSssColor`·`uSssStrength`·`uSssDirView`(광원 월드 방향을 매 프레임 `camera.matrixWorldInverse`로 뷰 공간 변환). 적용 재질 **7개**: 환경별 `terrainMat` 4(day `#e8f6ff` 0.10 · night `#bcd4ff` 0.12 · desert `#ffe0c4` 0.20 · winter `#cfe9ff` 0.26) + 소나무 눈 덮개 `snowMat`(`#cfe9ff` 0.34) + 러너 재킷/비니 림(환경색, 0.22/0.18). `customProgramCacheKey='jr-sss-v1'`.
- **큐트 3D 토이 모델**(모두 `initGL()`에서 1회 생성·풀 재사용, 플레이 중 `createElement` 0):
  - **러너**: 큰 둥근 머리(Sphere 0.54) + 크림 베젤 토러스(0.345/0.038) + 액센트 링(0.392/0.02) + `joshua-face.webp` 원형 스티커(0.305) + **볼록 투명 유리 돔**(Sphere cap r 0.408 · 54°, `MeshPhysicalMaterial` clearcoat 1 · roughness 0.05 · opacity 0.20) + 스페큘러 글린트 2 + 볼터치 2. 둥근 비니(Sphere cap 0.565 + 쿠프 토러스 0.475/0.095) + 방울(pom-pom, roughness 0.95) 2 + ear muff 2. 통통 몸통 Sphere 0.47 + 크림 후드 + 드로스트링 2 + 배지 얼굴 스티커 + 벨트 토러스. 팔(슬리브 캡슐 0.14 + 커프 + 미튼), 다리(캡슐 + 둥근 캔버스 스니커즈 3파트), 스카프 링 + 5분절 스카프 꼬리(사인파 애니메이션, 점프·터보 시 진폭/속도 상승). 스쿼시&스트레치(`body.scale`), 팔·다리 스윙, 머리 흔들림, 방울 바운스, 레인 기울기·점프·쉴드·터보 플레임 유지. 의상 roughness 0.56–0.70(재킷 0.62 · 비니 0.66 · 액센트 0.56 · 팬츠 0.70 · 크림 0.66), 기존 detail 노멀 유지.
  - **코인(32)**: `ExtrudeGeometry` 원판(bevel 0.05) + 토러스 베벨 링(0.415/0.05) + 볼록 중앙 돔 디스크(Sphere 0.30 · z 0.24) + 엠보싱 쿠션 별 + 글린트. 골드 **`metalness 0.88 · roughness 0.18`** · `envMapIntensity 1.5`.
  - **별(16)**: `roundedStarShape(0.62, 0.36)`를 `ExtrudeGeometry` bevelSize 0.15 · bevelThickness 0.17 · bevelSegments 5로 부풀린 5각 쿠션 별 + 가산(Additive) 골드 발광 림(opacity 0.30) + `emissive 0xffaa00` 0.72.
  - **파워업(6종×3)**: `SphereGeometry(0.46, 26, 20)` **글로시 유리 구슬**(`MeshPhysicalMaterial` clearcoat 1 · roughness 0.08 · opacity 0.24 · envMapIntensity 1.8) + 내부 글로우 코어 + 종류별 3D 아이콘(magnet U자 토러스 · shield 방패 Extrude · boost 번개 Extrude · freeze 6각 눈꽃 3캡슐 · bomb 구+도화선 · heart 하트 Extrude) + 하이라이트 글린트 + 회전 링 토러스(0.55/0.028).
  - **장애물 9종(4/종)**: cone(둥근 팁 + Cone 18단 + 토러스 베이스 + 흰 스트라이프) · crate/tallCrate(`roundedBoxGeo` Extrude 베벨 + 리본/보우) · barrier(가로 캡슐 바 + 스트라이프 + 캡슐 다리/발 + 라이트) · bomb(광택 구 + 글린트 + 캡 + 뚱뚱한 캡슐 도화선 + 스파크 그룹) · drone(캡슐 몸 + 흰 눈/검은 동공 + 2날개 로터 그룹 + 가드 토러스) · bird(둥근 몸·머리 + 눈 + 둥근 부리 팁 + 돔 날개) · squirrel(둥근 몸·머리 + 둥근 귀/분홍 안쪽 + 흰 눈 + 퐁퐁 꼬리 2구) · walker(캡슐 몸 + 흰 눈/빨간 동공 + 캡슐 팔 + 발).
  - **프롭(인스턴스)**: **소나무** = 둥근 기둥(캡슐) + 3단 부푼 구형 수관(1.24/0.98/0.70, 납작 압축) + (winter) 3단 눈 뭉치 돔(1.16/0.94/0.68) · **바위** = Sphere 18×14 정점 fBM 변위 조약돌(`makePebbleGeometry`, y 0.78) · **가로등** = 캡슐 기둥 + 둥근 헤드 + 가산 글로우 · **선인장** = 캡슐 몸통 + 측면 캡슐 팔 2 + 분홍 꽃. 가로등 4~14 · 바위 12~14 · 선인장 14(desert) · 소나무 18(winter, day 16, night 8) 환경별 count/색상 전환. 원거리 산 6개는 둥근 반구 돔, 스카이 돔 그라디언트, 태양/달, 별(night), 구름(day/winter/desert).
- **Phase 3 — ⑦ 플래너 리플렉션 (도로 평면 반사)**: `buildAtmosphere()`가 부팅 시 1회 `THREE.WebGLRenderTarget(256×256, LinearFilter, RGBA8, depth)` · `mirrorCam`(PerspectiveCamera) · 도로 오버레이 `PlaneGeometry(GL_ROAD_W, GL_ROAD_LEN)`(y=0.022, `transparent: true`, `depthWrite: false`, renderOrder 1) + `ShaderMaterial`을 만든다. 매 2프레임(절반 속도)마다 `renderReflection()`이 도로 평면 y=0 반전(`mirrorCam.position.y = -camera.position.y`, up=(0,-1,0), look-at 반사)으로 씬을 RT에 렌더하고 `textureMatrix = bias × projection × matrixWorldInverse`를 uniform으로 넘긴다. 반사 렌더 중에는 `roadMesh`·`reflOverlay`·볼륨그룹·파티클을 숨기고 `shadowMap.autoUpdate=false`(기존 그림자 맵 재사용)로 자기 반사 루프를 막는다. 오버레이 FS는 프로젝티브 UV로 RT를 샘플(Phase 4부터 선형 샘플 — 감마 선인코딩 없이 후처리 ACES+sRGB로 일괄 톤매핑) → Fresnel(`pow(1-ndv, uFresPow)`) × 얼음 마스크(`smoothstep(0.50, 0.14, roughness)` = 러프니스 맵 역수, 도로 텍스처와 같은 `offset.y` 스크롤) × `mix(wetFloor, 1.0, ice)` × `strength`로 알파 블렌딩. 환경별 `REFLECT_CFG`: winter `strength 0.48 · wetFloor 0.12 · gain 1.2`(얼음 패치 뚜렷) · night `0.36 · 0.55 · 1.75`(젖은 노면 가로등/코인/러너 반사) · day `0.12 · 0.30 · 1.1`(은은) · desert `0.055 · 0.10 · mirage 0.40`(따뜻한 미세 신기루, 0.06 이하). RT 생성·반사 렌더 실패는 `try/catch`로 `reflFailed=true`·오버레이 숨김으로 비활성(메인 렌더 유지). `getInfo().reflection = { enabled, size: [256,256], env, strength, renderedCount, failed }`.
- **Phase 3 — ⑨ 환경별 3D 파티클 + 발밑 스플래시**: 부팅 시 1회 만드는 방사형 알파 그라디언트 64² 스프라이트 캔버스 텍스처 + `THREE.Points` 2계통(용량 `AMBIENT_MAX 320` · `SPLASH_MAX 48`), 버퍼 속성 `position/aSize/aAlpha/aPhase`를 매 프레임 CPU에서 갱신(생성 0). 크기 `gl_PointSize = aSize × (pxPerUnit / dist)`(`pxPerUnit = h·dpr / (2·tan(fov/2))`는 `resizeIfNeeded`에서 갱신), 반짝임은 `uTwinkle` + `uTime`. 환경별 `AMBIENT_CFG` — winter `300`(눈보라: vy −3.2~−1.4 · 대각 바람 · Normal) · desert `280`(금빛 모래 먼지: vx 2.4~4.6 가로 바람) · night `240`(반딧불/별가루: Additive · twinkle 0.88) · day `220`(햇살 타는 꽃가루/보케). 스플래시는 달리기 중 `bobPhase` 반주기마다 3개(발밑), 점프 착지(`runnerY` 공중→지면) 시 12개 버스트 · 중력/바운스/수명 페이드 · 환경색 `SPLASH_CFG`(winter 눈가루 `#f0f9ff` · desert 모래 `#ecc389` · night 물방울 `#aee6ff` · day `#fff5dc`). `getInfo().particles = { enabled, ambientCount, splashCount: 48, splashActive, env, ambientVisible, splashVisible }`.
- **Phase 3 — ⑩ 볼류메트릭 라이트 (God rays)**: `buildVolumetric()`가 부팅 시 1회 `PlaneGeometry(1,1)` 빛줄기 6개(`VOL_SHAFT_COUNT`)와 `ConeGeometry(1,1,16,1,true)` 가로등 후광 콘 3개(`LAMP_CONE_COUNT`)를 만들어 `volGroup`에 담는다. `VOL_FS`는 `AdditiveBlending` · `depthWrite:false` · `DoubleSide` · 좌우/상하 부드러운 그라디언트 + 사인 기반 shimmer/pulse 노이즈. `orientShafts(env)`가 환경별 `sunPos` 방향으로 빛줄기를 회전·배치(공유 uniforms `uColor/uIntensity/uTime`, 메시별 `uSeed`). `VOL_CFG`: winter `#dcefff 0.34`(차가운 아침 빛줄기) · desert `#ffbb72 0.52`(복숭아·골드 노을) · night `#bcd6ff 0.34` + 가로등 후광 콘(`lamp` 색 `0.30`, 가장 가까운 가로등 3개 추적) · day `#fff0c0 0.30`(화이트골드 햇살). 반사 패스에서는 볼륨그룹을 숨긴다. `getInfo().volumetric = { enabled, shafts: 6, env, intensity, lampCones: 3, lampConesVisible }`.
- **Phase 4 — ⑪ 속도 연동 모션 블러 · ⑫ 시네마틱 컬러 그레이드 (12/12, 단일 통합 후처리 패스)**: `buildAtmosphere()` 안 `buildPostProcess()`가 부팅 시 1회 오프스크린 `WebGLRenderTarget`(해상도 = `renderer.getDrawingBufferSize()` 기준, dpr 캡 2, 최장변 ≤ 2560(초과 시 비율 축소), HDR은 `HalfFloatType`(EXT_color_buffer_float/half_float 있을 때), MSAA `samples 4`는 실기기 GPU만·소프트웨어 렌더(SwiftShader 등)는 0) + 별도 `THREE.Scene`·`OrthographicCamera(-1,1,1,-1,0,1)`·`PlaneGeometry(2,2)` 풀스크린 쿼드 `ShaderMaterial`(depthTest/Write false, `toneMapped:false`)을 만든다. RT는 `NoColorSpace`(선형 씬 radiance; three r185는 RT 렌더에서 자동 톤매핑을 끄므로 ACES는 셰이더에서 수행). `resizeIfNeeded`가 `resizePostRT()`로 RT 크기·`uResolution`을 안전 갱신. `renderFrame`은 `updateScene → renderReflection → renderMainPass`(씬→RT→쿼드를 캔버스로) 순서이고, 첫 프레임(`renderCount===0`)은 미러 패스를 건너뛴다(three r185가 첫 shadow 렌더에서 `PCFSoftShadowMap→PCFShadowMap` 전환·머티리얼 재컴파일을 하는데, 그 전에 RT로 렌더하면 RT용 비-PCF 셰이더 변형이 캐시되어 `GL_INVALID_OPERATION: Mismatch between texture format and sampler type` 경고가 나기 때문). RT/쿼드 어느 단계든 예외 시 `ppFailed=true`·`ppEnabled=false` 후 즉시 `renderer.render(scene, camera)` 직접 렌더로 폴백(콘솔 에러 0 유지). `POST_FS` 하나에서: ① 7-tap 방사형 블러(`scale = 1 - t·blur·mask`, `blur = uBlurStrength`, 중심 `(0.5,0.5)`, 안전 반경 `POST_SAFE_RADIUS 0.185`·소프트 `0.155`로 러너·얼굴은 선명 유지, 샘플 가중 1→0.70) ② `uExposure` 곱 → **ACES Filmic**(three와 동일 fit) → sRGB OETF → S-커브 대비 `uContrast` → 채도 `uSaturation` → 휘도 보존 분할 틴트(섀도우 `shadowW`·하이라이트 `highW`, 중앙 얼굴 보호 `mix(0.45,1.0,mask)`로 틴트 55% 감쇠) → 비녜트 `smoothstep(0.52,1.0,r)·uVignette` ③ 부스트 시 72섹터 사인 flicker 스피드라인 림(가장자리 `smoothstep(0.55,1.0,r)·uBoost`, 최대 0.30 혼합). `uBlurStrength`는 실제 게임 속도에서 매 프레임 산출: `getCurrentSpeed()` 240→470 px/s → `base 0.002→0.005`(speedNorm 240..620 선형) + `boostTimer>0 ? 1 : (turboActive ? 0.45 : 0)`(지수 평활 `1-exp(-dt·9)`) × `0.023` + 점프 수직속도 `|runnerVy|/950 × 0.0025` → `[0.002, 0.028]` 클램프. 보조 훅 `window.JoshuaRunGL.setBoostBlur(amount 0..1 | null)`(외부 부스트 가산·null 해제, 반환 `ppBlur`). 환경별 `POST_GRADE_CFG`(exposure = `ENV_CFG.exposure × exposureMul`): winter `1.02·contrast 1.06·sat 1.03·tint 0.11·vignette 0.20`(블루화이트 섀도우 `[0.77,0.86,1.00]` + 따뜻한 하이라이트 `[1.00,0.94,0.82]`) · desert `1.00·1.08·1.07·0.17·0.24`(바이올렛 섀도우 `[0.42,0.29,0.79]` + 코랄·골드 하이라이트 `[1.00,0.77,0.55]`) · night `1.02·1.08·1.05·0.17·0.30`(딥 인디고 `[0.29,0.33,0.84]` + 네온 시안 `[0.56,0.96,1.00]`) · day `1.02·1.05·1.12·0.07·0.16`(청량한 채도). `applyEnv`가 `applyPostEnv(currentEnv)`로 유니폼 전환. 통합 후처리로 톤매핑이 프레임 전체에 적용되므로 `REFL_FS`의 `pow(refl, 0.4545)` 감마 선인코딩은 제거하고 반사 텍스처(선형)를 선형 합성한다(파티클·볼류메트릭 `ShaderMaterial`의 `uColor`도 `THREE.Color`가 선형으로 들고 있어 그대로 선형 합성). `getInfo().postProcess = { enabled, failed, blurStrength, boostFactor, gradeEnv, toneMapping:'aces', vignette, rtSize:[w,h], speed, samples, hdrRT, renderedCount, safeRadius, blurCenter:[0.5,0.5], grade:{ exposure, contrast, saturation, tintStrength, shadowTint, highlightTint }, externalBoost, lastError }`.
- **성능**: 모든 캔버스·텍스처·지오메트리·머티리얼·메시·풀·렌더타깃·파티클 버퍼는 부팅 시 1회 생성 → 플레이 중 `createElement` **0건** 유지(검증됨). `renderFrame`은 `stageMetrics` 캐시 치수만 읽는다. 규모: 풀 엔티티 102개 · 엔티티 메시 659개 · 씬 자식 251 · 그림자 캐스터 612. Phase 3 `initBreakdown.atmosphere` ≈ 1–5ms. Phase 4 후처리는 씬을 780×1688(RT)에 한 번 더 그린 뒤 풀스크린 쿼드(7-tap 샘플)로 합성 — 실기기 GPU는 MSAA 4 샘플 RT, 소프트웨어 렌더는 `samples 0`. SwiftShader(CPU) 로컬 검증에서 `initMs ≈ 1.8–2.2s`(textures ~320–470ms · pools ~80–170ms), 헤드리스 WebGL 렌더는 ~2–6fps(실기기 GPU용 경량 — 256² 반사는 매 2프레임·그림자 재사용).
- **미리보기 `?view=z3d`**: `parseZ3dPreviewQuery()`/`startZ3dPreview()`(`jr-zrun-weather.js`, `jr-boot.js` 마지막 호출). `?view=z3d`면 `targetLevel='endless'`(메모리만) + `startRun(true)`(0.5s GO) → 레벨 6·`elapsedActive=76.5`·`setBiome(6)`·요청 환경 `applyEnvWeather` → `applyViewMode('z3d')`. `&env=snow|winter|ice|night|sunset|desert|day` 별칭 지원(snow→winter/눈, ice→night/얼음, sunset→desert/노을, 기본 snow), `&weather=clear|rain|hail|snow` 선택. 일반 흐름(레벨 6 자동 전환, 목표 3·5 2D)에는 영향 없음. 홈 복귀 시 `goHome()`이 목표값을 원복한다. 프리뷰 런은 자동 저장(`jr_resume_v1`)을 쓰지 않는다(`saveActiveRun()` skip).
- **three 버전 메모**: 2026-12-28 기준 npm 최신 0.188.0은 `build/three.module.min.js`를 더 이상 배포하지 않는다(0.186+ min 빌드 없음). min 빌드를 제공하는 최신 안정판 **0.185.0**을 고정 탑재했다(`three.module.min.js`가 `./three.core.min.js`를 상대 import하므로 둘 다 `js/vendor/`에 필요). 업그레이드 시 두 파일과 `LICENSE`를 함께 교체한다.
- **Phase 5 — `side3d-1.0` 좌>>우 횡스크롤 풀 3D (투명 배경, 같은 캔버스·같은 렌더러·두 번째 씬)**: 어댑터 추가 `window.JoshuaRunGL.sideVersion='side3d-1.0'` · `renderSide(now)` · `isSideActive()` · `getSideInfo()` · `forceSideFallback(reason)` (기존 `version='phase4-1.0'`·`isActive()`·`renderFrame()`·`getInfo()`는 하위 호환 유지, `getInfo()`에 `sideVersion`·`sideActive`·`renderer.alpha`·`renderer.clearAlpha`만 추가).
  - **렌더러**: `new THREE.WebGLRenderer({ canvas: #zrun-gl-canvas, antialias: true, alpha: true, ... })` (유일한 변경). `z3d`는 `scene.background = Color` → clear alpha 1(불투명, 기존 HDR 후처리 파이프라인 100% 그대로), `side3d`는 `sideScene.background = null` → clear alpha 0(투명, 사용자 배경 사진 `#wp-layer-a/b`와 `.wallpaper-scrim`·`.stage::before` 장식이 그대로 보임). 직접 렌더이므로 three 기본 ACES Filmic 톤매핑 + sRGB 출력이 소재별로 적용된다(`renderer.toneMappingExposure = cfg.exposure`).
  - **씬 공유(재부모화)**: 부팅 시 1회 만든 풀(`pools.allMeshes` 102개 + AO 원반) · 러너 리그(`player.root`,`player.shadow`) · 좀비 4마리를 전환 시에만 `useSceneForSide()`/`useSceneForZ3d()`로 두 씬 사이에 `add()`로 옮긴다(복제·재생성 0, 플레이 중 `createElement` 0 유지). `z3d` 복귀 시 러너 리그 기본값(`root.scale 0.95`·flame·scarfTail)과 공유 풀의 `scale 1`·`rotation 0`·좀비 `scale 0.92`를 복원한다. 전환 전후 `getInfo().counts.sceneChildren`은 251 ↔ 41로 정확히 왕복한다.
  - **카메라 1:1 매핑**: `SIDE_PX=0.02`(50 px = 1 world unit) · `SIDE_FOV=40°` · `SIDE_PITCH=14°`(지면이 화면 하단 18%에 3D 트랙 띠로 보이도록 내려다봄) · `SIDE_GROUND_FRAC=0.82`(=`stageMetrics.groundY`). `calibrateSideCamera(w,h)`가 `R1 = h·SIDE_PX/(2·tan(fov/2))`, `y_v = (1−2·0.82)·R1·tan(fov/2)`, `H = −cos·y_v + sin·R1`, `D = sin·y_v + cos·R1`을 풀어 카메라를 고정(world x=0, y=H, z=D)해서 z=0 평면의 화면 px ↔ world x가 정확히 `wx = (px − w/2)·SIDE_PX`로 대응한다(러너는 `getRunnerX()`=22% 열, 월드 x=−2.18). `h=844`→H≈10.85·D≈21.19, `h=390`→H≈5.01·D≈9.79.
  - **3D 트랙**: `sideGroundMesh`(30 × (SIDE_Z_FRONT 5.4 − SIDE_Z_BACK −1.25) 잔디/설원/사막/얼음 — `generateTerrainTextures(env)` 재사용, 반복 타일 1.7) + `sidePathMesh`(러닝 패스 z −0.72~1.72, `generateSidePathTextures(env)` 128² 알베도/소벨 노멀/러프니스 — 점선 가장자리·엷룩/아이스 패치, 타일 2.2, `SIDE_PATH_CFG` 4환경) + **뒤쪽 커브+네온 레일**(`sideBackCurb` y0.10·z−0.94, `sideBackRail` y0.30) + **앞쪽 베벨 커브+레일**(`sideFrontCurb` z4.95, `sideFrontRail` y0.25·z4.68) — 모두 `receiveShadow`. 스크롤은 `GameState.distance·28·SIDE_PX`를 각 텍스처 `offset.x`에 적용(엔티티 이동과 같은 px 속도).
  - **조명·소프트 섀도우**: `sideLights`(hemi·dir·ambient, `ENV_CFG[env]` 색/세기 그대로) + `DirectionalLight` `castShadow` · `PCFSoftShadowMap` 요청(r185 `PCFShadowMap` + radius 4) · 1024² · `bias −0.0006` · `normalBias 0.035` · 직교 범위 ±12/±10 · far 60. 빛 방향은 env `dirPos`의 x·y에 z를 —로 봐서 그림자가 길/앞 오른쪽(+X,+Z)으로 떨어짐. 추가로 러너 `player.shadow` AO 원반(점프 `runnerY`로 반지름·투명도 `clamp(1−rY/180,0.35,1)`), 엔티티 `item.ao` 원반(높이로 축소·페이드).
  - **엔티티 매핑(2D `entities` 읽기 전용)**: `updateSideEntities(t,now)`가 `x,y,w,h` px를 `wx=(x−w/2)·SIDE_PX`, `scale=w·SIDE_PX/designW`(≈0.5)로 매핑 — 코인/별/파워업 6종/장애물 9종 풀 그대로(드론 로터·새 날개·폭탄 스파크·다람쥐 꼬리 애니메이션 동일), 장애물은 `rotation.y=−0.72` 3/4 뷰. 러너는 `root.scale 0.46` · `rotation.y 0.72`(얼굴 스티커가 달린 3/4 전진 뷰, 얼굴 텍스처 `#runner-face-img`·팔레트 동기화 유지) · `rotation.x` 리드 + 스쿼시&스트레치·팔다리 스왕·비니 방울·스카프(뒤로 펄럭)·터보 flame(뒤로). 좀비 4마리도 `updateSideZombies`가 같은 공식(`−76+pi·(rx−20+76)−xOff`)으로 3D로 배치.
  - **파티클·빛줄기(은은하게)**: `sideAmbPts`(≤150, `AMBIENT_CFG[env]` 색·속성 재사용, 불투명도×0.62, z 0.3~4.5 → 보케) + `sideSplashPts`(32, 발밑 반걸음 2개·착지 10개 먼지, `SPLASH_CFG[env]`) + `sideShafts` 3개(기존 `VOL_FS` 가산 빛줄기, `VOL_CFG[env].intensity×0.36`). 모두 `PARTICLE_VS/FS`·`VOL_VS/FS` 셰이더 재사용, 부팅 시 1회 생성.
  - **진단**: `getSideInfo()` = `{version:'side3d-1.0', built, failed, lastError, active, activeFlag, sceneMode:'side'|'z3d', renderCount, env, canvas:{width,height,pixelRatio,alphaContext,clearAlpha,premultipliedAlpha}, stageClass, sideClassOn, camera:{fov,pitchDeg,H,D,aspect,groundLinePx,worldPerPx}, track:{ground,path,scroll,textureOffsetX,...}, shadow, player:{scale,rotationY,worldX,worldY,screenPxX,shadowScale,shadowOpacity,faceTexture,inScene}, particles, shafts, entities:{visible,obs,coin,star,powerup}}`.

---

## 4. `localStorage` 키 전체 목록

| 키 | 저장 값 | 쓰는 곳 / 설명 |
|---|---|---|
| `jr_best_v1` | 정수 문자열(최고 점수) | `STORAGE.BEST` |
| `jr_lang_v1` | `"ko"` \| `"en"` | `STORAGE.LANG` — 시작 화면 `한/En` 버튼, `html[lang]`·`I18N` 적용 |
| `jr_target_v1` | `"3"`\|`"5"`\|`"10"`\|`"15"`\|`"20"`\|`"endless"` | `STORAGE.TARGET` — 목표 레벨 알약. 이어하기 복원은 이 값을 덮어쓰지 않는다(런 메모리에만 적용) |
| `jr_face_v1` | dataURL(512×512 정사각 크롭 JPEG q0.85) | `STORAGE.FACE` — 사용자 얼굴. `btn-reset-face`(얼굴 기준으로만 표시)가 이 키만 삭제 후 `DEFAULT_FACE` |
| `jr_runner_name_v1` | 문자열(최대 16자) | `STORAGE.RUNNER_NAME` — 러너 이름. 비우면 삭제(기본 `Joshua`). 얼굴 초기화(`btn-reset-face`)는 이 키를 지우지 않는다 |
| `jr_wallpapers_v1` | JSON 배열(dataURL, 긴 변 1024px JPEG q0.78) | `STORAGE.WALLPAPERS` — 레벨 배경 목록 |
| `jr_muted_v1` | `"true"` \| `"false"` | `STORAGE.MUTED` — 음소거 |
| `jr_resume_v1` | JSON 객체(아래 스키마) | `STORAGE.RESUME` — 3.0 자동 저장·이어하기. 게임오버/성공/새 시작 시 `clearSavedRun()` |

`jr_resume_v1` 페이로드(`v:1`):
`{ v, score, level, elapsed, hearts, combo, bestCombo, turbo, turboActive, turboTimer, zombieDistance, activePowerups:{shield:bool, magnet:초, boost:초, freeze:초}, targetLevel, targetScore, challengeBeat, challengeWho, coins, stars, turboCount, distance, nearMissCount, stompCount, smashCount, reviveUsed, viewMode, biomeEnv, weatherType, lane, savedAt }`.
복원 시 `score >= 0`, `level >= 1`, `hearts >= 1` 검증. 4.0 필드(`viewMode`·`biomeEnv`·`weatherType`·`lane`)도 복원한다.

---

## 5. 추가 → 검증 → 배포 워크플로우 (요약)

| 단계 | 무엇을 | 정본 |
|---|---|---|
| 1 | 해당 모듈 수정 — 로직·상수는 `js/*.js`(§2.1 모듈 경계), 스타일은 `css/joshua-run.css`, 마크업만 `index.html`(풀링·치수 캐시·translate3d 원칙 지키며) | `.agents/skills/game-tuning-and-pooling/SKILL.md` |
| 2 | 390×844(세로) + 844×390(가로) 로컬 검증 — 콘솔 에러 0, 플레이 중 `createElement` 0건 | `verify-mobile-390` 스킬 |
| 3 | `main` 커밋·푸시 → raw MD5·라이브 HTTP 200·Playwright 라이브 | `01-deploy-and-verify.md` |
| 4 | `pickle-prjs-dash-board/data/dashboard.json` 동기화 | `game-tuning-and-pooling` 스킬 6단계 |

---

## 6. 로컬 실행 명령 (git clone 직후)

```bash
git clone https://github.com/GithubJoshuaPark/JoshuaRun.git
cd JoshuaRun
python3 -m http.server 8000       # → http://localhost:8000/
```

- 빌드·설치·의존성 없음. `index.html`·`css/joshua-run.css`·`js/*.js`가 정본 소스이자 산출물이다(빌드 단계 없이 그대로 배포).
- 글꼴만 Google Fonts(`Luckiest Guy`, `Space Grotesk` 700, `Noto Sans KR` 700·900)에서 온다(오프라인에서는 시스템 폴백).
- 역할별 파일로 나뉘어 있으므로, 수정 전 관련 상수·함수 위치를 `grep -rn "<이름>" js/ css/ index.html`으로 먼저 찾는다. 로드 순서는 `index.html`의 `<script defer>` 6줄이 정한다.

---

## 7. 알려진 제약 · 주의

- **Phase 1+2+3+4+5 범위**: WebGL2 필요(미지원·실패·컨텍스트 손실 시 `z3d`는 Canvas 2D Z런, `side3d`는 기존 flat DOM 2D로 자동 폴백 — 게임은 정상 진행). `side3d-1.0`(Phase 5)은 `jr-zrun-three.js`에 side 씬·트랙 텍스처 8장(2×4환경)·파티클/빛줄기 풀을 추가하지만 전부 부팅 1회 생성이고 플레이 중 DOM/할당 0. 같은 WebGL 컨텍스트 1개·같은 캔버스 1개를 재사용한다(새 컨텍스트 없음). side 씬은 그림자 패스 1회 + 단일 렌더 패스라 z3d(리플렉션+후처리)보다 가볍다. `?view=z3d` 미리보기는 `startRun(true)`로 새 런을 시작하므로 기존 자동 저장(`jr_resume_v1`)이 지워질 수 있고, 프리뷰 런 자체는 자동 저장하지 않는다(QA 전용 · `saveActiveRun()` skip).
- **1.0 문서와의 차이**: `docs/ARCHITECTURE_AND_UPGRADE.md`는 2D 러너·장애물 6종·오브젝트 풀 없음·`sw` 없음 등을 1.0 시점으로 적어 두었다. 그중 풀링·치수 캐시·BGM·좀비·3D 등은 이미 해결됐다. 그 문서를 근거로 "없는 기능"을 판단하지 말 것.
- **Service Worker 없음**: 오프라인 미지원. 도입한다면 `sw.js` + 캐시 버전 규칙을 `01-deploy-and-verify.md`와 함께 추가한다.
- **자동 일시정지 없음**: `blur` 자동 일시정지 처리는 없다. 다만 탭 숨김·페이지 이탈 시 자동 저장 리스너(`visibilitychange`(hidden)·`pagehide`·`beforeunload` → `saveActiveRun()`, `jr-boot.js`)는 있다(프리뷰 중 제외). 도입 시 상태 머신(`screen`)과 `dt` 상한(0.05s)을 유지.
- **저장 실패 조용히 무시**: `localStorage` 접근은 모두 공통 헬퍼 `storageGet`/`storageSet`/`storageRemove`(`jr-config-i18n.js`)를 거치며 `try/catch`로 quota·차단(Storage 비활성) 오류를 삼킨다(부팅·플레이 예외 0). 사용자 안내를 추가할 때 `jr_wallpapers_v1` 용량 정책을 함께 설계.
- **무빌드 정적 분리 구조**: 빌드·린트·테스트가 없다. `js/` 6개는 클래식 스크립트로 전역 스코프를 공유하므로 전역 이름 충돌과 로드 순서(§2.1)를 주의하고, 수정 후 반드시 Playwright 실화면 검증을 한다.
- **`prefers-reduced-motion`**: 범위가 제한적이다(별·배경 등). 새 장식 모션을 넣을 때는 감소 모드도 고려한다.
