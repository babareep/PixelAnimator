"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Heart,
  FolderOpen,
  Trash2,
  RefreshCw,
  Globe,
  Lock,
  Sparkles,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { SpriteProject } from "@/types/sprite";
import { loadImageFromUrl } from "@/lib/pixel-engine";

function AnimatedSpriteCardCanvas({ project }: { project: SpriteProject }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let frameIdx = 0;
    let lastTime = 0;

    loadImageFromUrl(project.sheet_url)
      .then((img) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = project.frame_width;
        canvas.height = project.frame_height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;

        const totalFrames = Math.max(1, project.frame_count);
        const interval = 1000 / Math.max(1, project.fps);

        const render = (now: number) => {
          if (cancelled) return;
          if (now - lastTime >= interval) {
            lastTime = now;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const sy = frameIdx * project.frame_height;
            ctx.drawImage(
              img,
              0,
              sy,
              project.frame_width,
              project.frame_height,
              0,
              0,
              project.frame_width,
              project.frame_height
            );
            frameIdx = (frameIdx + 1) % totalFrames;
          }
          rafId = requestAnimationFrame(render);
        };
        rafId = requestAnimationFrame(render);
      })
      .catch(() => {
        // 이미지 로드 실패 시 조용히 무시
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [project]);

  return (
    <canvas
      ref={canvasRef}
      className="pixelated h-full w-full object-contain"
    />
  );
}

interface GalleryModalProps {
  open: boolean;
  user: User | null;
  projects: SpriteProject[];
  loading: boolean;
  likedIds: Set<string>;
  onClose: () => void;
  onRefresh: () => void;
  onLoadProject: (project: SpriteProject) => Promise<void>;
  onLikeProject: (project: SpriteProject) => Promise<void>;
  onDeleteProject: (project: SpriteProject) => Promise<void>;
}

export default function GalleryModal({
  open,
  user,
  projects,
  loading,
  likedIds,
  onClose,
  onRefresh,
  onLoadProject,
  onLikeProject,
  onDeleteProject,
}: GalleryModalProps) {
  const [tab, setTab] = useState<"all" | "mine">("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!open) return null;

  const filtered =
    tab === "mine" && user
      ? projects.filter((p) => p.user_id === user.id)
      : projects.filter((p) => p.is_public || (user && p.user_id === user.id));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-2xl border border-[#2e324a] bg-[#181a26] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2e324a] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-violet-400" />
            <div>
              <h2 className="text-lg font-bold text-white">클라우드 스프라이트 갤러리</h2>
              <p className="text-xs text-[#9aa0c2]">
                저장된 도트 애니메이션을 미리 보고 바로 에디터로 불러와 수정할 수 있습니다.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-[#0f1018] p-1">
              <button
                onClick={() => setTab("all")}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${
                  tab === "all"
                    ? "bg-violet-600 text-white"
                    : "text-[#9aa0c2] hover:text-white"
                }`}
              >
                전체 작품
              </button>
              {user && (
                <button
                  onClick={() => setTab("mine")}
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${
                    tab === "mine"
                      ? "bg-violet-600 text-white"
                      : "text-[#9aa0c2] hover:text-white"
                  }`}
                >
                  내 작품
                </button>
              )}
            </div>
            <button
              onClick={onRefresh}
              className="rounded-lg border border-[#2e324a] bg-[#222536] p-2 text-[#c5cae8] hover:bg-[#2c3047] hover:text-white"
              title="새로고침"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#9aa0c2] hover:bg-[#222536] hover:text-white"
              aria-label="닫기"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2e324a] py-16 text-center">
              <p className="text-sm font-medium text-[#c5cae8]">
                {loading ? "불러오는 중..." : "아직 저장된 작품이 없습니다."}
              </p>
              <p className="mt-1 text-xs text-[#9aa0c2]">
                에디터에서 도트 캐릭터를 만들고 상단의 &quot;클라우드 저장&quot;을 눌러보세요!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((project) => {
                const likeCount = project.sprite_likes?.[0]?.count ?? 0;
                const isMine = Boolean(user && project.user_id === user.id);
                const isLiked = likedIds.has(project.id);

                return (
                  <div
                    key={project.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#2e324a] bg-[#121420] transition hover:border-violet-500/60"
                  >
                    <div className="checker-bg relative flex aspect-square items-center justify-center p-4">
                      <AnimatedSpriteCardCanvas project={project} />
                      <div className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[11px] text-[#d6daf2]">
                        {project.is_public ? (
                          <Globe className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Lock className="h-3 w-3 text-amber-400" />
                        )}
                        {project.frame_width}×{project.frame_height} · {project.frame_count}F
                      </div>
                      <div className="absolute right-2.5 top-2.5 rounded-full bg-black/70 px-2 py-0.5 text-[11px] text-violet-300">
                        {project.fps} FPS
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3.5">
                      <div>
                        <h3 className="truncate text-sm font-bold text-white">
                          {project.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#9aa0c2]">
                          by {project.author_name}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <button
                          disabled={busyId === project.id}
                          onClick={async () => {
                            setBusyId(project.id);
                            try {
                              await onLoadProject(project);
                              onClose();
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          에디터로 열기
                        </button>

                        <button
                          onClick={() => onLikeProject(project)}
                          disabled={isLiked}
                          className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                            isLiked
                              ? "border-rose-500/40 bg-rose-500/20 text-rose-300"
                              : "border-[#2e324a] bg-[#1e2130] text-[#c5cae8] hover:border-rose-400/50 hover:text-rose-300"
                          }`}
                          title="좋아요"
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${isLiked ? "fill-rose-400 text-rose-400" : ""}`}
                          />
                          {likeCount}
                        </button>

                        {isMine && (
                          <button
                            onClick={() => onDeleteProject(project)}
                            className="rounded-xl border border-[#2e324a] bg-[#1e2130] p-1.5 text-[#9aa0c2] hover:border-rose-500/50 hover:text-rose-400"
                            title="삭제"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
