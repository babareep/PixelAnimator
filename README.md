# Babareep Hub

여러 도구(자식 앱)를 한 사이트에 모은 엄마 사이트입니다. Next.js + Supabase + Vercel.

## 구조
| 경로 | 내용 |
|---|---|
| `/` | 허브 (앱 목록) |
| `/pixel-drive` | PixelDrive — PNG 도트 보관함 & 자동 분할 애니메이션 |

## 새 자식 앱 추가하기
1. `src/app/<slug>/page.tsx` 생성
2. `src/lib/apps.ts`의 `APPS` 배열에 항목 추가 → 허브에 카드가 자동으로 생김

## Supabase 공유 규칙 (사용량 절약)
Supabase 프로젝트 **하나**(`pixel-animator`)를 모든 자식 앱이 함께 씁니다.
- 테이블: 앱별 접두사 사용 (PixelDrive = `sprite_*`)
- Storage: 앱별 버킷 (PixelDrive = `sprites`)
- 로그인(Auth)은 모든 앱이 공유
