# CLAUDE.md

이 저장소의 정본 지침서는 루트 **`AGENTS.md`** 다. 작업 전에 반드시 `AGENTS.md` → `.agents/rules/00-design-ui.md` → `.agents/rules/01-deploy-and-verify.md` 순서로 읽어라.

- 게임 로직·스폰·풀링·2D↔3D·환경/날씨를 고칠 때: `.agents/skills/game-tuning-and-pooling/SKILL.md`를 따르고 플레이 중 `createElement` 0건 원칙을 지킨다.
- 화면·배포를 확인할 때: `.agents/skills/verify-mobile-390/SKILL.md`를 따른다(세로 390×844 + 가로 844×390).
- GitHub 저장소의 `Settings`·`Environments`·`Secrets`·`Pages` 등 소유자 전용 메뉴는 절대 열지 않는다.
