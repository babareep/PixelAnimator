# AGENTS.md — PixelAnimator 공용 작업 문서

이 문서는 이 저장소에서 작업하는 모든 AI 에이전트(Claude, Gemini 등)가 함께 읽는 정본입니다.
규칙을 바꿀 때는 이 파일만 고치세요. `CLAUDE.md`와 `GEMINI.md`는 이 파일을 가리킬 뿐입니다.

## 프로젝트 개요
- 도트 그래픽 캐릭터와 스프라이트 애니메이션 스튜디오 (Next.js + Supabase)
- 허브(마더 사이트)가 여러 "자식 사이트"를 유리 카드로 모아 보여 줍니다.
- 자식 사이트는 각자 고유한 분위기를 가집니다. 이는 의도된 구조이므로 임의로 통일하지 않습니다.

## 구조
- `src/app/`: 라우트 (`/` 허브, `/notes`, `/pixel-drive`, `/unlock`)
- `src/features/hub/`: 허브 홈과 설정 모달
- `src/features/notes/`: 노트 앱 (카테고리 필터, 편집 모달)
- `src/features/pixel-drive/`: 스프라이트 드라이브 (PNG 업로드, 분석, 미리보기)
- `src/shared/`: 공용 컴포넌트, 유틸, Supabase 클라이언트, 테마
- `src/shared/lib/apps.ts`: 자식 사이트 목록 (slug, 이름, 상태 `live` 여부, 강조색)
- `src/app/globals.css`: 테마 변수와 리퀴드 글래스 클래스 (`liquid-glass-*`)

## 코딩 규칙
- Next.js 16을 씁니다. 코드를 쓰기 전에 `node_modules/next/dist/docs/`에서 해당 API 문서를 확인하세요. 기억에 의존하지 마세요.
- 스타일은 Tailwind v4와 CSS 변수(`var(--bg-surface)`, `var(--text-main)` 등)를 씁니다. 색을 하드코딩하기보다 변수를 우선합니다.
- 유리 표면은 `liquid-glass-panel`, `liquid-glass-card`, `liquid-glass-modal`, `liquid-glass-dock` 클래스를 씁니다.
- 라이트·다크 두 테마 모두에서 확인합니다.
- 새 기능은 최소 범위로. 죽은 코드와 불필요한 추상화는 넣지 않습니다.
- 타입 확인: `npm run typecheck`. 빌드 확인: `npm run build`.

## Git 작업 흐름 (중요)
- **항상 `main`에 직접 커밋하고 `origin main`으로 push합니다.** 브랜치와 PR은 만들지 않습니다.
- 작업이 끝나면 **항상 push**합니다. 로컬에만 두지 않습니다.
- 커밋 메시지는 `feat:`, `fix:`, `style:`, `refactor:` 접두사와 한글 설명을 씁니다.
- 커밋 메시지 끝에 공동 작성 줄을 붙입니다. 어떤 에이전트가 작업했는지 알 수 있게 씁니다.
- `.env.local`, 키, 토큰은 커밋하지 않습니다.
- 다른 에이전트의 미커밋 변경을 임의로 되돌리지 않습니다.

## 작업 로그 (인수인계)
작업을 마치면 아래에 한 줄을 추가합니다. 형식: `YYYY-MM-DD · 에이전트 · 커밋 해시 · 무엇을 했는지`

- 2026-12-18 · Claude · 2071cb4 · 허브 카드 배지를 앱 상태에 따라 표시 (live 외에는 "준비 중")
- 2026-12-18 · Claude · 9d94150 · 픽셀 드라이브 자동 분할 프레임을 가로 시트 PNG로 저장 (상세 뷰 "시트 저장" 버튼)
