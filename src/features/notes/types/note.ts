export type NoteCategory = "review" | "exam" | "memo";

export interface NoteItem {
  id: string;
  user_id: string | null;
  category: NoteCategory;
  title: string;
  content: string;
  rating: number | null;
  subject: string;
  term: string;
  tags: string[];
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export const NOTE_CATEGORY_META: Record<
  NoteCategory,
  { label: string; emoji: string; badgeClass: string }
> = {
  review: {
    label: "콘텐츠 리뷰",
    emoji: "🎬",
    badgeClass: "bg-amber-500/15 text-amber-500",
  },
  exam: {
    label: "시험 족보",
    emoji: "📝",
    badgeClass: "bg-sky-500/15 text-sky-500",
  },
  memo: {
    label: "일반 메모",
    emoji: "📌",
    badgeClass: "bg-violet-500/15 text-violet-500",
  },
};
