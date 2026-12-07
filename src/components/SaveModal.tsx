"use client";

import { useState, useEffect } from "react";
import { X, CloudUpload, Loader2, Globe, Lock } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { SpriteProject } from "@/types/sprite";

interface SaveModalProps {
  open: boolean;
  user: User | null;
  activeProject: SpriteProject | null;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  fps: number;
  onClose: () => void;
  onSave: (options: {
    title: string;
    authorName: string;
    isPublic: boolean;
    overwriteExisting: boolean;
  }) => Promise<void>;
}

export default function SaveModal({
  open,
  user,
  activeProject,
  frameWidth,
  frameHeight,
  frameCount,
  fps,
  onClose,
  onSave,
}: SaveModalProps) {
  const canOverwrite = Boolean(
    user && activeProject && activeProject.user_id === user.id
  );

  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setTitle(activeProject?.title ?? "새 도트 캐릭터");
    const defaultAuthor =
      user?.email?.split("@")[0] ?? activeProject?.author_name ?? "익명 도터";
    setAuthorName(defaultAuthor);
    setIsPublic(user ? (activeProject?.is_public ?? true) : true);
    setOverwriteExisting(canOverwrite);
  }, [open, user, activeProject, canOverwrite]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("작품 이름을 입력해주세요.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        authorName: authorName.trim() || "익명 도터",
        isPublic: user ? isPublic : true,
        overwriteExisting: canOverwrite && overwriteExisting,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "클라우드 저장 중 오류가 발생했습니다."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#2e324a] bg-[#181a26] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">클라우드에 저장</h2>
            <p className="mt-0.5 text-xs text-[#9aa0c2]">
              Supabase에 스프라이트 시트({frameWidth}×{frameHeight * frameCount},{" "}
              {frameCount}프레임, {fps} FPS)로 저장됩니다.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9aa0c2] hover:bg-[#222536] hover:text-white"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#c5cae8]">
              작품 이름
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 점프하는 파란 슬라임"
              className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#c5cae8]">
              작성자 닉네임
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="익명 도터"
              className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>

          {user ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPublic(true)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                  isPublic
                    ? "border-violet-500 bg-violet-500/20 text-violet-200"
                    : "border-[#2e324a] bg-[#0f1018] text-[#9aa0c2]"
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                갤러리 공개
              </button>
              <button
                type="button"
                onClick={() => setIsPublic(false)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                  !isPublic
                    ? "border-violet-500 bg-violet-500/20 text-violet-200"
                    : "border-[#2e324a] bg-[#0f1018] text-[#9aa0c2]"
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                나만 보기
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              비로그인 상태에서는 공개 갤러리에 저장됩니다. 로그인하면 비공개 저장과 추후 수정·삭제가 가능합니다.
            </div>
          )}

          {canOverwrite && (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2.5 text-xs text-[#d6daf2]">
              <input
                type="checkbox"
                checked={overwriteExisting}
                onChange={(e) => setOverwriteExisting(e.target.checked)}
                className="accent-violet-500"
              />
              기존 작품({activeProject?.title})에 덮어쓰기
            </label>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CloudUpload className="h-4 w-4" />
            )}
            {saving ? "업로드 중..." : "저장하기"}
          </button>
        </form>
      </div>
    </div>
  );
}
