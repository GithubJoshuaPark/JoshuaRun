# 00 · 디자인·UI 전역규칙 (Joshua Run)

> **이 문서의 성격**: 반드시 지켜야 할 **규칙(MUST / MUST NOT)** 체크리스트다.
> 화면 구조·DOM ID·상수·저장소 키 같은 **사실**은 [`../../AGENTS.md`](../../AGENTS.md), 실행 순서는 `.agents/skills/`를 본다.
> 적용 시점: `index.html`(마크업)·`css/joshua-run.css`(스타일)·`js/*.js`(로직)의 게임 UI·아이콘·OG·공유 카드·문구를 만들거나 고칠 때 **항상**.

---

## 1. 최상위 디자인 원칙 (2026-12-19 확정 — 전 프로젝트 공통)

- [ ] **극단적 UI를 추구한다.** 플레이 중 화면에는 게임 그 자체 + 최소 HUD(점수·하트·레벨·일시정지)만. 보조 기능(월페이퍼·음소거·공유·도전장 등)은 시작 화면·일시정지·결과 오버레이로 접는다.
- [ ] **중복·반복을 지양한다.** 같은 기능(예: 음소거, 홈 이동)을 두 화면에 중복으로 두지 않는다. 이미 같은 목적의 버튼이 있으면 새로 만들지 않는다.
- [ ] **모든 요소에 명확한 존재·기능의 이유와 설명력이 있어야 한다.** 왜 이 HUD 요소/버튼/오버레이가 이 화면에 있는지 한 문장으로 못 답하면 넣지 않는다.
- [ ] **심미적 아름다움도 함께 추구한다.** 스티커(두꺼운 검정 외곽선·파스텔·팝 타이포) 톤과 부드러운 모션은 유지하되 정보의 층을 걷어낸다.
- [ ] **단계적 원자적 개발**: 수정 전 원인 분석과 단계 표. "n차 마감"은 그 시점을 버전으로 확정.

---

## 2. 화면 구조 불변식

- [ ] **플레이 HUD는 최소**: `#hud-score` · `#hud-hearts` · `#hud-level` · `#btn-pause`(+ 조건부 `#turbo-edge-wrap`, `#challenge-bar`, `#zombie-warning`, `#gold-rush-banner`, `#view-shift-banner`). 새 상시 HUD를 추가하지 않는다.
- [ ] **조작**: 세로에서는 오른쪽 하단 엄지 점프 패드(`#btn-jump-pad`) + 빠른 낙하(`#btn-fastfall`); 3D Z런에서는 `#zrun-controls`(`#btn-z-left` ◀ · `#btn-z-jump` ▲ · `#btn-z-right` ▶)가 `mode-z3d`에서만 보인다. 키보드(Space/←→/P/M) 유지.
- [ ] **선택지는 순환토글 우선**: 목표 레벨 알약(`3/5/10/15/20/끝없이`, `#target-pills`)처럼 한 줄에 제한된 개수만 둔다. 선택지가 많아지면 나열 대신 순환 버튼으로 접는다.
- [ ] **선택지를 한 번에 나열해 고르게 하지 않는다** — 버튼 하나를 먼저 두고, 누른 뒤에 갈래를 보여 준다.
- [ ] **오버레이 우선순위**: 시작 → 카운트다운 → 플레이 → (일시정지 | 게임오버 | 목표 달성). 오버레이가 떠 있을 때 뒤의 게임 입력이 새지 않도록 `GameState.screen`으로 가드한다.
- [ ] 아이콘·OG 썸네일에 **숫자/고정 텍스트를 넣지 않는다**(3D 파스텔 캐릭터 계열 유지).

---

## 3. 모바일 화면 · 터치 (세로 390×844 + 가로 844×390)

- [ ] **세로 390×844를 먼저** 확인하고, 가로 844×390(`@media (max-height: 500px) and (orientation: landscape), (max-height: 460px)`)에서도 설정·일시정지·게임오버·목표 달성이 잘리지 않는지 본다.
- [ ] `viewport`(`width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover`), `touch-action: manipulation`(게임 무대는 `touch-action: none` 허용), 전역 `user-select: none`(이름 입력 `.name-input`은 예외로 `user-select: text`) 유지.
- [ ] 터치 타깃 44px 이상(가로 모드 축소 규칙 포함). `env(safe-area-inset-*)`로 노치·홈 인디케이터를 피한다.
- [ ] 가로 넘침 0px: `documentElement.scrollWidth <= 390`(세로) / `<= 844`(가로).

---

## 4. 색 · 테마 · 타이포그래피

- [ ] 기본 무대 색은 `theme-color #2a1e5c`. 바이옴(`html[data-biome="dawn|sunset|neon|cosmos"]`)·환경(`data-env="day|night|desert|winter"`)·날씨(`data-weather`)에 따라 CSS 변수가 바뀐다. 새 요소는 네 환경 모두에서 대비(4.5:1 수준)를 확인한다.
- [ ] 폰트: 타이틀 `Luckiest Guy`, 본문 `var(--font-body)`(Space Grotesk / Noto Sans KR). Google Fonts가 없어도 시스템 폴백으로 읽혀야 한다.
- [ ] **공통 컴포넌트 현황**: 이 게임에는 `FontSelect`·`PickleFontSize`·`PrjBtnStyle`이 아직 연결돼 있지 않다. 새로 도입한다면 ① 원본(`shared-components` 계열)을 `assets/`로 복사해 오고 ② 글씨체는 `--app-font` CSS 변수로 전면 상속(`button, input, textarea, select, a { font-family: inherit; }` + `var(--app-font, …)`) ③ 저장 키는 `jr_*` 접두사로 프로젝트 전용 ④ `PrjBtnStyle`이 적용된 버튼은 `prj-btn-style.js`를 쓰는 규칙을 따른다. 도입 없이도 **새 버튼·입력에 이중 `font-family` 하드코딩은 금지**한다(기존 `var(--font-body)`·상속 사용).
- [ ] 텍스트는 iOS Safari 더블 탭·확대 없이 한 줄로 읽혀야 한다(`white-space: nowrap`이 필요하면 잘림 대비).

---

## 5. 버튼 · 피드백 · 사운드

- [ ] 버튼은 기존 스티커 버튼 톤(`.btn-action`, `.btn-press`, `.lang-btn`, `.lang-pill`, `.zrun-ctrl`)을 재사용한다. 새 글래스/그라데이션 버튼을 임의로 만들지 않는다.
- [ ] 누름 피드백(스케일·그림자·`pressed` 클래스)과 Web Audio 클릭음(`SFX.click()`)을 유지한다. 사운드는 `GameState.muted`를 존중한다.
- [ ] 사운드는 사용자 제스처 뒤에만. `AudioContext`가 `suspended`/`interrupted`면 `ensureAudio()`가 `resume()`을 재시도한다(첫 제스처 언락 유지).
- [ ] 주요 행동은 화면당 하나: 시작=`#btn-start-play`, 일시정지=`#btn-resume`, 게임오버=`#btn-go-again`(부활은 보조), 목표 달성=`#btn-suc-again`.

---

## 6. 캐시 · 저장 · `🧹 로컬캐시 초기화` 규칙

- [ ] 이 게임은 **Service Worker·캐시 초기화 버튼이 없다**. 도입한다면: ① 캐시 이름에 버전(`jr-v1`)을 넣고 ② `🧹 로컬캐시 초기화`는 `caches.keys()` 삭제 + SW 해제 + `?_cb=` 캐시 우회 새로고침만 하고 ③ **아래 사용자 데이터는 절대 지우지 않는다**.
- [ ] **보존 대상 `localStorage` 키**: `jr_best_v1`, `jr_lang_v1`, `jr_target_v1`, `jr_face_v1`, `jr_runner_name_v1`, `jr_wallpapers_v1`, `jr_muted_v1`, `jr_resume_v1` — 얼굴·배경 사진은 사용자 자산이므로 어떤 초기화 버튼도 이 키들을 지우면 안 된다. 별도 "기록 초기화"가 필요하면 버튼 이름·확인 단계·대상 키를 명시한다.
- [ ] `btn-reset-face`(원래 얼굴로 되돌리기)처럼 기존에 있는 초기화 동작은 그 대상(`jr_face_v1`만)을 유지한다.

---

## 7. 모션 · 접근성

- [ ] `prefers-reduced-motion: reduce`에서는 장식 모션(별 반짝임·배경 흐름·컨펀티·화면 흔들림)만 줄이고 핵심 피드백(점프·피격·점수)은 유지한다.
- [ ] 이동 애니메이션은 `translate3d`/WAAPI 우선. `@keyframes` 안에서 CSS 변수 `calc()` 조합 금지. 같은 속성에 CSS `@keyframes`와 JS 애니메이션을 이중 적용하지 않는다(스파크 이중 애니메이션 사고 사례).
- [ ] 버튼에는 `aria-label`(아이콘 전용 버튼), HUD에는 의미 있는 라벨(`#hud-hearts aria-label="Lives"` 등)을 유지한다. 새 버튼은 접근 가능한 이름을 가진다.

---

## 8. UI 변경 커밋 전 체크리스트 (복사해 사용)

```text
- [ ] 1. 플레이 HUD에 새 상시 요소를 추가하지 않았는가? 첫 화면이 게임에 집중되는가?
- [ ] 2. 새 요소의 존재 이유를 한 문장으로 설명할 수 있는가? 기존 버튼·기능과 중복되지 않는가?
- [ ] 3. 선택지가 많으면 순환토글로 접었는가?
- [ ] 4. 세로 390×844 + 가로 844×390에서 잘림·겹침·가로 넘침 0px인가?
- [ ] 5. 새 버튼·입력이 기존 스티커 버튼 톤과 폰트 상속(var(--font-body)/inherit)을 따르는가?
- [ ] 6. 바이옴·환경·날씨 4종 조합에서 글자 대비가 읽히는가?
- [ ] 7. 소리가 사용자 제스처 뒤에만 나고 mute(jr_muted_v1)를 존중하는가?
- [ ] 8. 새로 초기화 기능을 추가했다면 jr_* 사용자 데이터(얼굴·배경·이름·기록)를 지우지 않는가?
- [ ] 9. prefers-reduced-motion에서 장식 모션만 줄었는가?
- [ ] 10. .agents/skills/game-tuning-and-pooling/SKILL.md와 verify-mobile-390/SKILL.md 체크를 통과했는가?
```
