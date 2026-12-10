# 🏃 JOSHUA RUN

> **Zero-Dependency Mobile-First Endless Runner Web Game**  
> 얼굴 커스터마이징, 레벨별 배경 크로스페이드, 웨이브 기반 토큰 스폰, Web Audio 실시간 합성 사운드를 단일 정적 웹 애플리케이션으로 구현한 아케이드 러너입니다.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-brightgreen?style=for-the-badge)](https://githubjoshuapark.github.io/JoshuaRun/)
![Tech](https://img.shields.io/badge/Stack-HTML5%20%7C%20CSS3%20%7C%20Vanilla%20ES2020+-yellow?style=for-the-badge)
![Audio](https://img.shields.io/badge/Audio-Web%20Audio%20API%20Synth-53B5F9?style=for-the-badge)
![i18n](https://img.shields.io/badge/i18n-KO%20%2F%20EN-75F94C?style=for-the-badge)

---

## 1. 프로젝트 개요 (Overview)

- **장르**: 탭/스페이스 점프 & 더블 점프 기반 2D 엔드리스 러너
- **타깃 환경**: 모바일 세로 뷰포트(`390px` 기준) 우선 설계 + 데스크톱 브라우저 반응형 지원
- **런타임 특성**: 프레임워크·번들러·백엔드·외부 오디오 파일 없는 **순수 정적 클라이언트 애플리케이션**
- **공개 URL**: https://githubjoshuapark.github.io/JoshuaRun/

---

## 2. 시스템 아키텍처 (System Architecture)

```mermaid
flowchart TB
    subgraph UI["UI & Presentation Layer"]
        Start["Start Screen<br/>(i18n · Face · Target · Play)"]
        HUD["Minimalist Play HUD<br/>(Score · Level · 4px Turbo Edge · Pause)"]
        Modals["Modals & Overlays<br/>(Wallpaper · Pause · GameOver · Success)"]
    end

    subgraph Engine["Core Game Engine (requestAnimationFrame + Delta Time)"]
        State["GameState & State Machine"]
        Physics["Runner Physics<br/>(Gravity · Jump · Double Jump · Head-Bob)"]
        Spawner["Entity Spawner<br/>(6 Obstacles · 4 Token Wave Patterns)"]
        Collision["AABB Hitbox & Scoring<br/>(Combo · Turbo 2x · Level Timer)"]
    end

    subgraph Subsystems["Browser Native Subsystems"]
        Audio["Web Audio API Synthesizer<br/>(Oscillator + GainNode · 11 SFX + Streak Pitch)"]
        CanvasCrop["Canvas Image Pipeline<br/>(Face 512px Crop · Wallpaper 1024px Compress)"]
        Store[("localStorage<br/>(Best · Lang · Target · Face · Wallpapers · Mute)")]
    end

    UI <--> State
    State --> Physics
    State --> Spawner
    Physics --> Collision
    Spawner --> Collision
    Collision --> HUD
    Collision --> Audio
    Start --> CanvasCrop
    CanvasCrop --> Store
    State <--> Store
```

---

## 3. 게임 상태 머신 (Game State Machine)

```mermaid
stateDiagram-v2
    [*] --> start : Boot & Load localStorage

    start --> countdown : PLAY clicked (wallpapers > 0 or Start without)
    countdown --> playing : 3-2-1-RUN! (~2.45s)

    playing --> paused : Pause Button / Key [P]
    paused --> playing : RESUME / Key [P]
    paused --> countdown : RESTART
    paused --> start : Home

    playing --> gameover : Obstacle Collision
    playing --> success : Level >= Target Level (3/5/10/15/20)

    gameover --> countdown : RUN AGAIN
    gameover --> start : Home

    success --> countdown : Run again
    success --> start : Change target
```

---

## 4. 프레임 루프 및 충돌·보상 파이프라인

```mermaid
sequenceDiagram
    participant RAF as requestAnimationFrame
    participant Loop as gameLoop(dt)
    participant Level as Level & Wallpaper
    participant World as Runner & Entities
    participant SFX as Web Audio Synth

    RAF->>Loop: Frame callback (dt <= 0.05s)
    Loop->>Level: elapsedActive += dt
    alt newLevel > currentLevel (every 15s)
        Level->>Level: Check Target Level reached
        Level-->>World: Crossfade next wallpaper (700ms)
    end
    Loop->>World: Update runner Y/Vy, head-shake, scroll speed
    Loop->>World: Spawn obstacles & rich token waves
    Loop->>World: Check AABB overlap
    alt Obstacle hit
        World->>SFX: SFX.crash()
        World-->>Loop: triggerGameOver()
    else Obstacle cleared
        World->>SFX: SFX.clear()
        World->>Loop: +10 (×2 Turbo), Combo++, Turbo gauge +12
    else Token collected (Coin / Star)
        World->>SFX: Streak-pitched SFX.coin / SFX.star
        World->>Loop: +30 / +100 (×2 Turbo), Spark burst, Turbo gauge++
    end
```

---

## 5. 핵심 설계 및 스펙

### 5.1 레벨 & 장애물 해금 시스템
- **레벨 공식**: `level = 1 + Math.floor(elapsedActiveSeconds / 15)` (카운트다운·일시정지 시간 제외)
- **목표 레벨**: `3` (기본값), `5`, `10`, `15`, `20`, `끝없이(Endless)` 중 선택 가능
- **속도 곡선**: 플레이 경과 시간에 따라 가속되며 약 60초(레벨 5 부근)에서 상한 도달

| 해금 시점 | 장애물 (CSS/DOM 벡터 도형) | 비고 |
| --- | --- | --- |
| **레벨 1** | `squirrel`(다람쥐), `cone`(콘), `crate`(크레이트) | 기본 장애물 세트 |
| **레벨 2** | `barrier`(배리어), `bomb`(폭탄) | 펄스 스파크 애니메이션 포함 |
| **레벨 3+** | `tallCrate`(키 큰 크레이트) | 더블 점프 활용 유도 |

### 5.2 토큰 웨이브 & 도파민 보상 루프
단일 아이템 스폰 대신 **4가지 웨이브 패턴**으로 코인(`+30`)과 별(`+100`)을 배치합니다.
1. **점프 아치 (Jump Arc)**: 포물선 점프 궤적에 맞춘 5연속 토큰 (중앙 ⭐ 포함)
2. **지상 러시 (Ground Dash)**: 지면 라인을 따라 연속 배치된 5개 토큰
3. **스카이 라인 (Sky Line)**: 더블 점프 높이의 고공 4연속 토큰
4. **대각선 계단 (Rising Stair)**: 계단식으로 상승하며 마지막 ⭐로 이어지는 4연속 토큰

- **연속 수집 음계 상승**: `850ms` 이내 연속 수집 시 8단계 음계(`1.0x ~ 2.0x` 피치)로 효과음 상승 + 스파크 파티클 버스트
- **터보 시스템**: 게이지 `100%` 도달 시 6초간 터보 활성화(화면 최상단 `4px` 글로우 라인 표시, 획득 점수 **2배**)

### 5.3 Web Audio 합성 사운드 (외부 오디오 파일 0개)
- 브라우저 자동재생 정책을 준수해 첫 사용자 제스처(탭/클릭) 시 `AudioContext`를 초기화합니다.
- `OscillatorNode` + `GainNode` 조합으로 **11종 효과음**(점프, 더블 점프, 코인, 별, 클리어, 충돌, 카운트다운 틱, 출발 톤, 터보, 목표 팡파레, 버튼 클릭)을 실시간 합성합니다.

### 5.4 클라이언트 저장소 (`localStorage`) & 프라이버시
- **저장 항목**: `jr_best_v1`(최고 기록), `jr_lang_v1`(언어), `jr_target_v1`(목표 레벨), `jr_face_v1`(교체 얼굴 dataURL, 512px 크롭), `jr_wallpapers_v1`(레벨 배경 dataURL 배열, 최대 1024px 압축), `jr_muted_v1`(음소거)
- **개인정보 보호**: 사용자가 업로드하는 얼굴·배경 사진은 서버로 전송되지 않으며 브라우저 `localStorage`에만 보관됩니다.

### 5.5 PWA · OG 공유 미리보기 · 다국어(i18n)
- **PWA / 홈 화면 추가**: `manifest.webmanifest`, `apple-touch-icon.png`(180×180), `icon-192.png`, `icon-512.png`, `favicon-32.png` 탑재
- **공유 미리보기**: Open Graph(`og:image`, `og:title`, `og:description`, `og:url`) 및 Twitter Summary Large Image 지원
- **i18n**: 상단 `한` / `En` 토글 및 `?lang=ko` / `?lang=en` URL 파라미터로 새로고침 없는 즉시 전환 지원

---

## 6. 디렉터리 구조 (Directory Structure)

```text
JoshuaRun/
├── index.html                  # 단일 진입점 (HTML + CSS + ES2020+ 게임 엔진)
├── manifest.webmanifest        # PWA 홈 화면 추가 매니페스트
├── og-image.png                # 소셜 공유 썸네일 (1200×630)
├── apple-touch-icon.png        # iOS 홈 화면 아이콘 (180×180)
├── icon-192.png                # Android/PWA 아이콘 (192×192)
├── icon-512.png                # 고해상도 PWA 아이콘 (512×512)
├── favicon-32.png              # 브라우저 파비콘 (32×32)
├── assets/
│   └── joshua-face.webp        # 기본 러너 얼굴 컷아웃 (360×348 RGBA WebP)
└── README.md                   # 프로젝트 아키텍처 및 기술 문서
```

---

## 7. 로컬 실행 방법 (Local Development)

`localStorage`, `WebP` 및 파일 경로가 정상 동작하도록 `file://` 대신 정적 HTTP 서버로 실행합니다.

```bash
cd JoshuaRun
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 접속 (모바일 뷰포트 확인 권장: 390×844)
```

---

## 8. 배포 (Deployment)

- **호스팅**: GitHub Pages (`main` 브랜치 `/ (root)` 정적 서빙, HTTPS 강제)
- **라이브 주소**: https://githubjoshuapark.github.io/JoshuaRun/
