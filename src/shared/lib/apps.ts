/**
 * 엄마 사이트(허브)에 들어가는 자식 앱 목록.
 * 새 앱을 추가하려면:
 *  1) src/app/<slug>/page.tsx 를 만들고
 *  2) 아래 APPS 배열에 항목을 하나 추가하면 허브에 자동으로 카드가 생깁니다.
 *
 * Supabase는 프로젝트 하나를 모든 자식 앱이 함께 씁니다.
 *  - 테이블 이름은 앱별 접두사로 구분 (예: sprite_*, todo_*)
 *  - Storage 버킷도 앱별로 분리 (예: sprites, todo-files)
 */

export const SITE_NAME = "BabareepHub";
export const SITE_TAGLINE = "여러 도구를 한곳에서";

export type AppStatus = "live" | "soon";

export interface HubApp {
  slug: string;
  name: string;
  description: string;
  emoji: string;
  status: AppStatus;
  /** Tailwind 그라데이션 클래스 */
  accent: string;
}

export const APPS: HubApp[] = [
  {
    slug: "pixel-drive",
    name: "PixelDrive",
    description: "PNG 도트 보관함 및 자동 분할 애니메이션",
    emoji: "👾",
    status: "live",
    accent: "from-violet-500 to-fuchsia-500",
  },
  {
    slug: "notes",
    name: "메모 · 아카이브",
    description: "콘텐츠 리뷰, 시험 족보, 개인 메모 정리",
    emoji: "📝",
    status: "live",
    accent: "from-amber-500 to-orange-500",
  },
];
