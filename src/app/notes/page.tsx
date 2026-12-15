import type { Metadata } from "next";
import { createClient } from "@/shared/lib/supabase/server";
import type { NoteItem } from "@/features/notes/types/note";
import NotesApp from "@/features/notes/components/NotesApp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "메모 · 아카이브",
  description: "콘텐츠 리뷰, 시험 족보, 일반 메모 아카이브",
};

export default async function NotesPage() {
  let initialNotes: NoteItem[] = [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("notes_items")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (data) initialNotes = data as NoteItem[];
  } catch {
    // 예외 시 빈 목록
  }

  return <NotesApp initialNotes={initialNotes} />;
}
