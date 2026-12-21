# 01 · 배포·검증 전역규칙 (Joshua Run)

> **이 문서의 성격**: 어겨서는 안 되는 **규칙**이다. 실제 명령·스크립트·합격 기준은 `.agents/skills/verify-mobile-390/SKILL.md`·`.agents/skills/game-tuning-and-pooling/SKILL.md`, 배포 대상·URL·키·상수는 [`../../AGENTS.md`](../../AGENTS.md)에 있다.
> 적용 시점: `main`에 무엇이든 올리기 전후 **항상**.

---

## A. 절대 금지 (위반하면 작업을 멈추고 사용자에게 보고)

- [ ] **GitHub 원격 저장소의 소유자 전용 메뉴는 절대 열지 않는다.** `Settings`, `Environments`, `Secrets`, `Pages` 설정 화면, `Collaborators`, `Branches` 보호 규칙, Actions 설정 — URL 직접 입력·클릭·스크린샷 모두 금지. Pages 활성화·설정 변경이 필요하면 사용자에게 요청한다.
- [ ] 허용 원격 조작은 **`main` 브랜치 파일 업로드/커밋·푸시**, 공개 URL·`raw.githubusercontent.com`·공개 GitHub API 읽기뿐이다. (`git`/`gh`는 사용자의 GitHub 연결로 이미 로그인돼 있다.)
- [ ] `tmp/`·임시 검증 스크립트·스크린샷·디버그 파일을 저장소에 커밋하지 않는다(검증 스크립트는 저장소 밖).
- [ ] API 키·토큰·비밀번호를 어떤 파일에도 넣지 않는다.
- [ ] 서버의 **절대경로**(홈 디렉터리·작업 폴더 루트를 가리키는 `/Users/…`, `/home/…` 같은 경로)를 남기지 않는다.
- [ ] `LICENSE`(MIT, `Copyright (c) 2026 Joshua Park`) 유지. 공개 저장소는 fork/clone 자유·원본 `main` 보호 전제.
- [ ] 저장소 **루트** 기준으로 올린다(`index.html`·`manifest.webmanifest`·아이콘·OG는 루트, `css/joshua-run.css`는 `css/`, `js/*.js` 6개는 `js/`, `assets/joshua-face.webp`는 `assets/`에 정확히 하나). `docs/`는 저장소 미추적(로컬 전용)이므로 올리지 않는다.
- [ ] 다른 저장소의 변경을 이 저장소 커밋에 섞지 않는다. 대시보드 동기화는 별도 단계(D).

---

## B. 0단계 — 모든 화면 작업의 기본 필수 사항

- [ ] **공유 미리보기**: `og:title`, `og:description`, `og:image`(`https://githubjoshuapark.github.io/JoshuaRun/og-image.png`, **1200×630**), `og:url`, `twitter:card=summary_large_image`, `twitter:image` 유지.
- [ ] **홈 화면 아이콘 세트**: `apple-touch-icon.png`(180×180), `icon-192.png`, `icon-512.png`, `favicon-32.png`, `manifest.webmanifest`(`start_url:"./index.html"`, `orientation:"portrait"`, `theme_color:#2a1e5c`, `any maskable`), `apple-mobile-web-app-title`, `theme-color`. 아이콘·OG에 숫자/고정 텍스트 금지(3D 파스텔 캐릭터 계열 유지).
- [ ] **Service Worker**: 이 저장소는 `sw.js`가 없다. 도입하지 않는 한 캐시 버전 항목은 해당 없음. 도입 시 `CACHE_NAME` 버전업과 캐시 초기화 규칙(00-design-ui §6)을 함께 추가한다.
- [ ] **극단적 UI 단순화·390×844 + 가로 844×390**: `.agents/rules/00-design-ui.md` 체크리스트 통과.
- [ ] **모션/터치**: 더블 탭 확대 방지(`user-scalable=no`, `touch-action: manipulation`, 무대 `touch-action: none`), `prefers-reduced-motion` 장식 모션 축소, iOS `AudioContext.resume()` 재시도, `viewport-fit=cover` + `env(safe-area-inset-*)`.
- [ ] **다국어**: `ko`/`en` — 새 문구는 `I18N.ko`·`I18N.en` 양쪽에 넣는다(한쪽만 넣으면 `t()`가 undefined를 반환한다). 시작 화면 `한/En`(`#btn-lang-ko`/`#btn-lang-en`)·`?lang=`·`<html lang>` 동기화 유지.
- [ ] **개인정보 문구**: 얼굴·배경 사진은 기기에만 저장된다는 안내(`facePrivacy` 등) 유지.

---

## C. 배포 1~4단계 (공개 저장소 표준 절차)

1. **1단계 (사용자)**: 새 공개 저장소 생성·URL 전달. (이 저장소는 이미 존재)
2. **2단계 (에이전트)**: 앱 내 GitHub 연동/로그인 카드 없이 브라우저에서 Google 로그인 화면을 바로 사용자에게 넘긴다(세션 살아 있으면 즉시 진행).
3. **3단계 (사용자)**: Google 로그인 후 `"I done"`.
4. **4단계 (에이전트)**:
   - `README.md` 최신 유지, 변경 파일을 `main`에 올린다 → `git push origin main`, 막히면 GitHub 웹 업로드(`https://github.com/GithubJoshuaPark/JoshuaRun/upload/main`; 하위 폴더는 `/upload/main/assets`처럼 경로 지정; 한 번에 100파일 제한).
   - 소유자 메뉴는 열지 않는다.
   - 공개 URL HTTP 200, 핵심 기능, **콘솔 에러 0건**, **로컬-원격 MD5 일치** 확인(E).
   - 대시보드 동기화(D).
   - 재배포 후 옛 버전이 보이면 홈 화면 앱·탭을 완전히 닫았다 다시 열도록 안내한다(서비스 워커가 없어도 Pages HTTP 캐시가 남을 수 있다).

> `raw.githubusercontent.com`·Pages가 업로드 직후 몇 분간 404/구버전을 줄 수 있다. 1회 404로 실패 판단하지 말고 20~40초 간격으로 2~3회 재확인(2026-12-11 이 게임에서 404 두 번 뒤 세 번째에 200이 됐다).

---

## D. 대시보드 동기화 (필수)

- [ ] 배포 후 `pickle-prjs-dash-board/data/dashboard.json`을 갱신한다: `projects[id="joshua-run"]`의 `commitsCount`(GitHub 실제 `main` 커밋 수) · `commitSeries` · `lastUpdated` · `goalProgress` · `summary`/`highlights`(새 버전 기능 반영) · `tags`, `timeline[]` 맨 앞에 새 항목(`category:"project"`, `projectId:"joshua-run"`), `meta.updatedAt`.
- [ ] `summary`·`title`·`timeline.title`은 명사형 토큰화(백틱 금지·서술형 종결 금지·길이 상한)를 지킨다.
- [ ] 대시보드에서 `python3 scripts/validate_tokens.py` 0건 → 대시보드 배포 → 라이브 확인(그 저장소의 규칙·스킬).

---

## E. 이중 검증 기준 (로컬 + 라이브)

- [ ] **로컬**: `python3 -m http.server 8000` → 390×844 Playwright로 세로 시작/플레이/일시정지/게임오버/목표 달성, 필요 시 844×390 가로, 콘솔 에러 0, 가로 넘침 0px, **플레이 중 `createElement` 0건** (→ `../skills/verify-mobile-390/SKILL.md`, `../skills/game-tuning-and-pooling/SKILL.md`).
- [ ] **원격 파일**: `raw.githubusercontent.com/GithubJoshuaPark/JoshuaRun/main/<path>` HTTP 200 + 로컬 MD5 일치. 최소 대상: `index.html`, `css/joshua-run.css`, `js/jr-config-i18n.js`·`js/jr-audio.js`·`js/jr-dom-ui.js`·`js/jr-zrun-weather.js`·`js/jr-engine.js`·`js/jr-boot.js`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `.agents/rules/*.md`, `.agents/skills/**/SKILL.md`, 변경한 `assets/*`·아이콘·OG.
- [ ] **라이브**: `https://githubjoshuapark.github.io/JoshuaRun/` HTTP 200 + 응답 HTML MD5 = 로컬 `index.html`(반영 후), `css/joshua-run.css`와 `js/*.js` 6개도 HTTP 200 + 로컬 MD5 일치, 390×844 Playwright로 시작 화면→게임 시작→점수 획득→일시정지까지 실제 동작 + 콘솔 에러 0 + 404/실패 요청 0.
- [ ] 결과(HTTP 코드·바이트 수·MD5·스크린샷 경로·실패 원인)를 최종 보고에 남긴다. 확인 못 한 것은 숨기지 않는다.

---

## F. 복사용 배포 체크리스트

```text
[배포 전]
- [ ] 변경 파일이 제자리(`index.html` 루트, `css/joshua-run.css`, `js/*.js` 6개)에만 있다 (하위 폴더 사본 없음)
- [ ] git status에 tmp/·검증 스크립트·스크린샷·docs/·비밀 정보 없음
- [ ] AGENTS.md·README.md·.agents/* 가 이번 변경과 일치 (상수·키·DOM 변경 시 AGENTS.md 갱신)
- [ ] 0단계: OG(1200×630)/아이콘 4종/manifest/테마/ko·en 문구/더블탭 방지 확인
- [ ] 로컬 390×844(+가로 844×390) Playwright: 콘솔 에러 0 · 가로 넘침 0px · 플레이 중 createElement 0건

[배포]
- [ ] git add → commit → git push origin main  (또는 /upload/main)
- [ ] 커밋 해시 기록

[배포 후]
- [ ] raw.githubusercontent.com/GithubJoshuaPark/JoshuaRun/main/<path> HTTP 200 · MD5 일치
- [ ] https://githubjoshuapark.github.io/JoshuaRun/ HTTP 200 · MD5 일치
- [ ] 라이브 390×844: 시작→플레이→점수→일시정지 동작 · 콘솔 에러 0 · 넘침 0
- [ ] pickle-prjs-dash-board/data/dashboard.json 동기화 → validate_tokens 0건 → 재배포
- [ ] 소유자 메뉴(Settings/Environments/Pages 등)를 한 번도 열지 않았는가?
- [ ] 최종 보고: 변경 파일, 커밋 해시, HTTP/MD5 결과, 미확인 사항
```
