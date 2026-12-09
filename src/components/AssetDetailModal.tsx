"use client";

import { useEffect, useState } from "react";
import {
  X,
  Play,
  Pause,
  Download,
  Heart,
  Trash2,
  Copy,
  Check,
  SlidersHorizontal,
  Save,
  Loader2,
  Folder,
  Globe,
  Lock,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { PreviewBg, SpriteAsset, SpriteLayout } from "@/types/sprite";
import {
  DEFAULT_FOLDERS,
  computeFrameCount,
  exportSingleFramePng,
  loadImageElement,
} from "@/lib/sprite-analyzer";
import SpritePlayerCanvas from "./SpritePlayerCanvas";

interface AssetDetailModalProps {
  asset: SpriteAsset | null;
  user: User | null;
  isLiked: boolean;
  existingFolders: string[];
  onClose: () => void;
  onLike: (asset: SpriteAsset) => Promise<void>;
  onDelete: (asset: SpriteAsset) => Promise<void>;
  onUpdate: (
    assetId: string,
    patch: {
      title: string;
      folder: string;
      layout: SpriteLayout;
      frame_width: number;
      frame_height: number;
      frame_count: number;
      is_animated: boolean;
      fps: number;
      is_public: boolean;
    }
  ) => Promise<void>;
}

export default function AssetDetailModal({
  asset,
  user,
  isLiked,
  existingFolders,
  onClose,
  onLike,
  onDelete,
  onUpdate,
}: AssetDetailModalProps) {
  const [playing, setPlaying] = useState(true);
  const [fps, setFps] = useState(8);
  const [bg, setBg] = useState<PreviewBg>("checker");
  const [currentFrame, setCurrentFrame] = useState(0);
  const [selectedStaticFrame, setSelectedStaticFrame] = useState<number | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  // 설정 편집 모드 (본인 소유 파일일 때 저장 가능, 비소유자도 임시 미리보기 테스트 가능)
  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [folder, setFolder] = useState("미분류");
  const [layout, setLayout] = useState<SpriteLayout>("vertical");
  const [frameWidth, setFrameWidth] = useState(64);
  const [frameHeight, setFrameHeight] = useState(64);
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!asset) return;
    setPlaying(true);
    setFps(asset.fps);
    setCurrentFrame(0);
    setSelectedStaticFrame(null);
    setEditOpen(false);
    setTitle(asset.title);
    setFolder(asset.folder);
    setLayout(asset.layout);
    setFrameWidth(asset.frame_width);
    setFrameHeight(asset.frame_height);
    setIsPublic(asset.is_public);
  }, [asset]);

  if (!asset) return null;

  const isMine = Boolean(user && asset.user_id === user.id);
  const liveFrameCount = computeFrameCount(
    asset.original_width,
    asset.original_height,
    frameWidth,
    frameHeight,
    layout
  );
  const liveIsAnimated = layout !== "single" && liveFrameCount > 1;
  const likeCount = asset.sprite_likes?.[0]?.count ?? 0;

  const bgClass =
    bg === "checker"
      ? "checker-bg"
      : bg === "dark"
      ? "bg-[#0b0c12]"
      : bg === "light"
      ? "bg-[#f3f5fb]"
      : "bg-[#00b140]";

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(asset.sheet_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // 클립보드 권한 실패 무시
    }
  };

  const handleDownloadOriginal = async () => {
    try {
      const res = await fetch(asset.sheet_url);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${asset.title}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      window.open(asset.sheet_url, "_blank");
    }
  };

  const handleDownloadFrame = async (idx: number) => {
    try {
      const img = await loadImageElement(asset.sheet_url);
      exportSingleFramePng(
        img,
        frameWidth,
        frameHeight,
        layout,
        idx,
        `${asset.title}_frame_${idx + 1}.png`
      );
    } catch {
      // 무시
    }
  };

  const handleSaveSettings = async () => {
    if (!isMine) return;
    setSaving(true);
    try {
      await onUpdate(asset.id, {
        title: title.trim() || asset.title,
        folder: folder.trim() || "미분류",
        layout,
        frame_width: frameWidth,
        frame_height: frameHeight,
        frame_count: liveFrameCount,
        is_animated: liveIsAnimated,
        fps,
        is_public: isPublic,
      });
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const folderOptions = Array.from(new Set([...DEFAULT_FOLDERS, ...existingFolders, folder]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#2e324a] bg-[#181a26] shadow-2xl">
        {/* 상단 바 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2e324a] px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-bold text-white">
                {asset.title}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
                <Folder className="h-3 w-3" />
                {asset.folder}
              </span>
              {!asset.is_public && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] text-amber-200">
                  <Lock className="h-3 w-3" /> 비공개
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#9aa0c2]">
              by {asset.author_name} · 원본 {asset.original_width}×{asset.original_height}px
              {liveIsAnimated
                ? ` · ${frameWidth}×${frameHeight}px × ${liveFrameCount}프레임 (${fps} FPS)`
                : " · 단일 이미지"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onLike(asset)}
              disabled={isLiked}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isLiked
                  ? "border-rose-500/40 bg-rose-500/20 text-rose-300"
                  : "border-[#2e324a] bg-[#222536] text-[#d6daf2] hover:border-rose-400/50"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${isLiked ? "fill-rose-400 text-rose-400" : ""}`}
              />
              {likeCount}
            </button>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="flex items-center gap-1.5 rounded-xl border border-[#2e324a] bg-[#222536] px-3 py-1.5 text-xs font-semibold text-[#d6daf2] hover:border-violet-500/50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" /> 복사됨
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> URL 복사
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadOriginal}
              className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
            >
              <Download className="h-3.5 w-3.5" />
              원본 저장
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#9aa0c2] hover:bg-[#222536] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 본문 */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* 대형 프리뷰 */}
          <div className="relative overflow-hidden rounded-2xl border border-[#2e324a]">
            <div className={`${bgClass} flex h-80 items-center justify-center p-6`}>
              <SpritePlayerCanvas
                src={asset.sheet_url}
                frameWidth={frameWidth}
                frameHeight={frameHeight}
                frameCount={liveFrameCount}
                layout={layout}
                fps={fps}
                playing={playing && selectedStaticFrame === null}
                forcedFrameIndex={selectedStaticFrame}
                onFrameChange={setCurrentFrame}
              />
            </div>

            {/* 배경 전환 오버레이 */}
            <div className="absolute right-3 top-3 flex gap-1 rounded-xl bg-black/65 p-1 backdrop-blur-xs">
              {(
                [
                  ["checker", "체커"],
                  ["dark", "다크"],
                  ["light", "라이트"],
                  ["green", "크로마"],
                ] as [PreviewBg, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBg(id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                    bg === id
                      ? "bg-violet-600 text-white"
                      : "text-[#c5cae8] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {liveIsAnimated && (
              <div className="absolute bottom-3 left-3 rounded-lg bg-black/70 px-2.5 py-1 text-xs font-semibold text-violet-200">
                프레임{" "}
                {(selectedStaticFrame !== null
                  ? selectedStaticFrame
                  : currentFrame) + 1}{" "}
                / {liveFrameCount}
              </div>
            )}
          </div>

          {/* 컨트롤 바 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2e324a] bg-[#121420] px-4 py-3">
            <div className="flex items-center gap-3">
              {liveIsAnimated && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStaticFrame(null);
                      setPlaying((p) => !p);
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    {playing && selectedStaticFrame === null ? (
                      <>
                        <Pause className="h-3.5 w-3.5" /> 일시정지
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" /> 재생
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#9aa0c2]">속도</span>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value))}
                      className="w-28 accent-violet-500"
                    />
                    <span className="w-12 text-xs font-bold text-violet-300">
                      {fps} FPS
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditOpen((o) => !o)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  editOpen
                    ? "border-violet-500 bg-violet-500/20 text-violet-200"
                    : "border-[#2e324a] bg-[#222536] text-[#c5cae8] hover:text-white"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {isMine ? "분할/정보 수정" : "분할 테스트"}
              </button>

              {isMine && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(asset);
                    onClose();
                  }}
                  className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  삭제
                </button>
              )}
            </div>
          </div>

          {/* 분할/정보 수정 패널 */}
          {editOpen && (
            <div className="space-y-3 rounded-2xl border border-violet-500/40 bg-[#121420] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] text-[#9aa0c2]">
                    시트 분할 방식
                  </label>
                  <select
                    value={layout}
                    onChange={(e) => {
                      const next = e.target.value as SpriteLayout;
                      setLayout(next);
                      if (next === "single") {
                        setFrameWidth(asset.original_width);
                        setFrameHeight(asset.original_height);
                      }
                    }}
                    className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-xs text-white"
                  >
                    <option value="single">단일 이미지</option>
                    <option value="vertical">세로 시트 (↓)</option>
                    <option value="horizontal">가로 시트 (→)</option>
                    <option value="grid">격자 시트 (행×열)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[#9aa0c2]">
                    프레임 가로 (px)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={asset.original_width}
                    disabled={layout === "single"}
                    value={frameWidth}
                    onChange={(e) =>
                      setFrameWidth(
                        Math.max(
                          1,
                          Math.min(
                            asset.original_width,
                            Number(e.target.value) || 1
                          )
                        )
                      )
                    }
                    className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-xs text-white disabled:opacity-40"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[#9aa0c2]">
                    프레임 세로 (px)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={asset.original_height}
                    disabled={layout === "single"}
                    value={frameHeight}
                    onChange={(e) =>
                      setFrameHeight(
                        Math.max(
                          1,
                          Math.min(
                            asset.original_height,
                            Number(e.target.value) || 1
                          )
                        )
                      )
                    }
                    className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-xs text-white disabled:opacity-40"
                  />
                </div>
              </div>

              {isMine && (
                <div className="grid grid-cols-1 gap-3 border-t border-[#2e324a] pt-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#9aa0c2]">
                      제목
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#9aa0c2]">
                      폴더
                    </label>
                    <select
                      value={folder}
                      onChange={(e) => setFolder(e.target.value)}
                      className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-xs text-white"
                    >
                      {folderOptions.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#9aa0c2]">
                      공개 여부
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPublic(true)}
                        className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs ${
                          isPublic
                            ? "border-violet-500 bg-violet-500/20 text-violet-200"
                            : "border-[#2e324a] bg-[#0f1018] text-[#9aa0c2]"
                        }`}
                      >
                        <Globe className="h-3 w-3" /> 공개
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPublic(false)}
                        className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs ${
                          !isPublic
                            ? "border-amber-500 bg-amber-500/20 text-amber-200"
                            : "border-[#2e324a] bg-[#0f1018] text-[#9aa0c2]"
                        }`}
                      >
                        <Lock className="h-3 w-3" /> 비공개
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {isMine && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveSettings}
                    className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    변경 사항 저장
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 분할된 개별 프레임 목록 */}
          {liveIsAnimated && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#c5cae8]">
                  쪼개진 개별 프레임 ({liveFrameCount}개) — 클릭해서 정지 확인 또는 개별 PNG 저장
                </h3>
                {selectedStaticFrame !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStaticFrame(null);
                      setPlaying(true);
                    }}
                    className="text-xs font-semibold text-violet-400 hover:underline"
                  >
                    다시 전체 재생
                  </button>
                )}
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-2">
                {Array.from({ length: liveFrameCount }).map((_, idx) => {
                  const isSelected = selectedStaticFrame === idx;
                  return (
                    <div
                      key={idx}
                      className={`group relative flex w-24 shrink-0 flex-col overflow-hidden rounded-xl border transition ${
                        isSelected
                          ? "border-violet-500 ring-2 ring-violet-500/40"
                          : "border-[#2e324a] bg-[#121420] hover:border-[#4b5073]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedStaticFrame(idx)}
                        className="checker-bg-sm flex h-20 w-full items-center justify-center p-2"
                      >
                        <SpritePlayerCanvas
                          src={asset.sheet_url}
                          frameWidth={frameWidth}
                          frameHeight={frameHeight}
                          frameCount={liveFrameCount}
                          layout={layout}
                          fps={fps}
                          playing={false}
                          forcedFrameIndex={idx}
                        />
                      </button>
                      <div className="flex items-center justify-between bg-[#151724] px-2 py-1">
                        <span className="text-[10px] font-bold text-[#9aa0c2]">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadFrame(idx)}
                          className="rounded p-0.5 text-[#9aa0c2] hover:bg-[#222536] hover:text-white"
                          title={`프레임 #${idx + 1} PNG 다운로드`}
                        >
                          <Download className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
