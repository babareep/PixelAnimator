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
  FileImage,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { PreviewBg, SpriteAsset, SpriteLayout } from "@/features/pixel-drive/types/sprite";
import {
  computeFrameCount,
  exportSingleFramePng,
  exportSpriteStripPng,
  loadImageElement,
} from "@/features/pixel-drive/lib/sprite-analyzer";
import SpritePlayerCanvas from "./SpritePlayerCanvas";

interface AssetDetailModalProps {
  asset: SpriteAsset | null;
  user: User | null;
  isLiked: boolean;
  onClose: () => void;
  onLike: (asset: SpriteAsset) => Promise<void>;
  onDelete: (asset: SpriteAsset) => Promise<void>;
  onUpdate: (
    assetId: string,
    patch: {
      title: string;
      file_name: string;
      layout: SpriteLayout;
      frame_width: number;
      frame_height: number;
      frame_count: number;
      is_animated: boolean;
      fps: number;
    }
  ) => Promise<void>;
}

export default function AssetDetailModal({
  asset,
  user,
  isLiked,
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

  const [editOpen, setEditOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [layout, setLayout] = useState<SpriteLayout>("vertical");
  const [frameWidth, setFrameWidth] = useState(64);
  const [frameHeight, setFrameHeight] = useState(64);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!asset) return;
    setPlaying(true);
    setFps(asset.fps);
    setCurrentFrame(0);
    setSelectedStaticFrame(null);
    setEditOpen(false);
    setFileName(
      asset.file_name ||
        (asset.title.toLowerCase().endsWith(".png")
          ? asset.title
          : `${asset.title}.png`)
    );
    setLayout(asset.layout);
    setFrameWidth(asset.frame_width);
    setFrameHeight(asset.frame_height);
  }, [asset]);

  if (!asset) return null;

  const displayFileName =
    asset.file_name ||
    (asset.title.toLowerCase().endsWith(".png")
      ? asset.title
      : `${asset.title}.png`);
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
      ? "bg-[#0c0d14]"
      : bg === "light"
      ? "bg-[#f3f5fb]"
      : "bg-[#00b140]";

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(asset.sheet_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // 무시
    }
  };

  const handleDownloadOriginal = async () => {
    try {
      const res = await fetch(asset.sheet_url);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = displayFileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      window.open(asset.sheet_url, "_blank");
    }
  };

  const handleDownloadFrame = async (idx: number) => {
    try {
      const img = await loadImageElement(asset.sheet_url);
      const base = displayFileName.replace(/\.png$/i, "");
      exportSingleFramePng(
        img,
        frameWidth,
        frameHeight,
        layout,
        idx,
        `${base}_frame_${idx + 1}.png`
      );
    } catch {
      // 무시
    }
  };

  const handleDownloadStrip = async () => {
    try {
      const img = await loadImageElement(asset.sheet_url);
      const base = displayFileName.replace(/\.png$/i, "");
      exportSpriteStripPng(
        img,
        frameWidth,
        frameHeight,
        layout,
        liveFrameCount,
        `${base}_strip_${liveFrameCount}f.png`
      );
    } catch {
      // 무시
    }
  };

  const handleSaveSettings = async () => {
    if (!isMine) return;
    setSaving(true);
    try {
      const cleanName = fileName.trim() || displayFileName;
      const finalFileName = cleanName.toLowerCase().endsWith(".png")
        ? cleanName
        : `${cleanName}.png`;
      await onUpdate(asset.id, {
        title: finalFileName.replace(/\.png$/i, ""),
        file_name: finalFileName,
        layout,
        frame_width: frameWidth,
        frame_height: frameHeight,
        frame_count: liveFrameCount,
        is_animated: liveIsAnimated,
        fps,
      });
      setEditOpen(false);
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
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-2xl">
        {/* 상단 바 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <FileImage className="h-5 w-5 shrink-0 text-violet-500" />
              <h2 className="truncate font-mono text-base font-bold text-[var(--text-main)]">
                {displayFileName}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-sub)]">
              원본 {asset.original_width}×{asset.original_height}px
              {liveIsAnimated
                ? ` → 자동 분할 ${frameWidth}×${frameHeight}px · ${liveFrameCount}장 (${fps} FPS)`
                : " · 정사각형/단일 PNG"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onLike(asset)}
              disabled={isLiked}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isLiked
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-500"
                  : "border-[var(--border)] bg-[var(--bg-surface-2)] text-[var(--text-main)] hover:border-rose-400/50"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${isLiked ? "fill-rose-500 text-rose-500" : ""}`}
              />
              {likeCount}
            </button>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] hover:border-violet-500/50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" /> 복사됨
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
              PNG 저장
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--text-sub)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 본문 */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* 대형 프리뷰 */}
          <div className="relative overflow-hidden rounded-2xl border border-[var(--border)]">
            <div className={`${bgClass} flex h-56 items-center justify-center p-4 sm:h-80 sm:p-6`}>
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
                      : "text-white/80 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {liveIsAnimated && (
              <div className="absolute bottom-3 left-3 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-semibold text-white">
                프레임{" "}
                {(selectedStaticFrame !== null
                  ? selectedStaticFrame
                  : currentFrame) + 1}{" "}
                / {liveFrameCount}
              </div>
            )}
          </div>

          {/* 재생 & 설정 컨트롤 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-4 py-3">
            <div className="flex items-center gap-3">
              {liveIsAnimated ? (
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
                    <span className="text-xs text-[var(--text-sub)]">속도</span>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value))}
                      className="w-28 accent-violet-500"
                    />
                    <span className="w-12 text-xs font-bold text-violet-500">
                      {fps} FPS
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-xs text-[var(--text-sub)]">
                  정사각형/단일 PNG 이미지입니다.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditOpen((o) => !o)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  editOpen
                    ? "border-violet-500 bg-violet-500/15 text-violet-500"
                    : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-main)]"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {isMine ? "분할/파일명 수정" : "분할 수동 테스트"}
              </button>

              {isMine && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(asset);
                    onClose();
                  }}
                  className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  삭제
                </button>
              )}
            </div>
          </div>

          {/* 분할 수동 조정 / 수정 패널 */}
          {editOpen && (
            <div className="space-y-3 rounded-2xl border border-violet-500/40 bg-[var(--bg-surface-2)] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--text-sub)]">
                    분할 방식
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
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-main)]"
                  >
                    <option value="single">단일 이미지</option>
                    <option value="vertical">세로 분할 (↓)</option>
                    <option value="horizontal">가로 분할 (→)</option>
                    <option value="grid">격자 분할 (행×열)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[var(--text-sub)]">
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
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-main)] disabled:opacity-40"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[var(--text-sub)]">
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
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-main)] disabled:opacity-40"
                  />
                </div>
              </div>

              {isMine && (
                <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[var(--border)] pt-3">
                  <div className="flex-1">
                    <label className="mb-1 block text-[11px] text-[var(--text-sub)]">
                      파일 이름
                    </label>
                    <input
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                    />
                  </div>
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
                    저장
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 자동 분할된 개별 프레임 스트립 */}
          {liveIsAnimated && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold text-[var(--text-sub)]">
                  자동으로 잘린 프레임 ({liveFrameCount}장) — 클릭해서 확인 또는 개별 PNG 저장
                </h3>
                <div className="flex items-center gap-3">
                  {selectedStaticFrame !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStaticFrame(null);
                        setPlaying(true);
                      }}
                      className="text-xs font-semibold text-violet-500 hover:underline"
                    >
                      다시 전체 재생
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadStrip}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-main)] hover:border-violet-500/50"
                    title="모든 프레임을 가로 한 줄 시트 PNG로 저장"
                  >
                    <Download className="h-3 w-3" />
                    시트 저장 (가로 {liveFrameCount}프레임)
                  </button>
                </div>
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-2">
                {Array.from({ length: liveFrameCount }).map((_, idx) => {
                  const isSelected = selectedStaticFrame === idx;
                  return (
                    <div
                      key={idx}
                      className={`flex w-24 shrink-0 flex-col overflow-hidden rounded-xl border transition ${
                        isSelected
                          ? "border-violet-500 ring-2 ring-violet-500/40"
                          : "border-[var(--border)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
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
                      <div className="flex items-center justify-between bg-[var(--bg-surface-2)] px-2 py-1">
                        <span className="text-[10px] font-bold text-[var(--text-sub)]">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadFrame(idx)}
                          className="rounded p-0.5 text-[var(--text-sub)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)]"
                          title={`프레임 #${idx + 1} PNG 저장`}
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
