# PixelAnimator

Next.js + Supabase + Vercel 기반 도트 그래픽 캐릭터 & 스프라이트 애니메이션 스튜디오입니다.

## 주요 기능
- **드래그 앤 드롭 스프라이트 시트 자동 분할**: `64×256` 이미지를 화면에 드롭하면 자동으로 `64×64` 4프레임 애니메이션으로 변환합니다. 여러 장의 이미지를 한꺼번에 드롭하면 순서대로 프레임이 생성됩니다.
- **픽셀 드로잉 스튜디오**: 펜(`B`), 지우개(`E`), 채우기(`G`), 스포이드(`I`/우클릭), 직선(`L`), 사각형(`R`), 브러시 크기, 24색 팔레트, 격자, 어니언 스킨, 좌우/상하 반전, 실행취소(`Ctrl+Z`) / 다시실행(`Ctrl+Y`)
- **애니메이션 타임라인 & 미리보기**: 프레임 추가/복제/삭제/순서 이동, 1~30 FPS 조절, 배경색(체커/다크/라이트/크로마키) 전환
- **Supabase 클라우드 저장 & 갤러리**:
  - Supabase Storage(`sprites` 버킷)에 스프라이트 시트 PNG 업로드
  - Postgres(`sprite_projects`, `sprite_likes`) + RLS 보안 정책 적용
  - 갤러리에서 실시간 애니메이션 미리보기, 좋아요, 에디터로 불러오기(리믹스)
  - Supabase Auth 이메일 회원가입/로그인으로 내 작품 관리 및 비공개 저장 지원
- **PNG 내보내기**: 세로 스프라이트 시트, 가로 스프라이트 시트, 현재 프레임 PNG 저장

## 로컬 실행
```bash
npm install
npm run dev
```
`.env.local`에 `NEXT_PUBLIC_SUPABASE_URL`과 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`가 필요합니다.
