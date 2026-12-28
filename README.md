# 🏃 JOSHUA RUN

> **Zero-Dependency Mobile-First Endless Runner Web Game (v4.0 + Phase 1 Three.js WebGL)**
> 얼굴 커스터마이징, 오브젝트 풀링(고정 322노드·플레이 중 신규 DOM 0건), 좀비 추격, 파워업 6종, 이어하기, 그리고 5레벨마다 2D ↔ 3D Z축 레이싱으로 시점이 바뀌는 엔드리스 러너입니다. Phase 1에서 3D Z런을 **Three.js WebGL PBR**(프로시저럴 노이즈·노멀 맵·러프니스 맵)로 렌더링하며, WebGL을 못 쓰면 기존 Canvas 2D로 자동 폴백합니다.

- **라이브**: https://githubjoshuapark.github.io/JoshuaRun/
- **저장소**: https://github.com/GithubJoshuaPark/JoshuaRun
- **라이선스**: MIT (`LICENSE`)
- **스택**: 정적 HTML + CSS + Vanilla JS 6모듈 (`index.html` + `css/joshua-run.css` + `js/jr-*.js`) + Phase 1 Three.js 로컬 ES 모듈 (`js/jr-zrun-three.js`, `js/vendor/three.module.min.js` + `three.core.min.js` r185.0 · CDN 0), Web Audio 합성음, Canvas 2D + WebGL2. 프레임워크·번들러·빌드·외부 오디오 파일 0

> 현재 구조·상수·DOM·저장소 키의 정본은 [`AGENTS.md`](AGENTS.md)입니다. 이 README는 개요이며, 아래 "1.0 시점 아카이브"보다 `AGENTS.md`가 우선합니다.

---

## 1. 현재 게임 (4.0)

- **시작 화면**: 얼굴(사진 업로드/되돌리기) · 러너 이름 · 목표 레벨(`3 / 5 / 10 / 15 / 20 / 끝없이`) · 배경(월페이퍼) · 이어하기 · 시작.
- **핵심 루프**: 카운트다운(3·2·1·RUN) → 좌우 이동·점프·더블 점프·빠른 낙하 → 장애물 회피·코인/별 수집·콤보·터보 → 레벨마다(15초) 장애물 해금·환경 변화.
- **2D ↔ 3D Z축 레이싱**: 목표 레벨이 10 이상 또는 끝없이일 때, 레벨 6~10은 3D Z축 레이싱(`#zrun-gl-canvas` WebGL / 폴백 `#zrun-canvas`, 레인 3개, 좌/점프/우 버튼), 11~15는 다시 2D, 16~20은 3D … 5레벨 주기로 시점이 바뀝니다.
- **Phase 1 · Three.js WebGL 코어(①②③)**: ① 타일링 fBM 프로시저럴 노이즈로 환경별(눈/설원, 얼음/빙판, 도로/아스팔트, 사막) 알베도·높이 텍스처를 실시간 생성, ② 3레인 바퀴 자국(6 grooves) 높이를 Sobel 변환한 `normalMap`, ③ 동일 UV `roughnessMap`(얼음 0.08~0.20 · 눈 0.72~0.92 · 바퀴 자국/도로 0.85~0.96). 3레인 원근 도로·소나무/가로등/바위/선인장 프롭·사용자 얼굴 텍스처 러너·장애물 9종 3D 메시·금속 코인(`metalness 0.85`, `roughness 0.25`)·별·파워업·헤미스피어/디렉셔널 조명. WebGL 초기화 실패·`webglcontextlost`·예외 시 자동으로 Canvas 2D로 폴백(검은 화면 0).
- **3D 바로 보기**: `?view=z3d` (예: `?view=z3d&env=snow` · `ice` · `night` · `sunset` · `desert` · `day`)로 접속하면 레벨 6 3D Z런을 바로 시작합니다(일반 흐름의 레벨 6 전환에는 영향 없음).
- **좀비 추격(3.0)**: 뒤따르는 좀비 4마리(`zombieDistance`), 앞을 막는 워커 장애물(밟기 +350), 하트 3, 게임오버 부활 1회.
- **파워업 6종**: 🧲 magnet · 🛡️ shield · ⚡ boost · ❄️ freeze · 💣 bomb · 💖 heart.
- **환경 4종 · 날씨 4종 · 바이옴 4종**: `day/night/desert/winter`, `clear/rain/hail/snow`, `dawn/sunset/neon/cosmos`.
- **이어하기**: 플레이·일시정지 중 `jr_resume_v1`에 자동 저장 → 시작 화면에서 이어하기.
- **도전장 링크**: `?beat=<점수>&who=<이름>` 링크로 친구 기록에 도전.
- **공유 카드 · 월페이퍼**: 점수 카드 캔버스 생성/공유, 레벨 배경 사진(기기에만 저장).
- **성능 원칙**: 부팅 시 고정 오브젝트 풀 **322노드**(coin 96 + star 40 + 장애물 9종×4 + 파워업 6종×3 + spark 96 + pop 32 + zombie-chaser 4)를 만들고 **플레이 중 `createElement` 0건**. `ResizeObserver` 치수 캐시(`stageMetrics`)와 `translate3d` 이동.
- **모바일**: 세로 390×844 우선 + 가로 844×390 대응, iOS Safari `AudioContext` 언락, 더블 탭 확대 방지, `prefers-reduced-motion`.

---

## 2. 실행

```bash
git clone https://github.com/GithubJoshuaPark/JoshuaRun.git
cd JoshuaRun
python3 -m http.server 8000      # → http://localhost:8000/
```

- 의존성 설치·빌드 없음. `index.html`·`css/joshua-run.css`·`js/*.js`가 정본 소스이자 산출물입니다.
- 배포는 `main` 브랜치 루트(`/`)를 GitHub Pages로 정적 배포합니다.
- 에이전트 작업 규칙은 `.agents/rules/`, 실행 레시피는 `.agents/skills/`에 있습니다. `AGENTS.md`부터 읽으세요.

---

## 3. 파일 구조

```text
JoshuaRun/
├── index.html                  # 마크업만 (<head>에서 CSS 1개 + JS 6개 로드)
├── css/joshua-run.css          # 스타일 전체
├── js/
│   ├── jr-config-i18n.js       # STORAGE · I18N · GameState · 핵심 상수
│   ├── jr-audio.js             # Web Audio SFX · 64스텝 BGM
│   ├── jr-dom-ui.js            # DOM refs · UI sync · biome · challenge · 월페이퍼 · 점수 카드
│   ├── jr-zrun-weather.js      # 4.0 2D↔3D Z축 레이싱 · 환경/날씨 파티클 · 3D는 JoshuaRunGL.renderFrame() 호출 · ?view=z3d 미리보기
│   ├── jr-engine.js            # 물리 · 322노드 풀 · 좀비 · 게임 라이프사이클 · 자동 저장
│   ├── jr-boot.js              # EVENT WIRING + BOOT(+ startZ3dPreview)
│   ├── jr-zrun-three.js        # Phase 1 ES 모듈: window.JoshuaRunGL · Three.js WebGL 씬 · ①②③ PBR 텍스처 · 자동 폴백
│   └── vendor/
│       ├── three.module.min.js # three r185.0 (365,552 B)
│       ├── three.core.min.js   # three r185.0 (385,390 B)
│       └── LICENSE             # three.js MIT (1,081 B)
├── manifest.webmanifest        # PWA (orientation: portrait, theme #2a1e5c)
├── assets/joshua-face.webp     # 기본 러너 얼굴 컷아웃
├── og-image.png                # 1200×630 공유 카드
├── apple-touch-icon.png · icon-192.png · icon-512.png · favicon-32.png
├── LICENSE · AGENTS.md · CLAUDE.md · README.md
└── .agents/                    # rules/ · skills/
```

---

## 4. 검증 요약

- 390×844 Playwright: 시작→카운트다운→플레이→일시정지 흐름, 콘솔 에러 0, 가로 넘침 0px, **플레이 중 `createElement` 0건**, 풀 노드 ≥ 322.
- Phase 1 추가: `?view=z3d&env=snow`에서 `JoshuaRunGL.isActive()===true` · `#zrun-gl-canvas` 표시 · map/normalMap/roughnessMap 로드 · 러프니스 범위(0.08~0.20 / 0.72~0.92 / 0.85~0.96) · 3레인 좌/우/점프 · 텍스처 RepeatWrapping 스크롤 · 강제 WebGL 비활성 및 컨텍스트 손실 시 `#zrun-canvas` 자동 폴백 · 기본 2D 흐름 회귀 0 · 일반 레벨 6 전환 WebGL 활성.
- 가로 844×390에서 시작·플레이·일시정지 화면이 잘리지 않는지 확인.
- 절차: `.agents/skills/verify-mobile-390/SKILL.md`, 튜닝·풀링 규칙: `.agents/skills/game-tuning-and-pooling/SKILL.md`.
