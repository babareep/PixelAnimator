"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import {
  ChevronLeft,
  Plus,
  Search,
  BookOpen,
  Film,
  GraduationCap,
  StickyNote,
  Star,
  Lock,
  LogIn,
  LogOut,
  User as UserIcon,
  Sun,
  Moon,
  RefreshCw,
} from "lucide-react";
import { createClient } from "@/shared/lib/supabase/client";
import { useTheme } from "@/shared/lib/use-theme";
import AuthModal from "@/shared/components/AuthModal";
import {
  NOTE_CATEGORY_META,
  type NoteCategory,
  type NoteItem,
} from "@/features/notes/types/note";
import NoteEditorModal from "./NoteEditorModal";

interface NotesAppProps {
  initialNotes: NoteItem[];
}

type FilterType = "all" | NoteCategory | "mine";

export default function NotesApp({ initialNotes }: NotesAppProps) {
  const [notes, setNotes] = useState<NoteItem[]>(initialNotes);
  const [user, setUser] = useState<User | null>(null);
  const { theme, toggleTheme } = useTheme();

  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("notes_items")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      setNotes((data ?? []) as NoteItem[]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "목록을 불러오지 못했습니다."
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const handleSave = async (payload: {
    id?: string;
    category: NoteCategory;
    title: string;
    content: string;
    rating: number | null;
    subject: string;
    term: string;
    tags: string[];
    is_public: boolean;
  }) => {
    const supabase = createClient();
    if (payload.id) {
      const { data, error } = await supabase
        .from("notes_items")
        .update({
          category: payload.category,
          title: payload.title,
          content: payload.content,
          rating: payload.rating,
          subject: payload.subject,
          term: payload.term,
          tags: payload.tags,
          is_public: payload.is_public,
        })
        .eq("id", payload.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      const updated = data as NoteItem;
      setNotes((prev) =>
        prev.map((n) => (n.id === updated.id ? updated : n))
      );
      showToast("수정되었습니다.");
    } else {
      const { data, error } = await supabase
        .from("notes_items")
        .insert({
          user_id: user ? user.id : null,
          category: payload.category,
          title: payload.title,
          content: payload.content,
          rating: payload.rating,
          subject: payload.subject,
          term: payload.term,
          tags: payload.tags,
          is_public: user ? payload.is_public : true,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      setNotes((prev) => [data as NoteItem, ...prev]);
      showToast("저장되었습니다.");
    }
  };

  const handleDelete = async (note: NoteItem) => {
    if (!user || note.user_id !== user.id) return;
    if (!window.confirm(`"${note.title}" 글을 삭제할까요?`)) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("notes_items")
      .delete()
      .eq("id", note.id);
    if (error) {
      showToast(`삭제 실패: ${error.message}`);
      return;
    }
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    showToast("삭제되었습니다.");
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (filter === "mine" && (!user || n.user_id !== user.id)) return false;
      if (
        (filter === "review" || filter === "exam" || filter === "memo") &&
        n.category !== filter
      ) {
        return false;
      }
      if (q) {
        const hay = `${n.title} ${n.content} ${n.subject} ${n.term} ${n.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, filter, search, user]);

  const defaultNewCategory: NoteCategory =
    filter === "review" || filter === "exam" || filter === "memo"
      ? filter
      : "review";

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-main)]">
      {/* 상단 헤더 */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-surface)] px-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-2.5 py-2 text-xs font-semibold text-[var(--text-sub)] hover:border-violet-500/60 hover:text-[var(--text-main)]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden lg:inline">허브</span>
          </Link>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 shadow-md">
            <BookOpen className="h-5 w-5 text-white" />
          </div>
          <h1 className="hidden text-sm font-extrabold tracking-tight sm:block">
            메모 · 아카이브
          </h1>
        </div>

        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="제목, 과목, 태그, 내용 검색..."
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-input)] py-2 pl-10 pr-4 text-sm text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingNote(null);
              setEditorOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">새 글</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs font-semibold text-[var(--text-main)]"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-violet-600" />
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={async () => {
                await createClient().auth.signOut();
                showToast("로그아웃되었습니다.");
              }}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] p-2 text-[var(--text-sub)] hover:text-rose-500"
              title="로그아웃"
            >
              <LogOut className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs font-semibold text-[var(--text-main)]"
            >
              <LogIn className="h-4 w-4" />
              <span className="hidden sm:inline">로그인</span>
            </button>
          )}
        </div>
      </header>

      {/* 본문 */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* 좌측 사이드바 */}
        <aside className="hidden w-56 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-surface)] p-3.5 md:flex">
          <nav className="space-y-1">
            {(
              [
                ["all", "전체", BookOpen, notes.length],
                [
                  "review",
                  "콘텐츠 리뷰",
                  Film,
                  notes.filter((n) => n.category === "review").length,
                ],
                [
                  "exam",
                  "시험 족보",
                  GraduationCap,
                  notes.filter((n) => n.category === "exam").length,
                ],
                [
                  "memo",
                  "일반 메모",
                  StickyNote,
                  notes.filter((n) => n.category === "memo").length,
                ],
                ...(user
                  ? [
                      [
                        "mine",
                        "내 글",
                        UserIcon,
                        notes.filter((n) => n.user_id === user.id).length,
                      ] as const,
                    ]
                  : []),
              ] as const
            ).map(([id, label, Icon, count]) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-violet-600 text-white"
                      : "text-[var(--text-sub)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {label}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[var(--bg-surface-2)] text-[var(--text-muted)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* 메인 목록 */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-surface)] px-5 py-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold">
                {filter === "all"
                  ? "전체"
                  : filter === "mine"
                  ? "내 글"
                  : NOTE_CATEGORY_META[filter].label}
              </h2>
              <span className="rounded-full bg-[var(--bg-surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-sub)]">
                {filtered.length}개
              </span>
            </div>
            <button
              type="button"
              onClick={fetchNotes}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] p-1.5 text-[var(--text-sub)] hover:text-[var(--text-main)]"
              title="새로고침"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* 모바일·태블릿용 가로 스크롤 카테고리 바 */}
          <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 md:hidden">
            {(
              [
                ["all", "전체", notes.length],
                [
                  "review",
                  "리뷰",
                  notes.filter((n) => n.category === "review").length,
                ],
                [
                  "exam",
                  "족보",
                  notes.filter((n) => n.category === "exam").length,
                ],
                [
                  "memo",
                  "메모",
                  notes.filter((n) => n.category === "memo").length,
                ],
                ...(user
                  ? [
                      [
                        "mine",
                        "내 글",
                        notes.filter((n) => n.user_id === user.id).length,
                      ] as const,
                    ]
                  : []),
              ] as const
            ).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  filter === id
                    ? "bg-violet-600 text-white"
                    : "bg-[var(--bg-surface-2)] text-[var(--text-sub)]"
                }`}
              >
                {label} ({count})
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {filtered.length === 0 ? (
              <div className="mx-auto mt-10 flex max-w-md flex-col items-center rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-14 text-center">
                <p className="text-sm font-bold">작성된 글이 없습니다</p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingNote(null);
                    setEditorOpen(true);
                  }}
                  className="mt-4 flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
                >
                  <Plus className="h-4 w-4" />첫 글 작성하기
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((note) => {
                  const meta = NOTE_CATEGORY_META[note.category];
                  return (
                    <div
                      key={note.id}
                      onClick={() => {
                        setEditingNote(note);
                        setEditorOpen(true);
                      }}
                      className="flex cursor-pointer flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 transition hover:-translate-y-0.5 hover:border-violet-500/60 hover:shadow-md"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.emoji} {meta.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {note.category === "review" && note.rating && (
                            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-500">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {note.rating}
                            </span>
                          )}
                          {!note.is_public && (
                            <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          )}
                        </div>
                      </div>

                      <h3 className="mt-2.5 line-clamp-1 text-sm font-bold text-[var(--text-main)]">
                        {note.title}
                      </h3>

                      {(note.subject || note.term) && (
                        <p className="mt-0.5 text-[11px] font-medium text-[var(--text-sub)]">
                          {[note.subject, note.term].filter(Boolean).join(" · ")}
                        </p>
                      )}

                      <p className="mt-2 line-clamp-3 flex-1 whitespace-pre-line text-xs leading-relaxed text-[var(--text-sub)]">
                        {note.content || "(내용 없음)"}
                      </p>

                      {note.tags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1">
                          {note.tags.slice(0, 4).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-violet-500/40 bg-[var(--bg-surface)] px-5 py-2.5 text-xs font-semibold shadow-2xl">
          {toast}
        </div>
      )}

      <NoteEditorModal
        open={editorOpen}
        note={editingNote}
        user={user}
        defaultCategory={defaultNewCategory}
        onClose={() => setEditorOpen(false)}
        onSave={handleSave}
        onDelete={handleDelete}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(msg) => {
          showToast(msg);
          fetchNotes();
        }}
      />
    </div>
  );
}
