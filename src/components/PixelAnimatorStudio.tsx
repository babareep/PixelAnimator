"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Pencil,
  Eraser,
  PaintBucket,
  Pipette,
  Minus,
  Square,
  Undo2,
  Redo2,
  FlipHorizontal2,
  FlipVertical2,
  Trash2,
  Grid3X3,
  Layers,
  Play,
  Pause,
  Upload,
  Download,
  Plus,
  Copy,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  LayoutGrid,
  LogIn,
  LogOut,
  Sparkles,
  ImagePlus,
  Scissors,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PreviewBg, SpriteProject, ToolType } from "@/types/sprite";
import {
  DEFAULT_PALETTE,
  autoSliceImage,
  buildSpriteSheet,
  canvasToBlob,
  cloneFrameCanvas,
  createFrameCanvas,
  createStarterSlimeFrames,
  downloadCanvasPng,
  drawPixelBrush,
  drawPixelLine,
  drawPixelRect,
  flipFrame,
  floodFill,
  getCtx,
  loadImageFromFile,
  loadImageFromUrl,
  sliceImageToFrames,
} from "@/lib/pixel-engine";
import AuthModal from "./AuthModal";
import SaveModal from "./SaveModal";
import GalleryModal from "./GalleryModal";

interface PixelAnimatorStudioProps {
  initialProjects: SpriteProject[];
}

interface HistorySnapshot {
  fw: number;
  fh: number;
  cur: number;
  frames: ImageData[];
}

const TOOL_LIST: {
  id: ToolType;
  label: string;
  keyHint: string;
  icon: typeof Pencil;
}[] = [
  { id: "pen", label: "펜", keyHint: "B", icon: Pencil },
  { id: "eraser", label: "지우개", keyHint: "E", icon: Eraser },
  { id: "fill", label: "채우기", keyHint: "G", icon: PaintBucket },
  { id: "pick", label: "스포이드", keyHint: "I", icon: Pipette },
  { id: "line", label: "직선", keyHint: "L", icon: Minus },
  { id: "rect", label: "사각형", keyHint: "R", icon: Square },
];

function FrameThumbnail({
  frame,
  index,
  selected,
  version,
  onSelect,
}: {
  frame: HTMLCanvasElement;
  index: number;
  selected: boolean;
  version: number;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = frame.width;
    c.height = frame.height;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(frame, 0, 0);
  }, [frame, version]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`checker-bg-sm relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
        selected
          ? "border-violet-500 shadow-[0_0_0_2px_rgba(124,92,255,0.35)]"
          : "border-[#2e324a] hover:border-[#4b5073]"
      }`}
    >
      <canvas ref={ref} className="pixelated h-full w-full object-contain" />
      <span className="absolute left-1.5 top-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
        {index + 1}
      </span>
    </button>
  );
}

export default function PixelAnimatorStudio({
  initialProjects,
}: PixelAnimatorStudioProps) {
  // 프레임 캔버스 상태
  const framesRef = useRef<HTMLCanvasElement[]>([]);
  const lastImportedImgRef = useRef<HTMLImageElement | null>(null);
  const historyRef = useRef<HistorySnapshot[]>([]);
  const redoRef = useRef<HistorySnapshot[]>([]);

  const [fw, setFw] = useState(32);
  const [fh, setFh] = useState(32);
  const [inputFw, setInputFw] = useState("32");
  const [inputFh, setInputFh] = useState("32");
  const [cur, setCur] = useState(0);
  const [version, setVersion] = useState(0);

  // 도구 및 보기 상태
  const [tool, setTool] = useState<ToolType>("pen");
  const [color, setColor] = useState("#ff004d");
  const [brushSize, setBrushSize] = useState(1);
  const [zoom, setZoom] = useState(12);
  const [showGrid, setShowGrid] = useState(true);
  const [onionSkin, setOnionSkin] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [fps, setFps] = useState(8);
  const [previewBg, setPreviewBg] = useState<PreviewBg>("checker");
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // 토스트
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Supabase / 모달 상태
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<SpriteProject[]>(initialProjects);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [activeProject, setActiveProject] = useState<SpriteProject | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [authOpen, setAuthOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);

  // 캔버스 및 드로잉 참조
  const viewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const appendFileInputRef = useRef<HTMLInputElement | null>(null);
  const drawingRef = useRef(false);
  const dragStartRef = useRef<[number, number] | null>(null);
  const lastPosRef = useRef<[number, number] | null>(null);
  const shapePreviewEndRef = useRef<[number, number] | null>(null);
  const dragCounterRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  // 초기 기본 슬라임 캐릭터 로드
  useEffect(() => {
    const starter = createStarterSlimeFrames();
    framesRef.current = starter.frames;
    setFw(starter.fw);
    setFh(starter.fh);
    setInputFw(String(starter.fw));
    setInputFh(String(starter.fh));
    setCur(0);
    setZoom(14);
    bump();
  }, [bump]);

  // Supabase Auth 및 좋아요 로컬 상태 로드
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    try {
      const savedLikes = localStorage.getItem("pixel_animator_liked_ids");
      if (savedLikes) {
        setLikedIds(new Set(JSON.parse(savedLikes) as string[]));
      }
    } catch {
      // 무시
    }

    return () => subscription.unsubscribe();
  }, []);

  const fetchProjects = useCallback(async () => {
    setGalleryLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("sprite_projects")
        .select("*, sprite_likes(count)")
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      setProjects((data ?? []) as SpriteProject[]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "갤러리를 불러오지 못했습니다."
      );
    } finally {
      setGalleryLoading(false);
    }
  }, [showToast]);

  // 메인 캔버스 그리기
  const drawMainCanvas = useCallback(() => {
    const canvas = viewCanvasRef.current;
    const frames = framesRef.current;
    if (!canvas || frames.length === 0) return;

    const targetW = fw * zoom;
    const targetH = fh * zoom;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, targetW, targetH);

    // 배경 체커보드
    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < fw; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#24273a" : "#1d2030";
        ctx.fillRect(x * zoom, y * zoom, zoom, zoom);
      }
    }

    // 어니언 스킨 (이전 프레임)
    if (onionSkin && cur > 0 && frames[cur - 1]) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(frames[cur - 1], 0, 0, targetW, targetH);
      ctx.restore();
    }

    // 현재 프레임
    if (frames[cur]) {
      ctx.drawImage(frames[cur], 0, 0, targetW, targetH);
    }

    // 직선 / 사각형 드래그 중 실시간 프리뷰
    if (
      drawingRef.current &&
      (tool === "line" || tool === "rect") &&
      dragStartRef.current &&
      shapePreviewEndRef.current
    ) {
      const overlay = createFrameCanvas(fw, fh);
      const [sx, sy] = dragStartRef.current;
      const [ex, ey] = shapePreviewEndRef.current;
      if (tool === "line") {
        drawPixelLine(overlay, sx, sy, ex, ey, brushSize, color, false);
      } else {
        drawPixelRect(overlay, sx, sy, ex, ey, brushSize, color);
      }
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(overlay, 0, 0, targetW, targetH);
      ctx.restore();
    }

    // 격자선
    if (showGrid && zoom >= 5) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= fw; x++) {
        ctx.moveTo(x * zoom + 0.5, 0);
        ctx.lineTo(x * zoom + 0.5, targetH);
      }
      for (let y = 0; y <= fh; y++) {
        ctx.moveTo(0, y * zoom + 0.5);
        ctx.lineTo(targetW, y * zoom + 0.5);
      }
      ctx.stroke();
    }
  }, [fw, fh, zoom, cur, onionSkin, showGrid, tool, brushSize, color]);

  useEffect(() => {
    drawMainCanvas();
  }, [drawMainCanvas, version]);

  // 우측 실시간 애니메이션 미리보기 루프
  useEffect(() => {
    let rafId = 0;
    let prevIndex = 0;
    let lastTick = 0;

    const tick = (now: number) => {
      const canvas = prevCanvasRef.current;
      const frames = framesRef.current;
      if (canvas && frames.length > 0) {
        if (canvas.width !== fw || canvas.height !== fh) {
          canvas.width = fw;
          canvas.height = fh;
        }
        if (playing && now - lastTick >= 1000 / Math.max(1, fps)) {
          lastTick = now;
          prevIndex = (prevIndex + 1) % frames.length;
        }
        const idx = playing ? prevIndex % frames.length : cur % frames.length;
        const ctx = canvas.getContext("2d");
        if (ctx && frames[idx]) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, fw, fh);
          ctx.drawImage(frames[idx], 0, 0);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [fw, fh, fps, playing, cur]);

  // 히스토리 스냅샷
  const pushHistory = useCallback(() => {
    const frames = framesRef.current;
    const snap: HistorySnapshot = {
      fw,
      fh,
      cur,
      frames: frames.map((f) => getCtx(f).getImageData(0, 0, f.width, f.height)),
    };
    historyRef.current.push(snap);
    if (historyRef.current.length > 50) historyRef.current.shift();
    redoRef.current = [];
  }, [fw, fh, cur]);

  const applySnapshot = useCallback(
    (snap: HistorySnapshot) => {
      framesRef.current = snap.frames.map((imgData) => {
        const c = createFrameCanvas(snap.fw, snap.fh);
        getCtx(c).putImageData(imgData, 0, 0);
        return c;
      });
      setFw(snap.fw);
      setFh(snap.fh);
      setInputFw(String(snap.fw));
      setInputFh(String(snap.fh));
      setCur(Math.min(snap.cur, framesRef.current.length - 1));
      bump();
    },
    [bump]
  );

  const handleUndo = useCallback(() => {
    const prev = historyRef.current.pop();
    if (!prev) return;
    redoRef.current.push({
      fw,
      fh,
      cur,
      frames: framesRef.current.map((f) =>
        getCtx(f).getImageData(0, 0, f.width, f.height)
      ),
    });
    applySnapshot(prev);
  }, [fw, fh, cur, applySnapshot]);

  const handleRedo = useCallback(() => {
    const next = redoRef.current.pop();
    if (!next) return;
    historyRef.current.push({
      fw,
      fh,
      cur,
      frames: framesRef.current.map((f) =>
        getCtx(f).getImageData(0, 0, f.width, f.height)
      ),
    });
    applySnapshot(next);
  }, [fw, fh, cur, applySnapshot]);

  // 프로젝트 초기화 헬퍼
  const resetFrames = useCallback(
    (
      nextW: number,
      nextH: number,
      newFrames?: HTMLCanvasElement[],
      keepActiveProject = false
    ) => {
      const safeW = Math.max(1, Math.min(512, Math.floor(nextW)));
      const safeH = Math.max(1, Math.min(512, Math.floor(nextH)));
      framesRef.current =
        newFrames && newFrames.length > 0
          ? newFrames
          : [createFrameCanvas(safeW, safeH)];
      historyRef.current = [];
      redoRef.current = [];
      setFw(safeW);
      setFh(safeH);
      setInputFw(String(safeW));
      setInputFh(String(safeH));
      setCur(0);
      if (!keepActiveProject) setActiveProject(null);

      // 캔버스 크기에 맞춰 보기 좋은 확대율 자동 선택
      const maxDim = Math.max(safeW, safeH);
      const idealZoom = Math.max(3, Math.min(20, Math.floor(512 / maxDim)));
      setZoom(idealZoom);
      bump();
    },
    [bump]
  );

  // 이미지 파일 불러오기 (단일 시트 자동 분할 또는 다중 이미지 프레임 변환)
  const handleImportFiles = useCallback(
    async (fileList: FileList | File[], appendMode = false) => {
      const files = Array.from(fileList).filter((f) =>
        f.type.startsWith("image/")
      );
      if (files.length === 0) {
        showToast("이미지 파일(PNG, GIF, JPG 등)만 불러올 수 있습니다.");
        return;
      }

      try {
        if (appendMode) {
          pushHistory();
          const imgs = await Promise.all(files.map(loadImageFromFile));
          const added: HTMLCanvasElement[] = [];
          for (const img of imgs) {
            const sliced = autoSliceImage(img);
            for (const f of sliced.frames) {
              const c = createFrameCanvas(fw, fh);
              getCtx(c).drawImage(f, 0, 0, fw, fh);
              added.push(c);
            }
          }
          framesRef.current = [...framesRef.current, ...added].slice(0, 128);
          setCur(framesRef.current.length - 1);
          bump();
          showToast(`${added.length}개 프레임을 타임라인 끝에 추가했습니다.`);
          return;
        }

        if (files.length === 1) {
          const img = await loadImageFromFile(files[0]);
          lastImportedImgRef.current = img;
          const result = autoSliceImage(img);
          resetFrames(result.frameWidth, result.frameHeight, result.frames);
          showToast(result.summary);
        } else {
          // 여러 장을 한 번에 드롭하면 각 이미지를 1프레임으로 합침
          const sorted = [...files].sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { numeric: true })
          );
          const imgs = await Promise.all(sorted.map(loadImageFromFile));
          const baseW = imgs[0].width;
          const baseH = imgs[0].height;
          lastImportedImgRef.current = null;
          const frames = imgs.slice(0, 128).map((img) => {
            const c = createFrameCanvas(baseW, baseH);
            getCtx(c).drawImage(img, 0, 0, baseW, baseH);
            return c;
          });
          resetFrames(baseW, baseH, frames);
          showToast(
            `${frames.length}개 이미지를 ${baseW}×${baseH} 애니메이션으로 불러왔습니다.`
          );
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "이미지 불러오기에 실패했습니다."
        );
      }
    },
    [fw, fh, pushHistory, resetFrames, bump, showToast]
  );

  // 전역 드래그 앤 드롭 이벤트
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current += 1;
      setIsDraggingFile(true);
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current -= 1;
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setIsDraggingFile(false);
      }
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsDraggingFile(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        handleImportFiles(e.dataTransfer.files, false);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [handleImportFiles]);

  // 키보드 단축키
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }

      const key = e.key.toLowerCase();
      const map: Record<string, ToolType> = {
        b: "pen",
        e: "eraser",
        g: "fill",
        i: "pick",
        l: "line",
        r: "rect",
      };
      if (map[key]) {
        setTool(map[key]);
        return;
      }
      if (e.key === "ArrowLeft") {
        setCur((c) => Math.max(0, c - 1));
      } else if (e.key === "ArrowRight") {
        setCur((c) => Math.min(framesRef.current.length - 1, c + 1));
      } else if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  // 캔버스 포인터 좌표 계산
  const getPixelPos = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * fw);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * fh);
    return [x, y];
  };

  const pickColorAt = (x: number, y: number) => {
    const frame = framesRef.current[cur];
    if (!frame || x < 0 || y < 0 || x >= fw || y >= fh) return;
    const d = getCtx(frame).getImageData(x, y, 1, 1).data;
    if (d[3] === 0) return;
    const hex =
      "#" +
      [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, "0")).join("");
    setColor(hex);
  };

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const [x, y] = getPixelPos(e);
    if (x < 0 || y < 0 || x >= fw || y >= fh) return;

    // 우클릭은 즉시 스포이드
    if (e.button === 2 || tool === "pick") {
      pickColorAt(x, y);
      return;
    }

    const frame = framesRef.current[cur];
    if (!frame) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    pushHistory();

    if (tool === "fill") {
      floodFill(frame, x, y, color);
      bump();
      return;
    }

    drawingRef.current = true;
    dragStartRef.current = [x, y];
    lastPosRef.current = [x, y];
    shapePreviewEndRef.current = [x, y];

    if (tool === "pen" || tool === "eraser") {
      drawPixelBrush(frame, x, y, brushSize, color, tool === "eraser");
    }
    drawMainCanvas();
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const [x, y] = getPixelPos(e);
    const frame = framesRef.current[cur];
    if (!frame) return;

    if (tool === "pen" || tool === "eraser") {
      const [lx, ly] = lastPosRef.current ?? [x, y];
      drawPixelLine(frame, lx, ly, x, y, brushSize, color, tool === "eraser");
      lastPosRef.current = [x, y];
      drawMainCanvas();
    } else if (tool === "line" || tool === "rect") {
      shapePreviewEndRef.current = [x, y];
      drawMainCanvas();
    }
  };

  const onCanvasPointerUp = () => {
    if (!drawingRef.current) return;
    const frame = framesRef.current[cur];
    if (
      frame &&
      (tool === "line" || tool === "rect") &&
      dragStartRef.current &&
      shapePreviewEndRef.current
    ) {
      const [sx, sy] = dragStartRef.current;
      const [ex, ey] = shapePreviewEndRef.current;
      if (tool === "line") {
        drawPixelLine(frame, sx, sy, ex, ey, brushSize, color, false);
      } else {
        drawPixelRect(frame, sx, sy, ex, ey, brushSize, color);
      }
    }
    drawingRef.current = false;
    dragStartRef.current = null;
    lastPosRef.current = null;
    shapePreviewEndRef.current = null;
    bump();
  };

  // 프레임 편집 액션
  const addFrame = () => {
    if (framesRef.current.length >= 128) {
      showToast("최대 128프레임까지 만들 수 있습니다.");
      return;
    }
    pushHistory();
    framesRef.current.splice(cur + 1, 0, createFrameCanvas(fw, fh));
    setCur(cur + 1);
    bump();
  };

  const duplicateFrame = () => {
    if (framesRef.current.length >= 128) {
      showToast("최대 128프레임까지 만들 수 있습니다.");
      return;
    }
    pushHistory();
    const cloned = cloneFrameCanvas(framesRef.current[cur]);
    framesRef.current.splice(cur + 1, 0, cloned);
    setCur(cur + 1);
    bump();
  };

  const deleteFrame = () => {
    if (framesRef.current.length <= 1) return;
    pushHistory();
    framesRef.current.splice(cur, 1);
    setCur(Math.min(cur, framesRef.current.length - 1));
    bump();
  };

  const moveFrame = (dir: -1 | 1) => {
    const target = cur + dir;
    if (target < 0 || target >= framesRef.current.length) return;
    pushHistory();
    const list = framesRef.current;
    [list[cur], list[target]] = [list[target], list[cur]];
    setCur(target);
    bump();
  };

  const handleReslice = () => {
    const w = parseInt(inputFw, 10);
    const h = parseInt(inputFh, 10);
    if (!w || !h || w < 1 || h < 1 || w > 512 || h > 512) {
      showToast("프레임 크기는 1~512 사이의 숫자여야 합니다.");
      return;
    }
    if (lastImportedImgRef.current) {
      const frames = sliceImageToFrames(lastImportedImgRef.current, w, h);
      resetFrames(w, h, frames);
      showToast(`${w}×${h} 크기로 ${frames.length}프레임 재분할했습니다.`);
    } else {
      resetFrames(w, h);
      showToast(`${w}×${h} 새 캔버스를 만들었습니다.`);
    }
  };

  // Supabase 클라우드 저장
  const handleCloudSave = async ({
    title,
    authorName,
    isPublic,
    overwriteExisting,
  }: {
    title: string;
    authorName: string;
    isPublic: boolean;
    overwriteExisting: boolean;
  }) => {
    const supabase = createClient();
    const frames = framesRef.current;
    const sheetCanvas = buildSpriteSheet(frames, fw, fh, "vertical");
    const blob = await canvasToBlob(sheetCanvas);

    const folder = user ? user.id : "guest";
    const fileId = crypto.randomUUID();
    const storagePath =
      overwriteExisting && activeProject
        ? activeProject.sheet_path
        : `${folder}/${fileId}.png`;

    const { error: uploadError } = await supabase.storage
      .from("sprites")
      .upload(storagePath, blob, {
        contentType: "image/png",
        upsert: overwriteExisting,
        cacheControl: "3600",
      });

    if (uploadError) {
      throw new Error(`이미지 업로드 실패: ${uploadError.message}`);
    }

    const { data: urlData } = supabase.storage
      .from("sprites")
      .getPublicUrl(storagePath);
    const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

    if (overwriteExisting && activeProject && user) {
      const { data, error } = await supabase
        .from("sprite_projects")
        .update({
          title,
          author_name: authorName,
          frame_width: fw,
          frame_height: fh,
          frame_count: frames.length,
          fps,
          sheet_url: publicUrl,
          is_public: isPublic,
        })
        .eq("id", activeProject.id)
        .select("*, sprite_likes(count)")
        .single();
      if (error) throw new Error(`DB 업데이트 실패: ${error.message}`);
      const updated = data as SpriteProject;
      setActiveProject(updated);
      setProjects((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      showToast(`"${title}" 작품이 업데이트되었습니다!`);
    } else {
      const { data, error } = await supabase
        .from("sprite_projects")
        .insert({
          user_id: user ? user.id : null,
          title,
          author_name: authorName,
          frame_width: fw,
          frame_height: fh,
          frame_count: frames.length,
          fps,
          sheet_path: storagePath,
          sheet_url: publicUrl,
          is_public: user ? isPublic : true,
        })
        .select("*, sprite_likes(count)")
        .single();
      if (error) throw new Error(`DB 저장 실패: ${error.message}`);
      const created = data as SpriteProject;
      setActiveProject(created);
      setProjects((prev) => [created, ...prev]);
      showToast(`"${title}" 작품이 Supabase 클라우드에 저장되었습니다!`);
    }
  };

  // 갤러리 작품 불러오기
  const handleLoadProject = async (project: SpriteProject) => {
    const img = await loadImageFromUrl(project.sheet_url);
    lastImportedImgRef.current = img;
    const frames = sliceImageToFrames(
      img,
      project.frame_width,
      project.frame_height
    ).slice(0, project.frame_count);
    resetFrames(project.frame_width, project.frame_height, frames, true);
    setFps(project.fps);
    setActiveProject(project);
    showToast(
      `"${project.title}" (${project.frame_width}×${project.frame_height}, ${frames.length}프레임) 불러옴`
    );
  };

  // 좋아요
  const handleLikeProject = async (project: SpriteProject) => {
    if (likedIds.has(project.id)) return;
    try {
      let visitorId = localStorage.getItem("pixel_animator_visitor_id");
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem("pixel_animator_visitor_id", visitorId);
      }
      const supabase = createClient();
      const { error } = await supabase.from("sprite_likes").insert({
        project_id: project.id,
        visitor_id: user ? user.id : visitorId,
      });
      if (error && !error.message.includes("duplicate")) {
        throw error;
      }

      const nextSet = new Set(likedIds);
      nextSet.add(project.id);
      setLikedIds(nextSet);
      localStorage.setItem(
        "pixel_animator_liked_ids",
        JSON.stringify(Array.from(nextSet))
      );

      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== project.id) return p;
          const current = p.sprite_likes?.[0]?.count ?? 0;
          return { ...p, sprite_likes: [{ count: current + 1 }] };
        })
      );
    } catch {
      showToast("좋아요 처리 중 오류가 발생했습니다.");
    }
  };

  // 내 작품 삭제
  const handleDeleteProject = async (project: SpriteProject) => {
    if (!user || project.user_id !== user.id) return;
    if (!window.confirm(`"${project.title}" 작품을 삭제할까요?`)) return;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("sprite_projects")
        .delete()
        .eq("id", project.id);
      if (error) throw error;
      await supabase.storage.from("sprites").remove([project.sheet_path]);
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
      if (activeProject?.id === project.id) setActiveProject(null);
      showToast("작품이 삭제되었습니다.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "삭제 중 오류가 발생했습니다."
      );
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    showToast("로그아웃되었습니다.");
  };

  const previewBgClass =
    previewBg === "checker"
      ? "checker-bg"
      : previewBg === "dark"
      ? "bg-[#0d0e14]"
      : previewBg === "light"
      ? "bg-[#f1f3f9]"
      : "bg-[#00b140]";

  const frames = framesRef.current;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0f1018] text-[#eef0ff]">
      {/* 상단 네비게이션 바 */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#2e324a] bg-[#181a26] px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/20">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold tracking-tight text-white">
                PixelAnimator
              </h1>
              <span className="rounded-md border border-[#2e324a] bg-[#0f1018] px-2 py-0.5 text-[11px] font-medium text-violet-300">
                {fw}×{fh} · {frames.length}F
              </span>
              {activeProject && (
                <span className="hidden max-w-44 truncate rounded-md bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-200 sm:inline-block">
                  {activeProject.title}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setGalleryOpen(true);
              fetchProjects();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-[#2e324a] bg-[#222536] px-3 py-1.5 text-xs font-semibold text-[#e2e5fa] transition hover:border-violet-500/60 hover:bg-[#2a2e44]"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-violet-400" />
            갤러리
            <span className="rounded bg-[#0f1018] px-1.5 py-0.5 text-[10px] text-[#9aa0c2]">
              {projects.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSaveOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-violet-600/30 transition hover:bg-violet-500"
          >
            <CloudUpload className="h-3.5 w-3.5" />
            클라우드 저장
          </button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <span className="hidden rounded-lg border border-[#2e324a] bg-[#0f1018] px-2.5 py-1.5 text-xs text-[#c5cae8] md:inline-block">
                {user.email?.split("@")[0]}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1 rounded-xl border border-[#2e324a] bg-[#222536] px-2.5 py-1.5 text-xs text-[#c5cae8] hover:border-rose-500/50 hover:text-rose-300"
                title="로그아웃"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[#2e324a] bg-[#222536] px-3 py-1.5 text-xs font-semibold text-[#c5cae8] hover:border-violet-500/60 hover:text-white"
            >
              <LogIn className="h-3.5 w-3.5" />
              로그인
            </button>
          )}
        </div>
      </header>

      {/* 메인 워크스페이스 (좌측 도구 / 중앙 캔버스 / 우측 미리보기·시트) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* 좌측 도구 패널 */}
        <aside className="w-56 shrink-0 overflow-y-auto border-r border-[#2e324a] bg-[#181a26] p-3.5">
          <div className="space-y-5">
            {/* 그리기 도구 */}
            <section>
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#8e95b8]">
                도구 (우클릭: 스포이드)
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                {TOOL_LIST.map((item) => {
                  const Icon = item.icon;
                  const active = tool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTool(item.id)}
                      className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "border-violet-500 bg-violet-600 text-white shadow-sm shadow-violet-600/30"
                          : "border-[#2e324a] bg-[#222536] text-[#c5cae8] hover:border-[#4b5073] hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5" />
                        {item.label}
                      </span>
                      <span
                        className={`text-[10px] ${
                          active ? "text-violet-200" : "text-[#7c83a6]"
                        }`}
                      >
                        {item.keyHint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 색상 & 팔레트 */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#8e95b8]">
                  색상 팔레트
                </h2>
                <span className="font-mono text-[11px] text-[#9aa0c2]">
                  {color.toUpperCase()}
                </span>
              </div>
              <div className="mb-2.5 flex items-center gap-2">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-9 w-full cursor-pointer rounded-lg border border-[#2e324a] bg-[#0f1018] p-0.5"
                />
              </div>
              <div className="grid grid-cols-6 gap-1">
                {DEFAULT_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setColor(hex);
                      if (tool === "eraser" || tool === "pick") setTool("pen");
                    }}
                    style={{ backgroundColor: hex }}
                    className={`aspect-square rounded-md border transition hover:scale-105 ${
                      color.toLowerCase() === hex
                        ? "border-white ring-2 ring-violet-500"
                        : "border-black/40"
                    }`}
                    title={hex}
                  />
                ))}
              </div>
            </section>

            {/* 브러시 크기 & 확대 */}
            <section className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#9aa0c2]">브러시 크기</span>
                  <span className="font-semibold text-white">{brushSize}px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={8}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#9aa0c2]">캔버스 확대</span>
                  <span className="font-semibold text-white">{zoom}×</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={24}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
            </section>

            {/* 보기 옵션 */}
            <section>
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#8e95b8]">
                보기
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGrid((g) => !g)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                    showGrid
                      ? "border-violet-500/60 bg-violet-500/20 text-violet-200"
                      : "border-[#2e324a] bg-[#222536] text-[#9aa0c2]"
                  }`}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  격자
                </button>
                <button
                  type="button"
                  onClick={() => setOnionSkin((o) => !o)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                    onionSkin
                      ? "border-violet-500/60 bg-violet-500/20 text-violet-200"
                      : "border-[#2e324a] bg-[#222536] text-[#9aa0c2]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  어니언
                </button>
              </div>
            </section>

            {/* 편집 액션 */}
            <section>
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#8e95b8]">
                편집
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  className="flex items-center justify-center gap-1 rounded-xl border border-[#2e324a] bg-[#222536] py-2 text-xs text-[#d6daf2] hover:border-[#4b5073]"
                  title="Ctrl+Z"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  실행취소
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  className="flex items-center justify-center gap-1 rounded-xl border border-[#2e324a] bg-[#222536] py-2 text-xs text-[#d6daf2] hover:border-[#4b5073]"
                  title="Ctrl+Y"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                  다시
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pushHistory();
                    flipFrame(framesRef.current[cur], "horizontal");
                    bump();
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl border border-[#2e324a] bg-[#222536] py-2 text-xs text-[#d6daf2] hover:border-[#4b5073]"
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  좌우반전
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pushHistory();
                    flipFrame(framesRef.current[cur], "vertical");
                    bump();
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl border border-[#2e324a] bg-[#222536] py-2 text-xs text-[#d6daf2] hover:border-[#4b5073]"
                >
                  <FlipVertical2 className="h-3.5 w-3.5" />
                  상하반전
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  pushHistory();
                  getCtx(framesRef.current[cur]).clearRect(0, 0, fw, fh);
                  bump();
                }}
                className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                현재 프레임 비우기
              </button>
            </section>
          </div>
        </aside>

        {/* 중앙 픽셀 캔버스 뷰포트 */}
        <main
          className="relative flex flex-1 flex-col items-center justify-center overflow-auto bg-[#0c0d14] p-8"
          onWheel={(e) => {
            if (e.ctrlKey) {
              e.preventDefault();
              setZoom((z) =>
                Math.max(2, Math.min(24, z + (e.deltaY < 0 ? 1 : -1)))
              );
            }
          }}
        >
          <div className="mb-3 flex items-center gap-2 rounded-full border border-[#2e324a] bg-[#181a26]/90 px-3.5 py-1 text-[11px] text-[#9aa0c2]">
            <span>
              💡 <b className="text-violet-300">64×256</b> 스프라이트 시트 이미지를
              화면에 드래그&amp;드롭하면 자동으로{" "}
              <b className="text-white">64×64 4프레임</b>으로 분할됩니다
            </span>
          </div>

          <div className="rounded-xl border border-[#2e324a] bg-[#141622] p-2 shadow-2xl">
            <canvas
              ref={viewCanvasRef}
              onPointerDown={onCanvasPointerDown}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={onCanvasPointerUp}
              onPointerCancel={onCanvasPointerUp}
              onContextMenu={(e) => e.preventDefault()}
              className="pixelated block cursor-crosshair touch-none"
            />
          </div>
        </main>

        {/* 우측 미리보기 & 시트 관리 패널 */}
        <aside className="w-72 shrink-0 overflow-y-auto border-l border-[#2e324a] bg-[#181a26] p-3.5">
          <div className="space-y-5">
            {/* 애니메이션 미리보기 */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#8e95b8]">
                  애니메이션 미리보기
                </h2>
                <div className="flex gap-1">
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
                      onClick={() => setPreviewBg(id)}
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        previewBg === id
                          ? "bg-violet-600 text-white"
                          : "bg-[#222536] text-[#9aa0c2] hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={`${previewBgClass} flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-[#2e324a] p-3`}
              >
                <canvas
                  ref={prevCanvasRef}
                  className="pixelated h-full w-full object-contain"
                />
              </div>

              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                    playing
                      ? "bg-violet-600 text-white hover:bg-violet-500"
                      : "border border-[#2e324a] bg-[#222536] text-[#d6daf2] hover:bg-[#2c3047]"
                  }`}
                >
                  {playing ? (
                    <>
                      <Pause className="h-3.5 w-3.5" /> 정지 (Space)
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> 재생 (Space)
                    </>
                  )}
                </button>
              </div>

              <div className="mt-2.5">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#9aa0c2]">속도</span>
                  <span className="font-semibold text-violet-300">{fps} FPS</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
            </section>

            {/* 이미지 불러오기 & 자동/수동 분할 */}
            <section className="border-t border-[#2e324a] pt-4">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#8e95b8]">
                스프라이트 시트 불러오기
              </h2>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files) handleImportFiles(e.target.files, false);
                  e.target.value = "";
                }}
              />
              <input
                ref={appendFileInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files) handleImportFiles(e.target.files, true);
                  e.target.value = "";
                }}
              />

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
                >
                  <Upload className="h-3.5 w-3.5" />
                  시트 열기
                </button>
                <button
                  type="button"
                  onClick={() => appendFileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#2e324a] bg-[#222536] py-2 text-xs font-semibold text-[#d6daf2] hover:border-[#4b5073]"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  프레임 추가
                </button>
              </div>

              <div className="mt-3">
                <label className="mb-1 block text-[11px] text-[#9aa0c2]">
                  프레임 크기 (가로 × 세로 px)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={512}
                    value={inputFw}
                    onChange={(e) => setInputFw(e.target.value)}
                    className="w-full rounded-lg border border-[#2e324a] bg-[#0f1018] px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
                  />
                  <span className="text-xs text-[#9aa0c2]">×</span>
                  <input
                    type="number"
                    min={1}
                    max={512}
                    value={inputFh}
                    onChange={(e) => setInputFh(e.target.value)}
                    className="w-full rounded-lg border border-[#2e324a] bg-[#0f1018] px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleReslice}
                  className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#2e324a] bg-[#222536] py-2 text-xs font-semibold text-[#d6daf2] hover:border-violet-500/60"
                >
                  <Scissors className="h-3.5 w-3.5" />이 크기로 다시 분할 / 새 캔버스
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1">
                {[16, 32, 64].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      lastImportedImgRef.current = null;
                      resetFrames(size, size);
                      showToast(`${size}×${size} 새 빈 캔버스를 열었습니다.`);
                    }}
                    className="flex-1 rounded-lg border border-[#2e324a] bg-[#0f1018] py-1 text-[11px] text-[#9aa0c2] hover:border-violet-500/50 hover:text-white"
                  >
                    새 {size}×{size}
                  </button>
                ))}
              </div>
            </section>

            {/* 내보내기 */}
            <section className="border-t border-[#2e324a] pt-4">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#8e95b8]">
                PNG 내보내기
              </h2>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadCanvasPng(
                      buildSpriteSheet(framesRef.current, fw, fh, "vertical"),
                      `sprite_${fw}x${fh * framesRef.current.length}.png`
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-[#2e324a] bg-[#222536] px-3 py-2 text-xs font-semibold text-[#d6daf2] hover:border-violet-500/60"
                >
                  <span className="flex items-center gap-1.5">
                    <Download className="h-3.5 w-3.5 text-violet-400" />
                    세로 시트 PNG
                  </span>
                  <span className="text-[10px] text-[#9aa0c2]">
                    {fw}×{fh * frames.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadCanvasPng(
                      buildSpriteSheet(framesRef.current, fw, fh, "horizontal"),
                      `sprite_${fw * framesRef.current.length}x${fh}.png`
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-[#2e324a] bg-[#222536] px-3 py-2 text-xs font-semibold text-[#d6daf2] hover:border-violet-500/60"
                >
                  <span className="flex items-center gap-1.5">
                    <Download className="h-3.5 w-3.5 text-sky-400" />
                    가로 시트 PNG
                  </span>
                  <span className="text-[10px] text-[#9aa0c2]">
                    {fw * frames.length}×{fh}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadCanvasPng(
                      framesRef.current[cur],
                      `frame_${cur + 1}_${fw}x${fh}.png`
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-[#2e324a] bg-[#222536] px-3 py-2 text-xs font-semibold text-[#d6daf2] hover:border-violet-500/60"
                >
                  <span className="flex items-center gap-1.5">
                    <Download className="h-3.5 w-3.5 text-emerald-400" />
                    현재 프레임 PNG
                  </span>
                  <span className="text-[10px] text-[#9aa0c2]">
                    #{cur + 1}
                  </span>
                </button>
              </div>
            </section>
          </div>
        </aside>
      </div>

      {/* 하단 프레임 타임라인 */}
      <footer className="flex h-28 shrink-0 items-center gap-3 border-t border-[#2e324a] bg-[#181a26] px-4">
        <div className="flex shrink-0 flex-col gap-1.5">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={addFrame}
              className="flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
            >
              <Plus className="h-3.5 w-3.5" />새 프레임
            </button>
            <button
              type="button"
              onClick={duplicateFrame}
              className="flex items-center gap-1 rounded-lg border border-[#2e324a] bg-[#222536] px-2.5 py-1.5 text-xs font-semibold text-[#d6daf2] hover:border-[#4b5073]"
            >
              <Copy className="h-3.5 w-3.5" />
              복제
            </button>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => moveFrame(-1)}
              disabled={cur === 0}
              className="flex flex-1 items-center justify-center rounded-lg border border-[#2e324a] bg-[#222536] py-1 text-xs text-[#c5cae8] hover:border-[#4b5073] disabled:opacity-40"
              title="프레임 왼쪽으로 이동"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveFrame(1)}
              disabled={cur >= frames.length - 1}
              className="flex flex-1 items-center justify-center rounded-lg border border-[#2e324a] bg-[#222536] py-1 text-xs text-[#c5cae8] hover:border-[#4b5073] disabled:opacity-40"
              title="프레임 오른쪽으로 이동"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={deleteFrame}
              disabled={frames.length <= 1}
              className="flex flex-1 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 py-1 text-xs text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
              title="프레임 삭제"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center gap-2.5 overflow-x-auto py-1">
          {frames.map((frame, idx) => (
            <FrameThumbnail
              key={idx}
              frame={frame}
              index={idx}
              selected={idx === cur}
              version={version}
              onSelect={() => setCur(idx)}
            />
          ))}
        </div>
      </footer>

      {/* 드래그 앤 드롭 오버레이 */}
      {isDraggingFile && (
        <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-violet-600/80 backdrop-blur-xs">
          <div className="rounded-3xl border-2 border-dashed border-white/80 bg-black/30 px-12 py-10 text-center shadow-2xl">
            <Upload className="mx-auto mb-3 h-12 w-12 text-white" />
            <p className="text-2xl font-extrabold text-white">
              여기에 스프라이트 이미지를 놓으세요!
            </p>
            <p className="mt-2 text-sm text-violet-100">
              64×256 시트는 자동으로 64×64 4프레임 애니메이션으로 변환됩니다.
            </p>
          </div>
        </div>
      )}

      {/* 토스트 알림 */}
      {toast && (
        <div className="fixed bottom-32 left-1/2 z-50 -translate-x-1/2 rounded-full border border-violet-500/50 bg-[#181a26]/95 px-5 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* 모달들 */}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(msg) => {
          showToast(msg);
          fetchProjects();
        }}
      />

      <SaveModal
        open={saveOpen}
        user={user}
        activeProject={activeProject}
        frameWidth={fw}
        frameHeight={fh}
        frameCount={frames.length}
        fps={fps}
        onClose={() => setSaveOpen(false)}
        onSave={handleCloudSave}
      />

      <GalleryModal
        open={galleryOpen}
        user={user}
        projects={projects}
        loading={galleryLoading}
        likedIds={likedIds}
        onClose={() => setGalleryOpen(false)}
        onRefresh={fetchProjects}
        onLoadProject={handleLoadProject}
        onLikeProject={handleLikeProject}
        onDeleteProject={handleDeleteProject}
      />
    </div>
  );
}
