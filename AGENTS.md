# AGENTS.md — Joshua Run 작업 지침서 (전역 + 특화 규칙)

이 문서는 로컬 PC에서 `git clone` 후 LLM 코딩 에이전트가 즉시 연속 작업을 수행할 수 있도록 정리한 정본 지침서입니다.

---

## 0. 전역규칙 최우선 항목 (절대 준수)

1. **GitHub 원격 저장소 소유자 전용 메뉴 절대 접근 금지**: GitHub 원격 저장소의 `Settings`, `Environments`, `Secrets`, `Pages` 설정, `Collaborators`, `Branches` 보호 규칙 등 **소유자(Owner) 사용 메뉴는 절대 접근하지 않는다.** 배포·업로드는 `main` 브랜치 파일 업로드(`/upload/main`)와 공개 URL·raw 파일 확인만 수행하며, 저장소 설정 변경이 필요할 때는 직접 접근하지 않고 사용자에게 요청한다.

---

## 1. 프로젝트 개요 & 현재 상태

- **프로젝트명**: 《Joshua Run》 (`[PKL:PRJ:joshua-run]`)
- **라이브 URL**: https://githubjoshuapark.github.io/JoshuaRun/
- **GitHub 저장소**: `GithubJoshuaPark/JoshuaRun` (`main` 브랜치 · GitHub Pages 루트 배포)
- **연동 대시보드**: `GithubJoshuaPark/pickle-prjs-dash-board` (`data/dashboard.json`)
- **성격**: 사용자 얼굴 컷아웃(`assets/joshua-face.webp`)이 주인공으로 달리는 HTML5 Canvas/DOM 엔드리스 러너 게임

---

## 2. 전역규칙 (Global Rules)

1. **단계적 원자적 개발**: 수정 전 원인 분석과 단계 표를 먼저 제시하고, 한 단계에 하나의 변경·검증을 진행합니다.
2. **모바일(390×844) 및 가로 모드(`max-height: 500px`) 검증**: 세로(390×844)와 가로(`max-height: 500px`) 양쪽에서 설정·게임오버·축하 화면이 잘리지 않는지 확인합니다.
3. **iOS Safari & PWA**: OG 메타태그, 홈 화면 아이콘(`180/192/512/32`), 더블 탭 확대 방지(`touch-action: manipulation`, `user-scalable=no`), 첫 사용자 제스처 `AudioContext.resume()` 재시도, `prefers-reduced-motion` 핵심 축하 연출 유지를 지킵니다.
4. **대시보드 동기화 & 이중 검증**: 수정·배포 후 라이브 HTTP 200·원격 MD5 일치·콘솔 에러 0건을 확인하고 `pickle-prjs-dash-board/data/dashboard.json`을 최신화합니다.

---

## 3. 《Joshua Run》 특화 규칙

- **단일 실행 파일**: `index.html` 하나에 게임 로직·스타일·사운드(Web Audio API 합성음, 별도 음원 파일 없음)가 모두 들어 있습니다.
- **커스텀 러너 이름·얼굴**: 메인 설정에서 이름·사진을 바꾸면 상단 `{이름} RUN`과 목표 달성 축하 문구에 반영되며 `localStorage` 키 `jr_runner_name_v1`에 저장됩니다.
- **레이어 & 충돌 규약**:
  - 장애물 `z-index`(18)는 토큰(6~7)보다 항상 앞에 둡니다.
  - 안전 구역(장애물 위)에 걸리는 토큰은 `+38px` 아치형으로 띄워 장애물을 가리지 않게 배치합니다.
  - 토큰 7종 웨이브(스폰 간격 0.28~0.50초, 터보 1.35×)와 오른쪽 하단 엄지 점프 버튼, 목표 레벨 기본값 3(노랑 강조)을 유지합니다.
- **에셋 목록**: `assets/joshua-face.webp` (주인공 컷아웃), `og-image.png`, 홈 화면 아이콘(`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon-32.png`).

---

## 4. 빠른 시작

```bash
git clone https://github.com/GithubJoshuaPark/JoshuaRun.git
cd JoshuaRun
python3 -m http.server 8080
```
