# BabareepHub

여러 자식 사이트(도구)를 하나의 Next.js + Supabase + Vercel 프로젝트에 모은 허브 사이트입니다.

- **프로덕션 주소**: https://babareephub.vercel.app
- **PixelDrive**: https://babareephub.vercel.app/pixel-drive

## 파일 구조 (자식 사이트 간 충돌 방지)

```text
src/
├── app/                         # 라우트 진입점 (얇은 페이지 파일만 배치)
│   ├── layout.tsx               # 공용 루트 레이아웃
│   ├── globals.css              # 공용 다크/라이트 테마 CSS 변수
│   ├── page.tsx                 # 엄마 사이트 (허브)
│   └── pixel-drive/
│       └── page.tsx             # /pixel-drive 진입점
│
├── shared/                      # 모든 자식 사이트가 공유하는 공용 모듈
│   ├── components/              # AuthModal, ThemeToggle 등
│   ├── lib/                     # apps.ts, use-theme.ts, supabase/
│   └── types/                   # theme.ts 등 공용 타입
│
└── features/                    # 자식 사이트별 완전 독립 폴더
    └── pixel-drive/             # PixelDrive 전용 코드
        ├── components/
        ├── lib/
        └── types/
```

## 새 자식 사이트 추가 방법
1. `src/features/<앱이름>/` 아래에 `components/`, `lib/`, `types/` 작성
2. `src/app/<앱이름>/page.tsx` 진입점 생성
3. `src/shared/lib/apps.ts`의 `APPS` 배열에 항목 추가 (허브 카드 자동 생성)
4. Supabase 테이블은 앱별 접두사(예: `memo_*`, `todo_*`), Storage는 앱별 버킷으로 분리
