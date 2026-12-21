---
name: verify-mobile-390
description: Joshua Run을 세로 390×844와 가로 844×390에서 Playwright로 열어 시작→카운트다운→플레이→일시정지 흐름, 콘솔 에러 0건, 가로 넘침 0px, 플레이 중 createElement 0건(오브젝트 풀링), 컨트롤·HUD 배치를 확인하는 실화면 검증 레시피.
---

# verify-mobile-390 — 실화면 검증 레시피 (Joshua Run)

**언제**: `index.html`·`css/joshua-run.css`·`js/*.js`를 고친 직후(로컬), `main`에 올린 직후(라이브). 디자인 불변식은 [`../../rules/00-design-ui.md`](../../rules/00-design-ui.md), 배포 규칙은 [`../../rules/01-deploy-and-verify.md`](../../rules/01-deploy-and-verify.md), DOM·상수 사실은 [`../../../AGENTS.md`](../../../AGENTS.md).

**절대 규칙**: 검증 스크립트와 스크린샷은 저장소 **밖** 임시 폴더(`/tmp/verify390-jr/…`)에 만들고 **커밋하지 않는다**.

---

## 0. 준비

```bash
python3 -c "import playwright; print('playwright ok')" 2>/dev/null || pip install playwright
python3 -m playwright install chromium        # 최초 1회
# 리눅스에서 libnspr4.so / libnss3.so 오류: sudo python3 -m playwright install-deps chromium
```

## 1. 로컬 서버

```bash
cd <repo-root>
python3 -m http.server 8000                   # → http://localhost:8000/
```

## 2. 검증 스크립트 템플릿

```python
# /tmp/verify390-jr/verify_jr_390.py
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000/"
OUT = Path("/tmp/verify390-jr"); OUT.mkdir(parents=True, exist_ok=True)
R = {"base": BASE, "console_errors": [], "page_errors": [], "checks": {}}

def put(name, ok, extra=None):
    R["checks"][name] = {"ok": bool(ok), **({"detail": extra} if extra is not None else {})}

def overflow(pg, label, limit):
    m = pg.evaluate("""() => {
      const de = document.documentElement, bad = [];
      const clipped = (el) => { let p = el.parentElement; while (p && p !== document.body) {
        const s = getComputedStyle(p); if (['hidden','auto','scroll','clip'].includes(s.overflowX)) return true; p = p.parentElement; } return false; };
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect(), st = getComputedStyle(el);
        if (r.width > 0 && st.position !== 'fixed' && st.visibility !== 'hidden' && st.display !== 'none'
            && (r.right > window.innerWidth + 0.6 || r.left < -0.6)
            && !clipped(el) && !el.closest('#entities-layer')) bad.push({tag: el.tagName, id: el.id, cls: (el.className||'').toString().slice(0,50)});
      });
      return {sw: de.scrollWidth, cw: de.clientWidth, iw: window.innerWidth, bad: bad.slice(0, 10)};
    }""")
    # 풀링 엔티티(entities-layer)는 화면 밖/안 위치가 정상일 수 있어 넘침 계산에서 제외한다.
    put("overflow:" + label, m["sw"] <= limit and not m["bad"], m)

def arm_create_element_counter(pg):
    pg.evaluate("""() => {
      window.__ce = 0;
      const orig = Document.prototype.createElement;
      Document.prototype.createElement = function () { window.__ce += 1; return orig.apply(this, arguments); };
    }""")

with sync_playwright() as p:
    browser = p.chromium.launch()

    # ---------- 세로 390×844 ----------
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3,
                              is_mobile=True, has_touch=True, locale="ko-KR")
    pg = ctx.new_page()
    pg.on("console", lambda m: R["console_errors"].append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: R["page_errors"].append(str(e)))
    pg.goto(BASE, wait_until="networkidle"); pg.wait_for_timeout(900)

    put("start_screen_active", pg.locator("#start-screen").evaluate("el => el.classList.contains('active')"))
    put("pool_nodes", pg.locator("#entities-layer > *").count() >= 322, {"count": pg.locator("#entities-layer > *").count()})
    overflow(pg, "start-portrait", 390)
    pg.screenshot(path=str(OUT / "01-start-portrait.png"))

    # 시작 → (배경 없음 안내 모달) → 그냥 시작 → 카운트다운 → 플레이
    pg.locator("#btn-start-play").click(); pg.wait_for_timeout(300)
    if pg.locator("#prompt-wp-modal").evaluate("el => el.classList.contains('active')"):
        pg.locator("#btn-prompt-go").click()
    pg.wait_for_timeout(3200)                                  # 3-2-1-RUN 카운트다운 대기
    put("play_screen_active", pg.locator("#play-screen").evaluate("el => el.classList.contains('active')"))

    # 플레이 중 신규 DOM 생성 0건 계측 (3초)
    arm_create_element_counter(pg)
    pg.wait_for_timeout(3000)
    ce = pg.evaluate("window.__ce")
    put("zero_createElement_during_play", ce == 0, {"count": ce})
    put("score_moving", pg.locator("#hud-score").inner_text().strip() != "")
    overflow(pg, "play-portrait", 390)
    pg.screenshot(path=str(OUT / "02-play-portrait.png"))

    # 점프 패드 탭 → 점프 (시각 변화 또는 콘솔 에러 없음)
    pg.locator("#btn-jump-pad").tap(); pg.wait_for_timeout(250)

    # 일시정지 → 계속하기
    pg.locator("#btn-pause").click(); pg.wait_for_timeout(300)
    put("pause_overlay_active", pg.locator("#pause-overlay").evaluate("el => el.classList.contains('active')"))
    overflow(pg, "pause-portrait", 390)
    pg.screenshot(path=str(OUT / "03-pause-portrait.png"))
    pg.locator("#btn-resume").click(); pg.wait_for_timeout(300)

    # 이어하기 자동 저장 확인(jr_resume_v1)
    put("resume_autosaved", pg.evaluate("!!localStorage.getItem('jr_resume_v1')"))

    # 무대를 벗어났다 다시 → 홈(시작 화면) 복귀
    pg.locator("#btn-pause").click(); pg.wait_for_timeout(250)
    pg.locator("#btn-pause-home").click(); pg.wait_for_timeout(350)
    put("back_to_start", pg.locator("#start-screen").evaluate("el => el.classList.contains('active')"))

    # 설정 공유/저장 키: 언어·이름·목표
    pg.locator("#btn-lang-en").click(); pg.wait_for_timeout(200)
    put("lang_saved_en", pg.evaluate("localStorage.getItem('jr_lang_v1')") == "en")
    pg.locator("#btn-lang-ko").click(); pg.wait_for_timeout(150)
    pg.fill("#input-runner-name", "Tester"); pg.wait_for_timeout(150)
    put("runner_name_saved", pg.evaluate("localStorage.getItem('jr_runner_name_v1')") == "Tester")
    ctx.close()

    # ---------- 가로 844×390 ----------
    ctx2 = browser.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=3,
                               is_mobile=True, has_touch=True, locale="ko-KR")
    pg2 = ctx2.new_page()
    pg2.on("console", lambda m: R["console_errors"].append(m.text) if m.type == "error" else None)
    pg2.on("pageerror", lambda e: R["page_errors"].append(str(e)))
    pg2.goto(BASE, wait_until="networkidle"); pg2.wait_for_timeout(700)
    overflow(pg2, "start-landscape", 844)
    pg2.screenshot(path=str(OUT / "04-start-landscape.png"))
    pg2.locator("#btn-start-play").click(); pg2.wait_for_timeout(300)
    if pg2.locator("#prompt-wp-modal").evaluate("el => el.classList.contains('active')"):
        pg2.locator("#btn-prompt-go").click()
    pg2.wait_for_timeout(3200)
    overflow(pg2, "play-landscape", 844)
    pg2.screenshot(path=str(OUT / "05-play-landscape.png"))
    pg2.locator("#btn-pause").click(); pg2.wait_for_timeout(300)
    overflow(pg2, "pause-landscape", 844)
    pg2.screenshot(path=str(OUT / "06-pause-landscape.png"))
    ctx2.close()
    browser.close()

R["ok"] = (not R["console_errors"] and not R["page_errors"] and all(c["ok"] for c in R["checks"].values()))
print(json.dumps(R, ensure_ascii=False, indent=1))
print("RESULT:", "PASS" if R["ok"] else "FAIL")
```

실행:

```bash
python3 /tmp/verify390-jr/verify_jr_390.py http://localhost:8000/
python3 /tmp/verify390-jr/verify_jr_390.py https://githubjoshuapark.github.io/JoshuaRun/    # 배포 후
```

## 3. 합격 기준 · 확인 매트릭스

| # | 확인 | 합격 기준 |
|---|---|---|
| 1 | 콘솔 에러 / `pageerror` | **0건** |
| 2 | 풀 노드 수 | `#entities-layer > *` ≥ **322** (coin 96 + star 40 + obs 9×4 + powerup 6×3 + spark 96 + pop 32 + zombie-chaser 4). 풀 크기를 바꿨으면 AGENTS.md §3.3과 함께 갱신 |
| 3 | **플레이 중 `createElement` 0건** | `Document.prototype.createElement` 카운터가 플레이 3초 동안 `0` |
| 4 | 시작 화면 | `#start-screen.active`, 컨트롤(언어·얼굴·이름·목표·배경·시작) 보임, 가로 넘침 0 |
| 5 | 시작 흐름 | `#btn-start-play` → (배경 없으면 `#prompt-wp-modal.active` → `#btn-prompt-go`) → 약 2.45초 카운트다운 → `#play-screen.active` |
| 6 | HUD | 점수(`#hud-score`)·하트(`#hud-hearts`)·레벨(`#hud-level`)·일시정지(`#btn-pause`) 표시. 세로에서 점프 패드 `#btn-jump-pad`가 오른쪽 하단 |
| 7 | 일시정지 | `#btn-pause` → `#pause-overlay.active`, `#btn-resume`으로 복귀, `#btn-pause-restart`·`#btn-pause-home` 동작 |
| 8 | 자동 저장 | 플레이/일시정지 중 `localStorage['jr_resume_v1']`에 JSON 저장, 시작 화면 `#btn-jr-resume` 표시 |
| 9 | 저장 키 | `#btn-lang-en` → `jr_lang_v1="en"`, 이름 입력 → `jr_runner_name_v1`, 목표 알약 → `jr_target_v1` |
| 10 | 가로 844×390 | 시작·플레이·일시정지 화면이 잘리지 않고 가로 넘침 0 (`@media (max-height: 500px) and (orientation: landscape)` 규칙 적용 상태) |
| 11 | 3D 전환(깊은 확인, 선택) | `jr_target_v1="10"`으로 두고 시작 → 레벨 6 도달(약 75초) 후 `html[data-view]="z3d"`, `#stage.mode-z3d`, `#zrun-controls` 표시, 레벨 11 부근 2D 복귀. (오래 걸리므로 변경이 3D 로직을 건드렸을 때만 필수) |
| 12 | 환경/날씨 | `html[data-env]`·`html[data-weather]`·`html[data-biome]`이 레벨에 따라 바뀐다 (3D 깊은 확인 시 함께) |
| 13 | 스크린샷 | 세로 시작·플레이·일시정지, 가로 시작·플레이·일시정지를 저장해 눈으로 확인(겹침·잘림 없음) |

## 4. 배포 후 라이브 검증

1. 같은 스크립트에 라이브 URL을 넘긴다. 응답 HTML 바이트 수·MD5를 로컬 `index.html`과 비교하고, `css/joshua-run.css`·`js/*.js` 6개도 HTTP 200 + 로컬 MD5 일치를 확인한다(→ `../../rules/01-deploy-and-verify.md` E). `js/*.js`가 하나라도 404면 분리 구조에서는 게임이 부팅되지 않으므로 콘솔 에러·실패 요청 0건을 함께 본다.
2. 서비스 워커가 없으므로 캐시 문제는 브라우저/PWA HTTP 캐시뿐이다. 옛 화면이면 새 컨텍스트로 다시 연다. 사용자에게는 홈 화면 앱을 완전히 닫았다 다시 열도록 안내.

## 5. 자주 막히는 지점

- **headless 오디오**: `AudioContext`는 사용자 제스처 없이 `suspended`일 수 있다. 클릭 후 재생되는지 콘솔 에러로만 판단한다(오디오 자동재생 차단은 에러가 아니다).
- **카운트다운 시간**: 시작 후 카운트다운이 약 2.45초라 3.2초 대기 후 `play_screen_active`를 확인한다. 짧으면 아직 countdown 화면이다.
- **배경(월페이퍼) 유무**: 새 컨텍스트에는 월페이퍼가 없어 `#prompt-wp-modal`이 뜬다. 스크립트가 조건부로 `#btn-prompt-go`를 누른다.
- **`entities-layer` 자식**: 풀 노드는 위치가 화면 밖일 수 있으므로 넘침 검사에서 제외한다(스크립트가 `closest('#entities-layer')`를 무시).
- **`createElement` 카운터**: 플레이 시작 직후에 설치하면 스폰·HUD 갱신이 전부 풀을 쓰는지 정확히 잡힌다. 시작 버튼/모달 클릭 전에 설치하면 UI 생성이 섞이므로 반드시 `play_screen_active` 확인 뒤에 설치한다.
- **분리 구조의 전역 진단(2026-12-21~)**: JS 6개가 전역 스코프를 공유하므로 Playwright `evaluate`에서 `window.__jrState()`(읽기 전용 스냅샷: screen·level·viewMode·entities 등)와 `GameState`·`triggerGameOver()`를 직접 읽고 호출할 수 있다. 3D 전환은 플레이 중 `GameState.elapsedActive = 74.9`로 두면 다음 프레임에 레벨 6 → `z3d`로 실제 전환된다(`jr_target_v1="10"` 필요).
