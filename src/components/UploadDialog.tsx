"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Upload,
  Sparkles,
  Image as ImageIcon,
  Film,
  Loader2,
  Globe,
  Lock,
  Folder,
  CheckCircle2,
  Play,
  Pause,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { SpriteLayout } from "@/types/sprite";
import {
  DEFAULT_FOLDERS,
  computeFrameCount,
  detectSpriteSheet,
  loadImageElement,
  stripFileExtension,
} from "@/lib/sprite-analyzer";
import SpritePlayerCanvas from "./SpritePlayerCanvas";

export interface PreparedUploadItem {
  localId: string;
  file: File;
  previewUrl: string;
  originalWidth: number;
  originalHeight: number;
  detectionReason: string;
  isLikelySheet: boolean;
  title: string;
  folder: string;
  isAnimated: boolean;
  layout: SpriteLayout;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  fps: number;
  isPublic: boolean;
}

interface UploadDialogProps {
  open: boolean;
  files: File[];
  user: User | null;
  existingFolders: string[];
  onClose: () => void;
  onUploadAll: (
    items: PreparedUploadItem[],
    authorName: string
  ) => Promise<void>;
}

function SheetGridPreview({
  src,
  originalWidth,
  originalHeight,
  frameWidth,
  frameHeight,
  layout,
}: {
  src: string;
  originalWidth: number;
  originalHeight: number;
  frameWidth: number;
  frameHeight: number;
  layout: SpriteLayout;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadImageElement(src)
      .then((img) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = originalWidth;
        canvas.height = originalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, originalWidth, originalHeight);
        ctx.drawImage(img, 0, 0);

        if (layout !== "single") {
          ctx.strokeStyle = "rgba(167, 139, 250, 0.95)";
          ctx.lineWidth = Math.max(1, Math.round(Math.max(originalWidth, originalHeight) / 96));
          ctx.setLineDash([4, 3]);
          const fw = Math.max(1, frameWidth);
          const fh = Math.max(1, frameHeight);

          if (layout === "vertical" || layout === "grid") {
            for (let y = fh; y < originalHeight; y += fh) {
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(originalWidth, y);
              ctx.stroke();
            }
          }
          if (layout === "horizontal" || layout === "grid") {
            for (let x = fw; x < originalWidth; x += fw) {
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.lineTo(x, originalHeight);
              ctx.stroke();
            }
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [src, originalWidth, originalHeight, frameWidth, frameHeight, layout]);

  return (
    <canvas
      ref={canvasRef}
      className="pixelated max-h-44 max-w-full object-contain"
    />
  );
}

export default function UploadDialog({
  open,
  files,
  user,
  existingFolders,
  onClose,
  onUploadAll,
}: UploadDialogProps) {
  const [items, setItems] = useState<PreparedUploadItem[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [authorName, setAuthorName] = useState("");
  const [customFolder, setCustomFolder] = useState("");
  const [playing, setPlaying] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const folderOptions = useMemo(() => {
    const merged = new Set([...DEFAULT_FOLDERS, ...existingFolders]);
    return Array.from(merged);
  }, [existingFolders]);

  useEffect(() => {
    if (!open || files.length === 0) return;

    let cancelled = false;
    setAnalyzing(true);
    setError(null);
    setSelectedIdx(0);
    setAuthorName(user?.email?.split("@")[0] ?? "익명 도터");

    const createdUrls: string[] = [];

    Promise.all(
      files.map(async (file) => {
        const previewUrl = URL.createObjectURL(file);
        createdUrls.push(previewUrl);
        const img = await loadImageElement(previewUrl);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const detected = detectSpriteSheet(w, h);

        const item: PreparedUploadItem = {
          localId: crypto.randomUUID(),
          file,
          previewUrl,
          originalWidth: w,
          originalHeight: h,
          detectionReason: detected.reason,
          isLikelySheet: detected.isLikelySheet,
          title: stripFileExtension(file.name),
          folder: detected.isLikelySheet ? "캐릭터" : "미분류",
          isAnimated: detected.isLikelySheet,
          layout: detected.suggestedLayout,
          frameWidth: detected.suggestedFrameWidth,
          frameHeight: detected.suggestedFrameHeight,
          frameCount: detected.suggestedFrameCount,
          fps: 8,
          isPublic: true,
        };
        return item;
      })
    )
      .then((prepared) => {
        if (!cancelled) {
          setItems(prepared);
          setAnalyzing(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "이미지 분석에 실패했습니다."
          );
          setAnalyzing(false);
        }
      });

    return () => {
      cancelled = true;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [open, files, user]);

  if (!open) return null;

  const active = items[selectedIdx] ?? null;

  const updateActive = (patch: Partial<PreparedUploadItem>) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== selectedIdx) return item;
        const next = { ...item, ...patch };
        next.frameCount = computeFrameCount(
          next.originalWidth,
          next.originalHeight,
          next.frameWidth,
          next.frameHeight,
          next.layout
        );
        next.isAnimated = next.layout !== "single" && next.frameCount > 1;
        return next;
      })
    );
  };

  const chooseMode = (splitAsAnimation: boolean) => {
    if (!active) return;
    if (!splitAsAnimation) {
      updateActive({
        layout: "single",
        frameWidth: active.originalWidth,
        frameHeight: active.originalHeight,
      });
      return;
    }

    const detected = detectSpriteSheet(
      active.originalWidth,
      active.originalHeight
    );
    if (detected.isLikelySheet) {
      updateActive({
        layout: detected.suggestedLayout,
        frameWidth: detected.suggestedFrameWidth,
        frameHeight: detected.suggestedFrameHeight,
      });
    } else {
      // 정사각형 이미지 등에서 사용자가 직접 쪼개기 선택 시 기본 2x2 또는 절반 크기 제안
      const halfW = Math.max(1, Math.floor(active.originalWidth / 2));
      const halfH = Math.max(1, Math.floor(active.originalHeight / 2));
      updateActive({
        layout: "grid",
        frameWidth: halfW,
        frameHeight: halfH,
      });
    }
  };

  const handleSubmit = async () => {
    if (items.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      await onUploadAll(items, authorName.trim() || "익명 도터");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "업로드 중 오류가 발생했습니다."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#2e324a] bg-[#181a26] shadow-2xl">
        {/* 헤더 */}
        <div className="flex items-center justify-between border-b border-[#2e324a] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600/20 text-violet-400">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                도트 이미지 업로드 ({items.length}개)
              </h2>
              <p className="text-xs text-[#9aa0c2]">
                여러 프레임이 합쳐진 시트라면 자동으로 감지해 쪼개어 재생할지 선택할 수 있습니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9aa0c2] hover:bg-[#222536] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {analyzing || !active ? (
          <div className="flex flex-1 flex-col items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
            <p className="mt-3 text-sm text-[#c5cae8]">
              이미지 해상도와 프레임 구성을 분석하는 중...
            </p>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row">
            {/* 다중 파일 목록 (2개 이상일 때만 표시) */}
            {items.length > 1 && (
              <div className="w-full shrink-0 border-b border-[#2e324a] bg-[#131520] p-3 md:w-48 md:border-b-0 md:border-r md:overflow-y-auto">
                <p className="mb-2 text-[11px] font-bold uppercase text-[#8e95b8]">
                  업로드 대기 ({items.length})
                </p>
                <div className="flex gap-2 overflow-x-auto md:flex-col">
                  {items.map((item, idx) => (
                    <button
                      key={item.localId}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      className={`flex shrink-0 items-center gap-2 rounded-xl border p-2 text-left transition ${
                        idx === selectedIdx
                          ? "border-violet-500 bg-violet-500/15"
                          : "border-[#2e324a] bg-[#1a1d2b] hover:border-[#4b5073]"
                      }`}
                    >
                      <div className="checker-bg-sm h-10 w-10 shrink-0 overflow-hidden rounded-lg p-0.5">
                        <SpritePlayerCanvas
                          src={item.previewUrl}
                          frameWidth={item.frameWidth}
                          frameHeight={item.frameHeight}
                          frameCount={item.frameCount}
                          layout={item.layout}
                          fps={item.fps}
                          playing={true}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-white">
                          {item.title}
                        </p>
                        <p className="text-[10px] text-violet-300">
                          {item.isAnimated
                            ? `${item.frameWidth}×${item.frameHeight} · ${item.frameCount}F`
                            : `단일 ${item.originalWidth}×${item.originalHeight}`}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 본문 설정 영역 */}
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* 자동 감지 질문 배너 */}
              <div
                className={`rounded-2xl border p-4 ${
                  active.isLikelySheet
                    ? "border-violet-500/50 bg-violet-500/10"
                    : "border-[#2e324a] bg-[#131520]"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <Sparkles
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      active.isLikelySheet ? "text-violet-400" : "text-sky-400"
                    }`}
                  />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-white">
                      {active.isLikelySheet
                        ? "여러 프레임이 합쳐진 스프라이트 시트로 보입니다! 자동으로 쪼개서 재생할까요?"
                        : "단일 도트 이미지로 보입니다. 어떻게 등록할까요?"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#b5bce0]">
                      {active.detectionReason}
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => chooseMode(true)}
                        className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition ${
                          active.layout !== "single"
                            ? "border-violet-500 bg-violet-600/25 text-white ring-1 ring-violet-500"
                            : "border-[#2e324a] bg-[#1a1d2b] text-[#c5cae8] hover:border-violet-500/50"
                        }`}
                      >
                        <Film className="h-4 w-4 shrink-0 text-violet-300" />
                        <div>
                          <div className="text-xs font-bold">
                            애니메이션으로 쪼개기
                            {active.isLikelySheet && (
                              <span className="ml-1.5 rounded bg-violet-500 px-1.5 py-0.5 text-[10px] text-white">
                                추천
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#9aa0c2]">
                            프레임별로 분할해 갤러리에서 자동 재생
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => chooseMode(false)}
                        className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition ${
                          active.layout === "single"
                            ? "border-sky-400 bg-sky-500/20 text-white ring-1 ring-sky-400"
                            : "border-[#2e324a] bg-[#1a1d2b] text-[#c5cae8] hover:border-sky-400/50"
                        }`}
                      >
                        <ImageIcon className="h-4 w-4 shrink-0 text-sky-300" />
                        <div>
                          <div className="text-xs font-bold">
                            원본 단일 이미지로 올리기
                          </div>
                          <div className="text-[11px] text-[#9aa0c2]">
                            쪼개지 않고 {active.originalWidth}×{active.originalHeight} 그대로 표시
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 좌: 자동재생 미리보기 / 우: 원본 시트 분할 가이드 */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#2e324a] bg-[#121420] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#c5cae8]">
                      갤러리 표시 미리보기
                    </span>
                    {active.isAnimated && (
                      <button
                        type="button"
                        onClick={() => setPlaying((p) => !p)}
                        className="flex items-center gap-1 rounded-lg bg-[#222536] px-2 py-1 text-[11px] text-violet-300 hover:bg-[#2c3047]"
                      >
                        {playing ? (
                          <>
                            <Pause className="h-3 w-3" /> 정지
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" /> 재생
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div className="checker-bg flex h-44 items-center justify-center rounded-xl border border-[#2e324a] p-3">
                    <SpritePlayerCanvas
                      src={active.previewUrl}
                      frameWidth={active.frameWidth}
                      frameHeight={active.frameHeight}
                      frameCount={active.frameCount}
                      layout={active.layout}
                      fps={active.fps}
                      playing={playing}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#9aa0c2]">
                    <span>
                      프레임: <b className="text-white">{active.frameWidth}×{active.frameHeight}</b>
                    </span>
                    <span>
                      총 <b className="text-violet-300">{active.frameCount}프레임</b>
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#2e324a] bg-[#121420] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#c5cae8]">
                      원본 이미지 &amp; 분할선
                    </span>
                    <span className="text-[11px] text-[#9aa0c2]">
                      {active.originalWidth}×{active.originalHeight}px
                    </span>
                  </div>
                  <div className="checker-bg flex h-44 items-center justify-center rounded-xl border border-[#2e324a] p-3">
                    <SheetGridPreview
                      src={active.previewUrl}
                      originalWidth={active.originalWidth}
                      originalHeight={active.originalHeight}
                      frameWidth={active.frameWidth}
                      frameHeight={active.frameHeight}
                      layout={active.layout}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[#9aa0c2]">
                    {active.layout === "single"
                      ? "분할 없이 원본 그대로 저장됩니다."
                      : "보라색 점선 기준으로 프레임이 나뉘어 자동 재생됩니다."}
                  </p>
                </div>
              </div>

              {/* 분할 상세 조절 (애니메이션 모드일 때) */}
              {active.layout !== "single" && (
                <div className="rounded-2xl border border-[#2e324a] bg-[#121420] p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#9aa0c2]">
                        시트 방향
                      </label>
                      <select
                        value={active.layout}
                        onChange={(e) => {
                          const nextLayout = e.target.value as SpriteLayout;
                          if (nextLayout === "vertical") {
                            updateActive({
                              layout: "vertical",
                              frameWidth: active.originalWidth,
                              frameHeight: Math.min(
                                active.frameHeight,
                                active.originalHeight
                              ),
                            });
                          } else if (nextLayout === "horizontal") {
                            updateActive({
                              layout: "horizontal",
                              frameWidth: Math.min(
                                active.frameWidth,
                                active.originalWidth
                              ),
                              frameHeight: active.originalHeight,
                            });
                          } else {
                            updateActive({ layout: nextLayout });
                          }
                        }}
                        className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-2.5 py-2 text-xs text-white outline-none focus:border-violet-500"
                      >
                        <option value="vertical">세로 시트 (↓)</option>
                        <option value="horizontal">가로 시트 (→)</option>
                        <option value="grid">격자 시트 (행×열)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#9aa0c2]">
                        프레임 가로 (px)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={active.originalWidth}
                        value={active.frameWidth}
                        onChange={(e) =>
                          updateActive({
                            frameWidth: Math.max(
                              1,
                              Math.min(
                                active.originalWidth,
                                Number(e.target.value) || 1
                              )
                            ),
                          })
                        }
                        className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-2.5 py-2 text-xs text-white outline-none focus:border-violet-500"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#9aa0c2]">
                        프레임 세로 (px)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={active.originalHeight}
                        value={active.frameHeight}
                        onChange={(e) =>
                          updateActive({
                            frameHeight: Math.max(
                              1,
                              Math.min(
                                active.originalHeight,
                                Number(e.target.value) || 1
                              )
                            ),
                          })
                        }
                        className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-2.5 py-2 text-xs text-white outline-none focus:border-violet-500"
                      />
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-[#9aa0c2]">재생 속도</span>
                        <span className="font-bold text-violet-300">
                          {active.fps} FPS
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={30}
                        value={active.fps}
                        onChange={(e) =>
                          updateActive({ fps: Number(e.target.value) })
                        }
                        className="mt-1.5 w-full accent-violet-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 메타데이터 (제목, 폴더, 작성자, 공개 여부) */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#c5cae8]">
                    이미지 제목
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={active.title}
                    onChange={(e) => updateActive({ title: e.target.value })}
                    className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#c5cae8]">
                    작성자 닉네임
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    className="w-full rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#c5cae8]">
                    폴더 (카테고리)
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={
                        folderOptions.includes(active.folder)
                          ? active.folder
                          : "__custom__"
                      }
                      onChange={(e) => {
                        if (e.target.value !== "__custom__") {
                          updateActive({ folder: e.target.value });
                          setCustomFolder("");
                        }
                      }}
                      className="flex-1 rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
                    >
                      {folderOptions.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                      <option value="__custom__">+ 새 폴더 입력</option>
                    </select>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <Folder className="h-3.5 w-3.5 text-[#7c83a6]" />
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="또는 새 폴더명 직접 입력..."
                      value={customFolder}
                      onChange={(e) => {
                        setCustomFolder(e.target.value);
                        if (e.target.value.trim()) {
                          updateActive({ folder: e.target.value.trim() });
                        }
                      }}
                      className="w-full rounded-lg border border-[#2e324a] bg-[#0f1018] px-2.5 py-1 text-xs text-white outline-none focus:border-violet-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#c5cae8]">
                    공개 설정
                  </label>
                  {user ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updateActive({ isPublic: true })}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold ${
                          active.isPublic
                            ? "border-violet-500 bg-violet-500/20 text-violet-200"
                            : "border-[#2e324a] bg-[#0f1018] text-[#9aa0c2]"
                        }`}
                      >
                        <Globe className="h-3.5 w-3.5" />
                        공개
                      </button>
                      <button
                        type="button"
                        onClick={() => updateActive({ isPublic: false })}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold ${
                          !active.isPublic
                            ? "border-amber-500 bg-amber-500/20 text-amber-200"
                            : "border-[#2e324a] bg-[#0f1018] text-[#9aa0c2]"
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        나만 보기
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-xs text-[#9aa0c2]">
                      비로그인 상태에서는 전체 드라이브에 공개로 업로드됩니다.
                    </div>
                  )}
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  {error}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 푸터 액션 */}
        <div className="flex items-center justify-between border-t border-[#2e324a] bg-[#131520] px-6 py-3.5">
          <p className="text-xs text-[#9aa0c2]">
            원본 이미지가 Supabase Storage에 저장되며, 갤러리에서 즉시 재생됩니다.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="rounded-xl border border-[#2e324a] bg-[#222536] px-4 py-2 text-xs font-semibold text-[#c5cae8] hover:text-white disabled:opacity-50"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={uploading || analyzing || items.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-bold text-white shadow-sm shadow-violet-600/30 transition hover:bg-violet-500 disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {uploading
                ? "업로드 중..."
                : items.length > 1
                ? `${items.length}개 모두 드라이브에 올리기`
                : "드라이브에 올리기"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
