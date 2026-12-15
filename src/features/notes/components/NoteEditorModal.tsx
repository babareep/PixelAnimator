"use client";

import { useEffect, useState } from "react";
import { X, Save, Trash2, Star, Globe, Lock, Loader2 } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import {
  NOTE_CATEGORY_META,
  type NoteCategory,
  type NoteItem,
} from "@/features/notes/types/note";

interface NoteEditorModalProps {
  open: boolean;
  note: NoteItem | null;
  user: User | null;
  defaultCategory: NoteCategory;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    category: NoteCategory;
    title: string;
    content: string;
    rating: number | null;
    subject: string;
    term: string;
    tags: string[];
    is_public: boolean;
  }) => Promise<void>;
  onDelete?: (note: NoteItem) => Promise<void>;
}

export default function NoteEditorModal({
  open,
  note,
  user,
  defaultCategory,
  onClose,
  onSave,
  onDelete,
}: NoteEditorModalProps) {
  const isEditing = Boolean(note);
  const canModify = !note || Boolean(user && note.user_id === user.id);

  const [category, setCategory] = useState<NoteCategory>(defaultCategory);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [subject, setSubject] = useState("");
  const [term, setTerm] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (note) {
      setCategory(note.category);
      setTitle(note.title);
      setContent(note.content);
      setRating(note.rating ?? 5);
      setSubject(note.subject);
      setTerm(note.term);
      setTagsInput(note.tags.join(", "));
      setIsPublic(note.is_public);
    } else {
      setCategory(defaultCategory);
      setTitle("");
      setContent("");
      setRating(5);
      setSubject("");
      setTerm("");
      setTagsInput("");
      setIsPublic(!user);
    }
  }, [open, note, defaultCategory, user]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("제목을 입력하세요.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);

      await onSave({
        id: note?.id,
        category,
        title: title.trim(),
        content,
        rating: category === "review" ? rating : null,
        subject: subject.trim(),
        term: category === "exam" ? term.trim() : "",
        tags,
        is_public: user ? isPublic : true,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <h2 className="text-base font-bold text-[var(--text-main)]">
            {isEditing ? (canModify ? "글 수정" : "글 보기") : "새 글 작성"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-sub)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto p-5">
          <div className="space-y-4">
            {/* 카테고리 */}
            <div className="grid grid-cols-3 gap-2">
              {(["review", "exam", "memo"] as NoteCategory[]).map((cat) => {
                const meta = NOTE_CATEGORY_META[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    disabled={!canModify}
                    onClick={() => setCategory(cat)}
                    className={`rounded-xl border py-2 text-xs font-semibold transition ${
                      active
                        ? "border-violet-500 bg-violet-500/15 text-violet-500"
                        : "border-[var(--border)] bg-[var(--bg-input)] text-[var(--text-sub)]"
                    }`}
                  >
                    {meta.emoji} {meta.label}
                  </button>
                );
              })}
            </div>

            {/* 제목 */}
            <div>
              <input
                type="text"
                required
                disabled={!canModify}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  category === "review"
                    ? "작품 제목 (예: 오펜하이머)"
                    : category === "exam"
                    ? "시험 제목 (예: 자료구조 중간고사 족보)"
                    : "제목"
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm font-semibold text-[var(--text-main)] outline-none focus:border-violet-500"
              />
            </div>

            {/* 카테고리별 추가 필드 */}
            {category === "review" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-sub)]">
                    별점
                  </label>
                  <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={!canModify}
                        onClick={() => setRating(n)}
                        className="p-0.5"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            n <= rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-[var(--text-muted)]"
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-bold text-[var(--text-main)]">
                      {rating} / 5
                    </span>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-sub)]">
                    분류 (영화/드라마/책/게임 등)
                  </label>
                  <input
                    type="text"
                    disabled={!canModify}
                    maxLength={60}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="예: 영화"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-main)] outline-none focus:border-violet-500"
                  />
                </div>
              </div>
            )}

            {category === "exam" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-sub)]">
                    과목명
                  </label>
                  <input
                    type="text"
                    disabled={!canModify}
                    maxLength={60}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="예: 자료구조"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-main)] outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-sub)]">
                    연도 / 학기
                  </label>
                  <input
                    type="text"
                    disabled={!canModify}
                    maxLength={30}
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    placeholder="예: 2026-2 기말"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-main)] outline-none focus:border-violet-500"
                  />
                </div>
              </div>
            )}

            {/* 본문 */}
            <div>
              <textarea
                rows={9}
                disabled={!canModify}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={
                  category === "review"
                    ? "감상, 한줄평, 기억에 남는 장면..."
                    : category === "exam"
                    ? "기출 문제, 핵심 개념, 자주 나오는 유형 정리..."
                    : "내용을 입력하세요..."
                }
                className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--bg-input)] p-3.5 text-sm leading-relaxed text-[var(--text-main)] outline-none focus:border-violet-500"
              />
            </div>

            {/* 태그 & 공개 여부 */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-sub)]">
                  태그 (쉼표로 구분)
                </label>
                <input
                  type="text"
                  disabled={!canModify}
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="예: SF, 추천, 중간고사"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-main)] outline-none focus:border-violet-500"
                />
              </div>

              {user && canModify && (
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-sub)]">
                    공개 설정
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsPublic(false)}
                      className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-semibold ${
                        !isPublic
                          ? "border-amber-500 bg-amber-500/15 text-amber-500"
                          : "border-[var(--border)] bg-[var(--bg-input)] text-[var(--text-sub)]"
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" /> 나만 보기
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPublic(true)}
                      className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-semibold ${
                        isPublic
                          ? "border-violet-500 bg-violet-500/15 text-violet-500"
                          : "border-[var(--border)] bg-[var(--bg-input)] text-[var(--text-sub)]"
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" /> 공개
                    </button>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                {error}
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4">
            <div>
              {note && canModify && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(note);
                    onClose();
                  }}
                  className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  삭제
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--text-main)]"
              >
                닫기
              </button>
              {canModify && (
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  저장
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
