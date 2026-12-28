# 🏃 JOSHUA RUN

> **Zero-Dependency Mobile-First Endless Runner Web Game (v4.0 + Phase 1+2+3+4 Three.js WebGL · 3D 효과 12/12 + Phase 5 side3d-1.0 좌>>우 횡스크롤 풀 3D)**
> 얼굴 커스터마이징, 오브젝트 풀링(고정 322노드·플레이 중 신규 DOM 0건), 좀비 추격, 파워업 6종, 이어하기, 그리고 5레벨마다 2D ↔ 3D Z축 레이싱으로 시점이 바뀌는 엔드리스 러너입니다. Phase 1에서 3D Z런을 **Three.js WebGL PBR**(프로시저럴 노이즈·노멀 맵·러프니스 맵)로, Phase 2에서 **동글동글 큐트 비닐 토이 3D**(러너·코인·별·파워업·장애물·소나무)와 **AO · HDRI 환경맵 · 소프트 섀도우 · 눈 SSS**로 리모델링했고, Phase 3에서 **빙판·젖은 노면 플래너 리플렉션 · 환경별 3D 파티클(눈보라/모래 먼지/반딧불/꽃가루 + 발밑 스플래시) · 볼류메트릭 라이트(빛줄기·가로등 후광)**를, Phase 4에서 **속도 연동 모션 블러 · 시네마틱 컬러 그레이드(ACES Filmic + 환경별 LUT 틴트)**를 더해 3D 효과 12종을 완성했습니다. Phase 5(`side3d-1.0`)에서는 **좌>>우 횡스크롤(2D) 모드도 투명 배경 3D**로 렌더해, 사용자 배경 사진 위에 3D 트랙·비닐 토이·소프트 섀도우·파티클/빛줄기를 그대로 합성합니다. WebGL을 못 쓰면 기존 평면 2D / Canvas 2D로 자동 폴백합니다.

- **라이브**: https://githubjoshuapark.github.io/JoshuaRun/
- **저장소**: https://github.com/GithubJoshuaPark/JoshuaRun
- **라이선스**: MIT (`LICENSE`)
- **스택**: 정적 HTML + CSS + Vanilla JS 6모듈 (`index.html` + `css/joshua-run.css` + `js/jr-*.js`) + Phase 1+2+3+4+5 Three.js 로컬 ES 모듈 (`js/jr-zrun-three.js`, `js/vendor/three.module.min.js` + `three.core.min.js` r185.0 · CDN 0), Web Audio 합성음, Canvas 2D + WebGL2. 프레임워크·번들러·빌드·외부 오디오 파일 0

> 현재 구조·상수·DOM·저장소 키의 정본은 [`AGENTS.md`](AGENTS.md)입니다. 이 README는 개요이며, 아래 "1.0 시점 아카이브"보다 `AGENTS.md`가 우선합니다.

---

## 1. 현재 게임 (4.0)

- **시작 화면**: 얼굴(사진 업로드/되돌리기) · 러너 이름 · 목표 레벨(`3 / 5 / 10 / 15 / 20 / 끝없이`) · 배경(월페이퍼) · 이어하기 · 시작.
- **핵심 루프**: 카운트다운(3·2·1·RUN) → 좌우 이동·점프·더블 점프·빠른 낙하 → 장애물 회피·코인/별 수집·콤보·터보 → 레벨마다(15초) 장애물 해금·환경 변화.
- **2D ↔ 3D Z축 레이싱**: 목표 레벨이 10 이상 또는 끝없이일 때, 레벨 6~10은 3D Z축 레이싱(`#zrun-gl-canvas` WebGL / 폴백 `#zrun-canvas`, 레인 3개, 좌/점프/우 버튼), 11~15는 다시 2D, 16~20은 3D … 5레벨 주기로 시점이 바뀝니다.
- **Phase 1 · Three.js WebGL 코어(①②③)**: ① 타일링 fBM 프로시저럴 노이즈로 환경별(눈/설원, 얼음/빙판, 도로/아스팔트, 사막) 알베도·높이 텍스처를 실시간 생성, ② 3레인 바퀴 자국(6 grooves) 높이를 Sobel 변환한 `normalMap`, ③ 동일 UV `roughnessMap`(얼음 0.08~0.20 · 눈 0.72~0.92 · 바퀴 자국/도로 0.85~0.96). 3레인 원근 도로·사용자 얼굴 텍스처 러너·장애물 9종 3D 메시·헤미스피어/디렉셔널 조명. WebGL 초기화 실패·`webglcontextlost`·예외 시 자동으로 Canvas 2D로 폴백(검은 화면 0).
- **Phase 2 · 큐트 3D 리모델링 + ④AO ⑤HDRI ⑥소프트섀도우 ⑧눈 SSS**:
  - **러너**: 큰 둥근 머리 + 크림 베젤 림 + 얼굴 사진(`joshua-face.webp`) + 볼록 투명 유리 돔 하이라이트 + 볼터치, 둥근 비니 + 방울(pom-pom) + ear muff, 통통한 몸통/팔/다리 + 둥근 캔버스 스니커즈, 출렁이는 5분절 스카프 꼬리, 스쿼시&스트레치 달리기. 의상 roughness 0.56~0.70.
  - **토큰**: 베벨 골드 코인(`metalness 0.88`, `roughness 0.18` · 토러스 림 + 볼록 돔 + 엠보싱 별 + 글린트), 둥글게 부푼 5각 쿠션 별 + 골드 발광 림, 파워업 6종 = 글로시 유리 구슬(`MeshPhysicalMaterial` clearcoat 1 · roughness 0.08) 속 3D 아이콘.
  - **장애물 9종·프롭**: 콘·상자/큰 상자·장벽·폭탄·드론·새·다람쥐·워커 모두 둥근 캡슐/베벨 메시, 소나무는 3단 부푼 구형 수관 + 눈 뭉치 돔, 바위는 매끄러운 조약돌, 가로등·선인장 라운딩.
  - **④ AO**: 방사형 알파 그라디언트 접지 원반(러너·엔티티 102·프롭 인스턴스·좀비), 점프 높이에 따라 축소·페이드 + 도로 가장자리/바퀴 자국 AO.
  - **⑤ HDRI**: `PMREMGenerator` 절차적 Equirectangular 환경맵(설원/노을/은하수/파란 하늘)을 환경별 생성해 `scene.environment`에 적용 — 코인·유리 구슬·얼음 패치가 하늘을 반사.
  - **⑥ 소프트 섀도우**: `PCFSoftShadowMap` 요청(three r185는 `PCFShadowMap`+radius로 대체), `DirectionalLight` 그림자 맵 1024×1024 · `radius 4`, 러너·장애물·소나무·토큰 `castShadow`, 도로·지형 `receiveShadow`.
  - **⑧ 눈 SSS**: `onBeforeCompile` wrap-diffuse + rim subsurface tint(설원 `#cfe9ff` · 노을 `#ffe0c4`)를 눈 지형·소나무 눈 덮개·러너 림에 적용.
- **Phase 3 · 플래너 리플렉션 ⑦ + 3D 파티클 ⑨ + 볼류메트릭 라이트 ⑩** (Phase 3 당시 `version: 'phase3-1.0'` — 현재 `phase4-1.0`):
  - **⑦ 플래너 리플렉션**: 도로 평면 y=0을 반전한 `mirrorCamera`로 256×256 `WebGLRenderTarget`에 씬을 그리고, 도로 위 반투명 오버레이(`transparent` · `depthWrite:false`)에 Fresnel + 러프니스 맵 역수 얼음 마스크 `ShaderMaterial`로 투영 — winter 얼음 패치 뚜렷한 반사(`strength 0.48`) · night 젖은 노면 가로등/코인/러너 반사(`0.36`) · day 은은함(`0.12`) · desert 따뜻한 미세 신기루(`0.055`, 0.06 이하). 반사 렌더 중 도로·오버레이·볼륨·파티클을 숨겨 자기 반사 루프를 막고, 실패 시 `try/catch`로 안전 비활성.
  - **⑨ 환경별 3D 파티클 + 발밑 스플래시**: 부드러운 방사형 알파 스프라이트 `THREE.Points` 풀 — winter 눈보라 300 · desert 노을 금빛 모래 먼지 280 · night 반딧불/별가루 240 · day 꽃가루/보케 220 + 48개 재사용 스플래시 풀(달리기 발밑 눈가루·모래가루·물방울, 점프 착지 버스트 12개).
  - **⑩ 볼류메트릭 라이트**: 가산 `ShaderMaterial`(부드러운 그라디언트 + 시간 shimmer) 빛줄기 6개를 환경별 태양/달 방향으로 배치 — winter 블루화이트 · desert 복숭아·골드 · night 은빛 달빛 기둥 + 가로등 후광 콘 3개 · day 화이트골드.
- **Phase 4 · 속도 연동 모션 블러 ⑪ + 시네마틱 컬러 그레이드 ⑫ (12/12 완성)** (`version: 'phase4-1.0'`):
  - **단일 통합 후처리 패스**: 씬을 오프스크린 `WebGLRenderTarget`(drawing-buffer 크기·dpr 캡·최장변 2560·HalfFloat HDR·GPU는 MSAA 4)에 그리고 풀스크린 쿼드(`OrthographicCamera` + `ShaderMaterial`)로 합성. 리사이즈 시 RT 안전 갱신, 실패 시 `try/catch`로 직접 렌더 폴백.
  - **⑪ 속도 연동 모션 블러**: 중앙 소실점 기준 7-tap 방사형(zoom) 블러 + 내부 안전 반경 마스크(러너·얼굴 선명 보호, `0.185`·soft `0.155`). 실제 게임 속도(`getCurrentSpeed`)·`boostTimer`·터보·점프 수직속도(`runnerVy`)에서 `uBlurStrength`를 산출 — 일반 `0.002~0.005`, 부스트/고속 `0.015~0.028` 부드럽게 보간, 부스트 시 은은한 스피드라인 림 비녜트. 보조 훅 `JoshuaRunGL.setBoostBlur(amount)`.
  - **⑫ 시네마틱 컬러 그레이드**: 노출 + **ACES Filmic** 톤매핑 → sRGB → S-커브 대비 → 채도 → 환경별 분할 틴트(winter 블루화이트 섀도우+따뜻한 햇살 / desert 코랄·골드 하이라이트+바이올렛 섀도우 / night 딥 인디고 섀도우+네온 시안 하이라이트 / day 선명·청량 채도) → 비녜트. 중앙 얼굴 보호로 피부 톤 유지. 진단: `getInfo().postProcess`.
- **3D 바로 보기**: `?view=z3d` (예: `?view=z3d&env=snow` · `ice` · `night` · `sunset` · `desert` · `day`)로 접속하면 레벨 6 3D Z런을 바로 시작합니다(일반 흐름의 레벨 6 전환에는 영향 없음).
- **Phase 5 · `side3d-1.0` 좌>>우 횡스크롤 풀 3D (`viewMode === '2d'`, Lv.1~5 등)**:
  - **투명 배경 합성**: 같은 `WebGLRenderer({ alpha: true })`·같은 `#zrun-gl-canvas`·두 번째 `THREE.Scene`(background null, clear alpha 0)을 사용해, 사용자 배경 사진(`#wp-layer-a/b`)·스크림·스테이지 장식이 그대로 보이는 투명 캔버스 위에 3D를 합성합니다(`z3d`는 `scene.background` Color로 기존 불투명 HDR 파이프라인 100% 유지).
  - **기존 3D 에셋 재사용**: 부팅 시 1회 만든 비닐 토이 풀(러너 리그·코인·별·파워업 6종·장애물 9종·좀비 4마리·AO 원반)을 전환 시에만 두 씬 사이에 re-parent해서 그대로 공유합니다(재생성 0, 플레이 중 `createElement` 0).
  - **화면 px 1:1 카메라**: `SIDE_PX 0.02`(50px=1unit)·`FOV 40°`·`PITCH 14°`·지면선 82%(=`stageMetrics.groundY`)로 z=0 평면이 게임 좌표와 정확히 대응합니다(포트레이트 390×844·가로 844×390 자동 보정). 3D 트랙은 환경 4종의 절차적 알베도/소벨 노멀/러프니스(잔디·설원·사막·얼음 지면 + 점선 러닝 패스) + 뒤·앞 베벨 커브·네온 레일로 이루어지고 `distance`에 맞춰 흘러갑니다.
  - **소프트 섀도우·파티클·빛줄기**: PBR 방향광 `PCFShadowMap` 1024²·radius 4 + 점프 높이에 따라 축소·페이드되는 러너/엔티티 AO 원반, 은은한 보케 파티클(≤150)·발밑/착지 먼지(32)·가산 빛줄기 3개(배경 가독성을 해치지 않는 투명도).
  - **물리·판정·HUD 100% 보존**: 점프·더블점프·급강하·충돌·힙박스·점수·레벨·HUD·터치 버튼·스파크/팝·combo-pop은 무변경이며, 3D 레이어는 `entities`·`runnerY`·`getRunnerX()`를 읽기 전용으로 동기화합니다.
  - **자동 폴백**: WebGL 불가·`webglcontextlost`·렌더 예외·`forceSideFallback()` 시 `#stage.side-gl-active`가 빠지고 기존 flat DOM 2D(러너·지면·스티커 엔티티)가 그대로 보입니다. 진단: `JoshuaRunGL.getSideInfo()`(`version:'side3d-1.0'`).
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
│   ├── jr-zrun-three.js        # Phase 1+2+3+4+5 ES 모듈: window.JoshuaRunGL · Three.js WebGL 씬 · ①②③ PBR · 큐트 토이 · ④AO ⑤HDRI ⑥소프트섀도우 ⑧눈SSS · ⑦리플렉션 ⑨파티클 ⑩볼류메트릭 · ⑪모션블러 ⑫컬러그레이드 · side3d-1.0 투명 배경 횡스크롤 3D · 자동 폴백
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
- Phase 2 추가(`390×844` SwiftShader WebGL, 50/50 PASS): `?view=z3d&env=snow`·`env=sunset`에서 `version='phase2-1.0'` · PMREM HDRI 4환경(`scene.environment`·`environmentIntensity` day .75/night 1.05/desert .85/winter .95) · ⑤ AO(텍스처 128·엔티티 원반 102·프롭 인스턴스 80) · SSS 7재질(`#cfe9ff` 0.26 winter / `#ffe0c4` 0.20 desert) · 소프트 섀도(`PCFSoftShadowMap` 요청 → r185 `PCFShadowMap`, 1024², radius 4, 캐스터 612, 리시버 도로·지형) · 코인 `metalness 0.88`/`roughness 0.18`·4파트 · 별 bevel 0.15/0.17/5 · 파워업 `MeshPhysicalMaterial` clearcoat 1/roughness 0.08/6아이콘 · 러너 의상 roughness 0.56~0.70 · 풀 엔티티 102/메시 659 · 플레이 중 `createElement` 0 · 콘솔/페이지 에러 0 · 일반 레벨 6 전환 WebGL 활성 · 2D 모드 회귀 0 · 가로 844×390 넘침 0px. (r185 `PCFSoftShadowMap` 폐기 예고 경고 1회는 정상)
- Phase 3 추가(`390×844` SwiftShader WebGL, 72/72 PASS — WebGL/Phase 3 57 + 2D·폴백·레벨6·가로 회귀 15): `?view=z3d&env=snow|sunset|night`에서 `version='phase3-1.0'` · ⑦ 리플렉션(256² RT, winter 0.48 / night 0.36 / day 0.12 / desert 0.055, `renderedCount` 증가, 4환경 전환 적용) · ⑨ 파티클(winter 300 · desert 280 · night 240 · day 220, 스플래시 48 · 발밑 방출 · 착지 버스트) · ⑩ 볼류메트릭(빛줄기 6 · night 가로등 후광 콘 3 표시, winter/sunset/day 0) · 플레이 중 `createElement` 0 · 콘솔/페이지/요청 에러 0 · 가로 넘침 0px · 컨텍스트 손실 및 WebGL 비활성 자동 2D 폴백 · 기본 2D 회귀 0 · 일반 레벨 6 전환 WebGL 활성 · 가로 844×390 넘침 0px. 스크린샷 `downloads/jr-phase3-{snow,sunset,night}-390.png`.
- Phase 4 추가(`390×844` SwiftShader WebGL, 94/94 PASS — 메인 79 + 2D·폴백·레벨6·가로 회귀 15): `?view=z3d&env=snow|sunset|night`에서 `version='phase4-1.0'` · `postProcess.enabled=true`·`failed=false`·`toneMapping='aces'` · 환경별 `gradeEnv`·`vignette`·`grade`(노출·대비·채도·틴트·섀도우/하이라이트 틴트) 전환(day/night/desert/winter) · `rtSize` 780×1688(dpr 2 캡)·리사이즈 1688×780 왕복 갱신 · 일반 주행 `blurStrength 0.0038`(0.002~0.005) → ⚡ boost `0.0256`(boostFactor 0.89) → 터보 중간값 → 감쇠 복귀 · 점프 `runnerVy` 소폭 증가(0.0041→0.0057) · `setBoostBlur(1)` 훅 0.0244·해제 복귀 · Phase 1~3 회귀 전 항목 통과 · 플레이 중 `createElement` 0 · 콘솔/페이지/요청 에러 0 · 가로 넘침 0px · 컨텍스트 손실·WebGL 비활성 자동 2D 폴백 · 기본 2D 회귀 0 · 일반 레벨 6 전환 WebGL 활성. 스크린샷 `downloads/jr-phase4-{snow,sunset,night}-390.png`.
- Phase 5(`side3d-1.0`) 추가(`390×844` · `844×390` SwiftShader WebGL, 92/92 PASS — side3d 메인 31 + z3d/폴백/전환/가로 회귀 61): 좌>>우(2D) 모드에서 `JoshuaRunGL.isSideActive()===true`·`getSideInfo().version==='side3d-1.0'`·`alpha` 컨텍스트·clearAlpha 0 · 배경 사진 투명 보존(flat 기준 픽셀 최대 차 2) · 3D 트랙 PBR 맵 4환경 전환·스크롤 · 러너 3D 리그(얼굴 텍스처·screenPx 86·점프 `runnerY`→worldY 1:1·그림자 축소/페이드) · 엔티티 풀 매핑·착지 먼지·파티클/빛줄기 · 플레이 중 `createElement` 0 · 에러 0 · 넘침 0px · 일시정지/재개 · `z3d` 3환경 회귀(phase4-1.0·12/12, `sceneChildren` 251↔41 왕복) · WebGL 비활성·컨텍스트 손실·`forceSideFallback` 시 flat DOM 폴백 · 레벨 6/11/16 전환 · 가로 844×390. 스크린샷 `downloads/jr-side3d-{start,play,z3d-snow}-390.png`.
- 가로 844×390에서 시작·플레이·일시정지 화면이 잘리지 않는지 확인.
- 절차: `.agents/skills/verify-mobile-390/SKILL.md`, 튜닝·풀링 규칙: `.agents/skills/game-tuning-and-pooling/SKILL.md`.
