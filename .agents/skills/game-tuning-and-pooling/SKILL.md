---
name: game-tuning-and-pooling
description: Joshua Run의 index.html + css/ + js/ 6모듈 구조에서 상수·스폰·오브젝트 풀(고정 322노드, 플레이 중 createElement 0건)·ResizeObserver 치수 캐시·translate3d·2D↔3D Z축 레이싱·환경/날씨/바이옴을 안전하게 튜닝하고, 세로 390×844 & 가로 844×390에서 검증한 뒤 배포·대시보드 동기화까지 하는 레시피.
---

# game-tuning-and-pooling — 게임 튜닝 · 풀링 · 2D↔3D 작업 레시피

**언제**: 난이도·속도·점수·스폰·장애물·파워업·좀비·2D↔3D 전환·환경/날씨/바이옴·월페이퍼·이어하기 등 게임 로직을 건드릴 때.
**먼저 읽는다**: [`../../../AGENTS.md`](../../../AGENTS.md) §3(상태·상수·풀링·치수 캐시·2D↔3D·DOM), [`../../rules/00-design-ui.md`](../../rules/00-design-ui.md), [`../../rules/01-deploy-and-verify.md`](../../rules/01-deploy-and-verify.md).

**철칙**
1. **무빌드 정적 분리 구조**다 — 마크업은 `index.html`, 스타일은 `css/joshua-run.css`, 로직은 `js/` 6모듈(로드 순서·역할 경계는 `AGENTS.md` §2.1). 클래식 스크립트가 전역 스코프를 공유하므로 새 전역 이름을 함부로 만들지 않고, 빌드·테스트가 없으니 수정→실화면 검증이 유일한 안전망이다.
2. **플레이 중 `createElement` 0건** — 새 엔티티는 반드시 기존 풀에서 꺼내 쓴다.
3. **게임 루프에서 레이아웃 읽기 금지** — `stageMetrics`(ResizeObserver 캐시)를 쓴다.
4. 위치 이동은 `translate3d`, 이펙트 수명은 `FX_TIMING` 타이머로 회수(`hidePoolEl`).
5. 상수·키·DOM·풀 수를 바꾸면 **같은 커밋에서 `AGENTS.md`를 갱신**한다.

---

## 1. 코드 위치 찾기 (줄 번호는 변한다 — 이름으로 grep)

```bash
grep -rn "const GameState" js/                          # js/jr-config-i18n.js
grep -rn "const POOL_SIZES\|const OBS_DEFS\|const POWERUP_DEFS\|const FX_TIMING" js/   # jr-config-i18n.js
grep -rn "function initPools\|function initZombieChasers\|function acquire\|function release\|function hidePoolEl" js/   # jr-engine.js
grep -rn "function spawnObstacle\|function spawnPowerup\|function spawnCollectible\|function spawnSparkBurst" js/      # jr-engine.js
grep -rn "function syncStageMetrics\|function initStageMetricsSync\|const stageMetrics" js/                           # jr-engine.js
grep -rn "function viewModeForLevel\|function zRunEnabled\|function applyViewMode\|function switchViewMode\|function updateZ3d\|function renderZ3d" js/   # jr-zrun-weather.js
grep -rn "const ENV_CYCLE\|const WEATHER_CYCLE\|const BIOMES\|function setBiome\|function applyEnvWeather" js/       # BIOMES만 jr-dom-ui.js
grep -rn "function gameLoop\|function startRun\|function triggerGameOver\|function triggerSuccess\|function reviveRun" js/   # jr-engine.js
grep -rn "const STORAGE = {" js/                          # jr-config-i18n.js
grep -rn "document.createElement" js/                    # 부팅/설정 UI 외에 없어야 한다
```

## 2. 변경 계획 표를 먼저 만든다 (한 단계 = 한 변경)

예:

| 단계 | 대상(상수/함수) | 변경 | 검증 |
|---|---|---|---|
| 1 | `POOL_SIZES` | coin 96→120 | 풀 노드 수 346, 플레이 중 `createElement` 0, 60초 플레이 |
| 2 | `spawnObstacle` | 새 장애물 `laser` 해금 레벨 | 해당 레벨 도달 확인, 충돌 |
| 3 | `AGENTS.md` | 상수 표·노드 수 갱신 | 문서 diff |

## 3. 상수·난이도 튜닝

- 수치(중력·점프·속도·스폰 간격·점수·지속시간)는 **상수(`UPPER_SNAKE`)로 뽑아 둔 값만** 바꾼다. 함수 본문에 매직 넘버를 새로 박지 않는다.
- 레벨은 `1 + floor(elapsedActive / 15)`(카운트다운·일시정지 제외). 이 간격을 바꾸면 `AGENTS.md` §3.1·§3.2 표를 고친다.
- 목표 레벨 알약(`3 / 5 / 10 / 15 / 20 / 끝없이`)과 `jr_target_v1` 허용 리터럴을 함께 본다.
- `prefers-reduced-motion`·가로 모드 미디어쿼리(`max-height: 500px`)에서 새 UI가 잘리지 않는지 확인.

## 4. 오브젝트 풀링 규칙 (새 엔티티·이펙트를 추가할 때)

현재 풀 = **322노드**: `coin 96 + star 40 + obs(9종×4=36) + powerup(6종×3=18) + spark 96 + pop 32 = 318` + `zombie-chaser 4`.

**새 장애물 종류를 추가하는 순서**
1. `OBS_DEFS`에 항목 추가: `{ cls: 'obs-<kind>', w, h, html: '<div…>' }`.
2. CSS에 `.obs-<kind>` 스타일 추가(다른 바이옴·환경에서 보이도록 색 대비 확인).
3. `pools.obs`에 `{ free: [], all: [] }` 추가. `initPools()`가 `Object.keys(OBS_DEFS)`를 돌며 `POOL_SIZES.obsPerKind`개를 자동 생성한다.
4. 생성 함수(`createObstacleEntry`)가 `entitiesLayer.appendChild(el)`만 하고, 등장·퇴장은 **`acquireObstacle(kind)` / `releaseObstacle(entry)`**로만 한다.
5. 스폰 로직(`spawnObstacle`)에서 `acquireObstacle`이 `null`이면(풀 고갈) 그 프레임은 건너뛴다. `createElement`로 대체하지 않는다.
6. 3D Z런에서도 등장해야 하면 `zSpawnObstacle`/`zAcquireObstacle` 계열을 같은 풀 위에서 확장한다.
7. `AGENTS.md` §3.2·§3.3의 장애물 목록과 노드 수를 갱신한다.

**풀 크기 계산 공식**
```text
총 노드 = POOL_SIZES.coin + POOL_SIZES.star
        + len(OBS_DEFS) × POOL_SIZES.obsPerKind
        + len(POWERUP_DEFS) × POOL_SIZES.powerupPerKind
        + POOL_SIZES.spark + POOL_SIZES.pop
        + ZOMBIE_CHASER_COUNT
```
- 풀 크기를 늘리면 부팅 DOM이 늘어난다(390px 모바일 메모리·초기 렌더 비용). 필요한 만큼만 늘리고 `AGENTS.md` 숫자를 맞춘다.
- 이펙트 `spark`/`pop`은 `acquireEffect` → `scheduleEffectRelease(entry, FX_TIMING.sparkRelease|popRelease)` → `hidePoolEl` → `releaseEffect`. 타이머 중복 회수 주의.

**금지 패턴**
- ❌ `spawn*` 안에서 `document.createElement('div')` 또는 `el.remove()`.
- ❌ 풀 엔트리를 `pool.all`에서 `splice`/`delete` — `free`/`all` 배열과 `active` 플래그만 쓴다.
- ❌ `hidePoolEl` 없이 `display:none`만 하거나 WAAPI 애니메이션을 취소하지 않고 재사용.
- ❌ 같은 `.el`에 CSS `@keyframes`와 `el.animate()`를 동시에 걸기.

## 5. 치수 캐시 · 레이아웃·이동

- `stageMetrics`는 `syncStageMetrics()` + `ResizeObserver`(`initStageMetricsSync`)로만 갱신한다. `groundY = round(h*0.82)`, `runnerX = round(w*0.22)`.
- 게임 루프·렌더에서 `getGroundY()`/`getRunnerX()`(캐시)를 쓰고 `clientWidth`/`clientHeight`/`getBoundingClientRect`를 직접 부르지 않는다.
- 엔티티 이동은 `el.style.transform = 'translate3d(Xpx,Ypx,0)'`. 레이아웃을 유발하는 `left`/`top`/`width` 애니메이션 금지.
- 캔버스: `resizeZCanvases()`가 DPR 반영 크기를 설정하고 `setTransform(dpr,0,0,dpr,0,0)` 사용. 리사이즈마다 새 캔버스 컨텍스트를 만들지 않는다.

## 6. 2D ↔ 3D Z축 레이싱 · 환경/날씨/바이옴

- **활성 조건**: `zRunEnabled()` = `targetLevel === 'endless' || Number(targetLevel) >= 10`.
- **시점 결정**: `viewModeForLevel(level)` = `idx = floor((max(1,level)-1)/5)`; 홀수면 `'z3d'`, 짝수면 `'2d'`. 즉 L1~5 2D, L6~10 3D, L11~15 2D, L16~20 3D…
- 전환은 `switchViewMode(newMode)` → `applyViewMode(mode,{invuln:1.5, clear:true, resetTimers:true})`. 전환 중 엔티티를 비우고(`clearEntities`) 풀로 반환한다. `data-view`, `.mode-z3d`, `.view-z3d`, `#zrun-controls` 표시를 함께 맞춘다.
- 레인: `lane` 0/1/2, `changeLane(dir)`로 보간(`laneX`). `Z_HIT_LANE`(0.55)로 충돌/수집 폭을 판정.
- 환경·날씨: `envForLevel(level)`=`(level-1)%4` → `ENV_CYCLE`, `weatherForLevel(level)` → `WEATHER_CYCLE`. `applyEnvWeather`가 `data-env`/`data-weather`와 `initWeatherParticles`를 갱신.
- 바이옴: `setBiome(level)` → `BIOMES[min(3, level-1)]` → `data-biome`.
- **깊은 확인(3D 전환 실화면)**: 저장소 원본을 건드리지 말고 저장소 밖 임시 복사본에서 레벨 간격을 줄여 빠르게 확인한다.
  ```bash
  rm -rf /tmp/jr-fast && mkdir -p /tmp/jr-fast && cp -r <repo>/* /tmp/jr-fast/
  # 임시 복사본에서만: 레벨 간격 15 → 1 (두 곳: gameLoop의 newLevel, 필요 시 표시 로직)
  sed -i 's/elapsedActive \/ 15/elapsedActive \/ 1/g' /tmp/jr-fast/js/jr-engine.js   # 2026-12-21 분리 이후 레벨 계산은 jr-engine.js에 있다
  (cd /tmp/jr-fast && python3 -m http.server 8100 &) ; # 8100에서 390×844로 플레이 → L6에서 data-view=z3d, L11에서 2d 복귀 확인
  ```
  임시 복사본은 검증 후 지우고 **원본 `js/jr-engine.js`(또는 어떤 저장소 파일)에도 절대 반영하지 않는다.** 분리 구조에서는 원본을 건드리지 않고 Playwright에서 플레이 중 `GameState.elapsedActive = 74.9`(`jr_target_v1="10"`)로 레벨 6 전환을 바로 확인할 수도 있다.

## 7. 검증 → 배포 → 대시보드 동기화

1. `python3 -m http.server 8000` → [`../verify-mobile-390/SKILL.md`](../verify-mobile-390/SKILL.md) 스크립트로 세로 390×844 + 가로 844×390 검증(콘솔 에러 0, 가로 넘침 0, **플레이 중 createElement 0건**, 풀 노드 수).
2. 게임 로직을 크게 바꿨다면 60~90초 연속 플레이(레벨 5~6 도달)로 프레임 드랍·예외·메모리 증가가 없는지 본다(콘솔 에러 0 유지).
3. `main`에 커밋·푸시(→ `../../rules/01-deploy-and-verify.md`), raw MD5·라이브 HTTP 200·라이브 Playwright 재검증.
4. `pickle-prjs-dash-board/data/dashboard.json` 동기화: `projects[id="joshua-run"]`의 `commitsCount`(실제 `main` 커밋 수)·`lastUpdated`·`summary`/`highlights`/`tags`, `timeline[]` 맨 앞에 새 항목(`projectId:"joshua-run"`), `meta.updatedAt` → `python3 scripts/validate_tokens.py` 0건 → 대시보드 배포.

## 8. 복사용 체크리스트

```text
- [ ] 변경 계획 표(단계·대상·검증)를 먼저 만들었다
- [ ] 변경을 AGENTS.md §2.1 모듈 경계에 맞는 파일에 넣었다 (상수는 jr-config-i18n.js, 오디오는 jr-audio.js, Z런·날씨는 jr-zrun-weather.js, 엔진은 jr-engine.js, 이벤트/부팅은 jr-boot.js, 마크업은 index.html, 스타일은 css/joshua-run.css)
- [ ] 새 전역 이름(최상위 const/let/function)이 기존 289개 선언·window 속성과 충돌하지 않는다
- [ ] 수치는 상수로만 바꿨고 AGENTS.md 상수 표를 갱신했다
- [ ] 새 엔티티/이펙트는 pools에 추가하고 acquire/release만 사용한다 (createElement 0)
- [ ] 풀 노드 수 공식과 AGENTS.md §3.3 숫자가 일치한다
- [ ] 게임 루프에서 clientWidth/Height·getBoundingClientRect를 읽지 않는다 (stageMetrics 캐시)
- [ ] 이동은 translate3d, 이펙트는 FX_TIMING·hidePoolEl로 회수
- [ ] 2D↔3D 전환 조건(viewModeForLevel/zRunEnabled)을 바꿨다면 AGENTS.md §3.5 갱신 + /tmp 임시 복사본으로 L6·L11 전환 확인
- [ ] 환경·날씨·바이옴 4종에서 HUD·장애물 대비 확인
- [ ] 세로 390×844 + 가로 844×390 Playwright: 콘솔 에러 0 · 넘침 0 · 플레이 중 createElement 0 · 풀 ≥ 322
- [ ] main 커밋·푸시 → raw MD5 · 라이브 HTTP 200 · 라이브 Playwright
- [ ] 대시보드 dashboard.json 동기화 → validate_tokens 0건 → 재배포
- [ ] 소유자 메뉴(Settings/Environments/Pages 등)를 한 번도 열지 않았다
```
