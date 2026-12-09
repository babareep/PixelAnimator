"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Upload,
  Search,
  HardDrive,
  Film,
  Image as ImageIcon,
  Heart,
  Play,
  Pause,
  RefreshCw,
  LogIn,
  LogOut,
  Sparkles,
  Download,
  Sun,
  Moon,
  Grid2X2,
  LayoutGrid,
  User as UserIcon,
  Loader2,
  FileImage,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { SpriteAsset, SpriteLayout, ThemeMode } from "@/types/sprite";
import {
  analyzePngSprite,
  isPngFile,
  loadImageElement,
  stripPngExtension,
} from "@/lib/sprite-analyzer";
import SpritePlayerCanvas from "./SpritePlayerCanvas";
import AssetDetailModal from "./AssetDetailModal";
import AuthModal from "./AuthModal";

interface SpriteDriveAppProps {
  initialAssets: SpriteAsset[];
}

type NavFilter = "all" | "animated" | "static" | "mine" | "liked";

function createSamplePngFile(kind: "sheet_64x256" | "square_64x64"): Promise<File> {
  return new Promise((resolve, reject) => {
    const fw = 64;
    const fh = 64;
    const frames = kind === "sheet_64x256" ? 4 : 1;
    const canvas = document.createElement("canvas");
    canvas.width = fw;
    canvas.height = fh * frames;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("캔버스 생성 실패"));
      return;
    }

    const bounce = [0, -4, -6, -2];
    const squash = [0, -2, -2, 2];

    for (let f = 0; f < frames; f++) {
      const oy = f * fh;
      const dy = bounce[f];
      const sx = squash[f];

      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(18 - sx, oy + 54, 28 + sx * 2, 4);

      ctx.fillStyle = "#1d2b53";
      ctx.fillRect(16 - sx, oy + 26 + dy, 32 + sx * 2, 26);
      ctx.fillRect(20 - sx, oy + 22 + dy, 24 + sx * 2, 4);
      ctx.fillRect(14 - sx, oy + 32 + dy, 36 + sx * 2, 18);

      ctx.fillStyle = kind === "sheet_64x256" ? "#29adff" : "#ff77a8";
      ctx.fillRect(18 - sx, oy + 26 + dy, 28 + sx * 2, 24);
      ctx.fillRect(22 - sx, oy + 24 + dy, 20 + sx * 2, 2);
      ctx.fillRect(16 - sx, oy + 32 + dy, 32 + sx * 2, 16);

      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.6;
      ctx.fillRect(22 - sx, oy + 28 + dy, 8, 4);
      ctx.fillRect(20 - sx, oy + 32 + dy, 4, 4);
      ctx.globalAlpha = 1;

      ctx.fillStyle = "#ffec27";
      ctx.fillRect(30, oy + 16 + dy, 4, 6);
      ctx.fillRect(28, oy + 14 + dy, 8, 4);

      ctx.fillStyle = "#1d2b53";
      const eyeY = f === 2 ? oy + 38 + dy : oy + 36 + dy;
      const eyeH = f === 2 ? 2 : 6;
      ctx.fillRect(24, eyeY, 4, eyeH);
      ctx.fillRect(36, eyeY, 4, eyeH);

      ctx.fillStyle = "#ff4d79";
      ctx.fillRect(20, oy + 42 + dy, 4, 2);
      ctx.fillRect(40, oy + 42 + dy, 4, 2);
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("샘플 PNG 생성 실패"));
        return;
      }
      const name =
        kind === "sheet_64x256"
          ? "slime_bounce_64x256.png"
          : "pink_slime_64x64.png";
      resolve(new File([blob], name, { type: "image/png" }));
    }, "image/png");
  });
}

export default function SpriteDriveApp({ initialAssets }: SpriteDriveAppProps) {
  const [assets, setAssets] = useState<SpriteAsset[]>(initialAssets);
  const [user, setUser] = useState<User | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());

  // 테마 (다크 / 라이트)
  const [theme, setTheme] = useState<ThemeMode>("dark");

  // 보기 & 필터
  const [navFilter, setNavFilter] = useState<NavFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [globalPlaying, setGlobalPlaying] = useState(true);
  const [largeCards, setLargeCards] = useState(false);
  const [loading, setLoading] = useState(false);

  // 업로드 진행 상태
  const [uploadStatus, setUploadStatus] = useState<{
    active: boolean;
    done: number;
    total: number;
    currentName: string;
  }>({ active: false, done: 0, total: 0, currentName: "" });

  // 모달 & 드래그
  const [selectedAsset, setSelectedAsset] = useState<SpriteAsset | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragCounterRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  // 테마 초기화 & 동기화
  useEffect(() => {
    try {
      const saved = localStorage.getItem("pixel_drive_theme");
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.setAttribute("data-theme", saved);
      } else {
        document.documentElement.setAttribute("data-theme", "dark");
      }
    } catch {
      document.documentElement.setAttribute("data-theme", "dark");
    }
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("pixel_drive_theme", next);
    } catch {
      // 무시
    }
  };

  // Auth 및 로컬 좋아요 복원
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    try {
      const raw = localStorage.getItem("pixel_drive_liked_ids");
      if (raw) setLikedIds(new Set(JSON.parse(raw) as string[]));
    } catch {
      // 무시
    }

    return () => subscription.unsubscribe();
  }, []);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("sprite_projects")
        .select("*, sprite_likes(count)")
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      setAssets((data ?? []) as SpriteAsset[]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "목록을 불러오지 못했습니다."
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  /**
   * PNG 파일 즉시 자동 업로드:
   * - PNG가 아닌 파일은 거부
   * - n × n 정사각형 PNG → 그대로 단일 이미지로 업로드
   * - 64 × 256 같은 시트 PNG → 자동으로 64 × 64 4프레임 애니메이션으로 잘라서 업로드
   */
  const handleUploadPngFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const all = Array.from(fileList);
      if (all.length === 0) return;

      const pngFiles = all.filter(isPngFile);
      const skipped = all.length - pngFiles.length;

      if (pngFiles.length === 0) {
        showToast("PNG 파일(.png)만 업로드할 수 있습니다.");
        return;
      }

      setUploadStatus({
        active: true,
        done: 0,
        total: pngFiles.length,
        currentName: pngFiles[0].name,
      });

      const supabase = createClient();
      const folderPrefix = user ? user.id : "guest";
      const authorName = user?.email?.split("@")[0] ?? "익명 도터";
      const uploaded: SpriteAsset[] = [];
      let animatedCount = 0;

      try {
        for (let i = 0; i < pngFiles.length; i++) {
          const file = pngFiles[i];
          setUploadStatus({
            active: true,
            done: i,
            total: pngFiles.length,
            currentName: file.name,
          });

          const objectUrl = URL.createObjectURL(file);
          let origW = 64;
          let origH = 64;
          try {
            const img = await loadImageElement(objectUrl);
            origW = img.naturalWidth || img.width;
            origH = img.naturalHeight || img.height;
          } finally {
            URL.revokeObjectURL(objectUrl);
          }

          const plan = analyzePngSprite(origW, origH);
          if (plan.isAnimated) animatedCount += 1;

          const storagePath = `${folderPrefix}/${crypto.randomUUID()}.png`;
          const { error: uploadError } = await supabase.storage
            .from("sprites")
            .upload(storagePath, file, {
              contentType: "image/png",
              upsert: false,
              cacheControl: "3600",
            });

          if (uploadError) {
            throw new Error(`'${file.name}' 업로드 실패: ${uploadError.message}`);
          }

          const { data: urlData } = supabase.storage
            .from("sprites")
            .getPublicUrl(storagePath);

          const cleanFileName = file.name.trim() || "untitled.png";
          const cleanTitle = stripPngExtension(cleanFileName).slice(0, 80);

          const { data, error: dbError } = await supabase
            .from("sprite_projects")
            .insert({
              user_id: user ? user.id : null,
              author_name: authorName,
              title: cleanTitle,
              file_name: cleanFileName,
              folder: plan.isAnimated ? "애니메이션" : "단일 이미지",
              is_animated: plan.isAnimated,
              layout: plan.layout,
              original_width: origW,
              original_height: origH,
              frame_width: plan.frameWidth,
              frame_height: plan.frameHeight,
              frame_count: plan.frameCount,
              fps: 8,
              sheet_path: storagePath,
              sheet_url: urlData.publicUrl,
              is_public: true,
            })
            .select("*, sprite_likes(count)")
            .single();

          if (dbError) {
            throw new Error(`'${file.name}' 저장 실패: ${dbError.message}`);
          }

          uploaded.push(data as SpriteAsset);
        }

        setAssets((prev) => [...uploaded.reverse(), ...prev]);

        if (uploaded.length === 1) {
          const item = uploaded[0];
          const extra = skipped > 0 ? ` (PNG 외 ${skipped}개 제외)` : "";
          showToast(
            item.is_animated
              ? `"${item.file_name}" → ${item.frame_width}×${item.frame_height} ${item.frame_count}프레임 애니메이션으로 자동 분할 완료!${extra}`
              : `"${item.file_name}" (${item.original_width}×${item.original_height}) 업로드 완료!${extra}`
          );
        } else {
          const extra = skipped > 0 ? ` (PNG 외 ${skipped}개 제외)` : "";
          showToast(
            `PNG ${uploaded.length}개 업로드 완료 (자동 분할 애니메이션 ${animatedCount}개)${extra}`
          );
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "업로드 중 오류가 발생했습니다."
        );
      } finally {
        setUploadStatus({ active: false, done: 0, total: 0, currentName: "" });
      }
    },
    [user, showToast]
  );

  // 전역 드래그 앤 드롭 → 즉시 자동 판별 & 업로드
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.types?.includes("Files")) {
        dragCounterRef.current += 1;
        setIsDraggingOver(true);
      }
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current -= 1;
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setIsDraggingOver(false);
      }
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsDraggingOver(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        handleUploadPngFiles(e.dataTransfer.files);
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
  }, [handleUploadPngFiles]);

  // 좋아요
  const handleLike = async (asset: SpriteAsset) => {
    if (likedIds.has(asset.id)) return;
    try {
      let visitorId = localStorage.getItem("pixel_drive_visitor_id");
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem("pixel_drive_visitor_id", visitorId);
      }
      const supabase = createClient();
      const { error } = await supabase.from("sprite_likes").insert({
        project_id: asset.id,
        visitor_id: user ? user.id : visitorId,
      });
      if (error && !error.message.includes("duplicate")) throw error;

      const nextSet = new Set(likedIds);
      nextSet.add(asset.id);
      setLikedIds(nextSet);
      localStorage.setItem(
        "pixel_drive_liked_ids",
        JSON.stringify(Array.from(nextSet))
      );

      const applyLike = (item: SpriteAsset) => {
        if (item.id !== asset.id) return item;
        const count = item.sprite_likes?.[0]?.count ?? 0;
        return { ...item, sprite_likes: [{ count: count + 1 }] };
      };
      setAssets((prev) => prev.map(applyLike));
      setSelectedAsset((prev) => (prev ? applyLike(prev) : null));
    } catch {
      showToast("좋아요 처리 중 오류가 발생했습니다.");
    }
  };

  // 수정
  const handleUpdateAsset = async (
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
  ) => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("sprite_projects")
      .update(patch)
      .eq("id", assetId)
      .select("*, sprite_likes(count)")
      .single();
    if (error) {
      showToast(`수정 실패: ${error.message}`);
      return;
    }
    const updated = data as SpriteAsset;
    setAssets((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    setSelectedAsset(updated);
    showToast("변경 사항이 저장되었습니다.");
  };

  // 삭제
  const handleDeleteAsset = async (asset: SpriteAsset) => {
    if (!user || asset.user_id !== user.id) return;
    if (!window.confirm(`"${asset.file_name || asset.title}" 파일을 삭제할까요?`))
      return;
    const supabase = createClient();
    const { error } = await supabase
      .from("sprite_projects")
      .delete()
      .eq("id", asset.id);
    if (error) {
      showToast(`삭제 실패: ${error.message}`);
      return;
    }
    await supabase.storage.from("sprites").remove([asset.sheet_path]);
    setAssets((prev) => prev.filter((a) => a.id !== asset.id));
    showToast("파일이 삭제되었습니다.");
  };

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((a) => {
      if (navFilter === "animated" && !a.is_animated) return false;
      if (navFilter === "static" && a.is_animated) return false;
      if (navFilter === "mine" && (!user || a.user_id !== user.id))
        return false;
      if (navFilter === "liked" && !likedIds.has(a.id)) return false;
      if (q) {
        const fname = a.file_name || `${a.title}.png`;
        if (
          !fname.toLowerCase().includes(q) &&
          !a.title.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [assets, navFilter, searchQuery, user, likedIds]);

  const handleSampleUpload = async (kind: "sheet_64x256" | "square_64x64") => {
    try {
      const file = await createSamplePngFile(kind);
      await handleUploadPngFiles([file]);
    } catch {
      showToast("샘플 PNG 생성에 실패했습니다.");
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-main)]">
      {/* PNG 전용 숨김 입력 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,.png"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) handleUploadPngFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* 상단 헤더 */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-surface)] px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-md shadow-violet-500/20">
            <HardDrive className="h-5 w-5 text-white" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-sm font-extrabold tracking-tight text-[var(--text-main)]">
              PixelDrive
            </h1>
            <p className="text-[11px] text-[var(--text-sub)]">
              PNG 도트 보관함 · 자동 분할 재생
            </p>
          </div>
        </div>

        {/* 파일명 검색 */}
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="PNG 파일 이름 검색..."
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-input)] py-2 pl-10 pr-4 text-sm text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none transition focus:border-violet-500"
          />
        </div>

        {/* 우측 컨트롤: 업로드 / 다크·라이트 전환 / 로그인 */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={uploadStatus.active}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-violet-600/25 transition hover:bg-violet-500 disabled:opacity-50"
          >
            {uploadStatus.active ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">PNG 올리기</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:border-violet-500/60"
            title={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" />
                <span className="hidden md:inline">라이트</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-violet-600" />
                <span className="hidden md:inline">다크</span>
              </>
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <span className="hidden items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-sub)] md:inline-flex">
                <UserIcon className="h-3.5 w-3.5 text-violet-500" />
                {user.email?.split("@")[0]}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await createClient().auth.signOut();
                  showToast("로그아웃되었습니다.");
                }}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] p-2 text-[var(--text-sub)] hover:border-rose-500/50 hover:text-rose-500"
                title="로그아웃"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs font-semibold text-[var(--text-main)] hover:border-violet-500/60"
            >
              <LogIn className="h-4 w-4" />
              <span className="hidden sm:inline">로그인</span>
            </button>
          )}
        </div>
      </header>

      {/* 본문 */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* 좌측 드라이브 사이드바 */}
        <aside className="hidden w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-[var(--border)] bg-[var(--bg-surface)] p-3.5 md:flex">
          <div className="space-y-5">
            <button
              type="button"
              disabled={uploadStatus.active}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-500/40 bg-violet-500/15 py-3 text-sm font-bold text-violet-500 transition hover:bg-violet-500/25 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />+ PNG 드롭 / 선택
            </button>

            <nav className="space-y-1">
              <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                보관함
              </p>
              {(
                [
                  ["all", "전체 PNG", HardDrive, assets.length],
                  [
                    "animated",
                    "자동 분할 애니메이션",
                    Film,
                    assets.filter((a) => a.is_animated).length,
                  ],
                  [
                    "static",
                    "정사각형 / 단일 PNG",
                    ImageIcon,
                    assets.filter((a) => !a.is_animated).length,
                  ],
                  ...(user
                    ? [
                        [
                          "mine",
                          "내가 올린 파일",
                          UserIcon,
                          assets.filter((a) => a.user_id === user.id).length,
                        ] as const,
                      ]
                    : []),
                  [
                    "liked",
                    "좋아요한 파일",
                    Heart,
                    assets.filter((a) => likedIds.has(a.id)).length,
                  ],
                ] as const
              ).map(([id, label, Icon, count]) => {
                const active = navFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setNavFilter(id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-violet-600 text-white"
                        : "text-[var(--text-sub)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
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
          </div>

          {/* 자동 분할 규칙 안내 + 빠른 테스트 */}
          <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface-2)] p-3.5">
            <p className="text-xs font-bold text-[var(--text-main)]">
              자동 처리 규칙 (PNG 전용)
            </p>
            <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-[var(--text-sub)]">
              <li>
                • <b>n×n 정사각형</b> → 그대로 업로드
              </li>
              <li>
                • <b>64×256 등 시트</b> → 64×64 <b>4장</b>으로 자동 분할 재생
              </li>
            </ul>
            <div className="mt-3 space-y-1.5">
              <button
                type="button"
                disabled={uploadStatus.active}
                onClick={() => handleSampleUpload("sheet_64x256")}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600/15 py-1.5 text-[11px] font-semibold text-violet-500 hover:bg-violet-600/25 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                64×256 시트 테스트 올리기
              </button>
              <button
                type="button"
                disabled={uploadStatus.active}
                onClick={() => handleSampleUpload("square_64x64")}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] py-1.5 text-[11px] font-semibold text-[var(--text-sub)] hover:text-[var(--text-main)] disabled:opacity-50"
              >
                <FileImage className="h-3.5 w-3.5" />
                64×64 정사각형 테스트 올리기
              </button>
            </div>
          </div>
        </aside>

        {/* 메인 갤러리 영역 */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* 서브 툴바 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-surface)] px-5 py-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                {navFilter === "all"
                  ? "전체 PNG 보관함"
                  : navFilter === "animated"
                  ? "자동 분할 애니메이션"
                  : navFilter === "static"
                  ? "정사각형 / 단일 PNG"
                  : navFilter === "mine"
                  ? "내가 올린 파일"
                  : "좋아요한 파일"}
              </h2>
              <span className="rounded-full bg-[var(--bg-surface-2)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-sub)]">
                {filteredAssets.length}개
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGlobalPlaying((p) => !p)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  globalPlaying
                    ? "border-violet-500/50 bg-violet-500/15 text-violet-500"
                    : "border-[var(--border)] bg-[var(--bg-surface-2)] text-[var(--text-sub)]"
                }`}
              >
                {globalPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" /> 자동재생 켜짐
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" /> 일시정지됨
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setLargeCards((v) => !v)}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] p-1.5 text-[var(--text-sub)] hover:text-[var(--text-main)]"
                title={largeCards ? "기본 카드 크기" : "큰 카드 크기"}
              >
                {largeCards ? (
                  <LayoutGrid className="h-4 w-4" />
                ) : (
                  <Grid2X2 className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={fetchAssets}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] p-1.5 text-[var(--text-sub)] hover:text-[var(--text-main)]"
                title="새로고침"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* 업로드 진행 표시 바 */}
          {uploadStatus.active && (
            <div className="flex items-center gap-3 border-b border-violet-500/30 bg-violet-500/10 px-5 py-2.5 text-xs font-semibold text-violet-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                PNG 분석 및 업로드 중 ({uploadStatus.done + 1}/
                {uploadStatus.total}):{" "}
                <span className="font-mono">{uploadStatus.currentName}</span>
              </span>
            </div>
          )}

          {/* 갤러리 그리드 */}
          <div className="flex-1 overflow-y-auto p-5">
            {filteredAssets.length === 0 ? (
              <div className="mx-auto mt-6 flex max-w-xl flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-8 py-16 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-500">
                  <Upload className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[var(--text-main)]">
                  {assets.length === 0
                    ? "PNG 도트 이미지를 여기에 끌어다 놓으세요!"
                    : "검색 결과가 없습니다."}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-sub)]">
                  <b>n×n 정사각형 PNG</b>는 그대로 올라가고,{" "}
                  <b>64×256 같은 시트 PNG</b>는 알아서{" "}
                  <b>64×64 4프레임 애니메이션</b>으로 잘라 바로 재생합니다.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={uploadStatus.active}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-violet-500"
                  >
                    <Upload className="h-4 w-4" />
                    PNG 파일 선택
                  </button>
                  <button
                    type="button"
                    disabled={uploadStatus.active}
                    onClick={() => handleSampleUpload("sheet_64x256")}
                    className="flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-xs font-semibold text-violet-500 hover:bg-violet-500/20"
                  >
                    <Sparkles className="h-4 w-4" />
                    64×256 자동 분할 체험
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`grid gap-4 ${
                  largeCards
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                    : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
                }`}
              >
                {filteredAssets.map((asset) => {
                  const likeCount = asset.sprite_likes?.[0]?.count ?? 0;
                  const isLiked = likedIds.has(asset.id);
                  const displayFileName =
                    asset.file_name ||
                    (asset.title.toLowerCase().endsWith(".png")
                      ? asset.title
                      : `${asset.title}.png`);

                  return (
                    <div
                      key={asset.id}
                      onClick={() => setSelectedAsset(asset)}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-xs transition hover:-translate-y-0.5 hover:border-violet-500/70 hover:shadow-lg"
                    >
                      {/* 도트 이미지 / 자동재생 애니메이션 영역 */}
                      <div className="checker-bg relative flex aspect-square items-center justify-center p-4">
                        <SpritePlayerCanvas
                          src={asset.sheet_url}
                          frameWidth={asset.frame_width}
                          frameHeight={asset.frame_height}
                          frameCount={asset.frame_count}
                          layout={asset.layout}
                          fps={asset.fps}
                          playing={globalPlaying}
                        />

                        {/* 좌상단 자동 분할 / 해상도 배지 */}
                        <div className="absolute left-2 top-2">
                          {asset.is_animated ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-600/95 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                              <Film className="h-2.5 w-2.5" />
                              {asset.frame_width}×{asset.frame_height} ·{" "}
                              {asset.frame_count}장
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                              <ImageIcon className="h-2.5 w-2.5" />
                              {asset.original_width}×{asset.original_height}
                            </span>
                          )}
                        </div>

                        {/* 우상단 빠른 다운로드 */}
                        <a
                          href={asset.sheet_url}
                          download={displayFileName}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-2 top-2 rounded-lg bg-black/70 p-1.5 text-white opacity-0 transition hover:bg-violet-600 group-hover:opacity-100"
                          title="원본 PNG 다운로드"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </div>

                      {/* 카드 하단: 파일 이름 + 메타정보 */}
                      <div className="flex flex-col gap-1 border-t border-[var(--border)] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <FileImage className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                            <h3
                              className="truncate font-mono text-xs font-bold text-[var(--text-main)]"
                              title={displayFileName}
                            >
                              {displayFileName}
                            </h3>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLike(asset);
                            }}
                            disabled={isLiked}
                            className={`flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] transition ${
                              isLiked
                                ? "text-rose-500"
                                : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-rose-500"
                            }`}
                          >
                            <Heart
                              className={`h-3 w-3 ${isLiked ? "fill-rose-500" : ""}`}
                            />
                            {likeCount}
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                          <span>
                            원본 {asset.original_width}×{asset.original_height}
                          </span>
                          <span>
                            {asset.is_animated
                              ? `${asset.fps} FPS 자동재생`
                              : "단일 PNG"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* 전역 드래그 앤 드롭 오버레이 */}
      {isDraggingOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-violet-600/80 backdrop-blur-xs">
          <div className="rounded-3xl border-2 border-dashed border-white/85 bg-black/35 px-14 py-12 text-center shadow-2xl">
            <Upload className="mx-auto mb-3 h-12 w-12 text-white" />
            <p className="text-2xl font-extrabold text-white">
              PNG 파일을 여기에 놓으면 바로 올라갑니다!
            </p>
            <p className="mt-2 text-sm text-violet-100">
              n×n 정사각형은 그대로, 64×256 같은 시트는 자동으로 4장 애니메이션으로
              잘라 재생합니다.
            </p>
          </div>
        </div>
      )}

      {/* 토스트 알림 */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-violet-500/40 bg-[var(--bg-surface)] px-5 py-2.5 text-xs font-semibold text-[var(--text-main)] shadow-2xl">
          {toast}
        </div>
      )}

      {/* 상세 뷰어 & 로그인 모달 */}
      <AssetDetailModal
        asset={selectedAsset}
        user={user}
        isLiked={selectedAsset ? likedIds.has(selectedAsset.id) : false}
        onClose={() => setSelectedAsset(null)}
        onLike={handleLike}
        onDelete={handleDeleteAsset}
        onUpdate={handleUpdateAsset}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(msg) => {
          showToast(msg);
          fetchAssets();
        }}
      />
    </div>
  );
}
