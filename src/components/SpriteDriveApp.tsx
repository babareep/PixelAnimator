"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Upload,
  Search,
  Folder,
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
  Lock,
  Grid2X2,
  LayoutGrid,
  User as UserIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PreviewBg, SpriteAsset, SpriteLayout } from "@/types/sprite";
import { DEFAULT_FOLDERS } from "@/lib/sprite-analyzer";
import SpritePlayerCanvas from "./SpritePlayerCanvas";
import UploadDialog, { type PreparedUploadItem } from "./UploadDialog";
import AssetDetailModal from "./AssetDetailModal";
import AuthModal from "./AuthModal";

interface SpriteDriveAppProps {
  initialAssets: SpriteAsset[];
}

type NavFilter = "all" | "mine" | "animated" | "static" | "liked";

/**
 * 64x256 (64x64 4프레임 세로 시트) 샘플 PNG File을 생성해
 * 사용자가 로컬 파일 없이도 자동 분할 업로드를 바로 체험할 수 있게 돕습니다.
 */
function createSample64x256File(): Promise<File> {
  return new Promise((resolve, reject) => {
    const fw = 64;
    const fh = 64;
    const frames = 4;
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

      // 그림자
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.fillRect(18 - sx, oy + 54, 28 + sx * 2, 4);

      // 외곽선
      ctx.fillStyle = "#1d2b53";
      ctx.fillRect(16 - sx, oy + 26 + dy, 32 + sx * 2, 26);
      ctx.fillRect(20 - sx, oy + 22 + dy, 24 + sx * 2, 4);
      ctx.fillRect(14 - sx, oy + 32 + dy, 36 + sx * 2, 18);

      // 몸통
      ctx.fillStyle = "#29adff";
      ctx.fillRect(18 - sx, oy + 26 + dy, 28 + sx * 2, 24);
      ctx.fillRect(22 - sx, oy + 24 + dy, 20 + sx * 2, 2);
      ctx.fillRect(16 - sx, oy + 32 + dy, 32 + sx * 2, 16);

      // 하이라이트
      ctx.fillStyle = "#c2f0ff";
      ctx.fillRect(22 - sx, oy + 28 + dy, 8, 4);
      ctx.fillRect(20 - sx, oy + 32 + dy, 4, 4);

      // 왕관/별 장식
      ctx.fillStyle = "#ffec27";
      ctx.fillRect(30, oy + 16 + dy, 4, 6);
      ctx.fillRect(28, oy + 14 + dy, 8, 4);

      // 눈
      ctx.fillStyle = "#1d2b53";
      const eyeY = f === 2 ? oy + 38 + dy : oy + 36 + dy;
      const eyeH = f === 2 ? 2 : 6;
      ctx.fillRect(24, eyeY, 4, eyeH);
      ctx.fillRect(36, eyeY, 4, eyeH);

      // 볼터치
      ctx.fillStyle = "#ff77a8";
      ctx.fillRect(20, oy + 42 + dy, 4, 2);
      ctx.fillRect(40, oy + 42 + dy, 4, 2);
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("샘플 PNG 생성 실패"));
        return;
      }
      resolve(
        new File([blob], "slime_bounce_64x256.png", { type: "image/png" })
      );
    }, "image/png");
  });
}

export default function SpriteDriveApp({ initialAssets }: SpriteDriveAppProps) {
  const [assets, setAssets] = useState<SpriteAsset[]>(initialAssets);
  const [user, setUser] = useState<User | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());

  // 드라이브 필터 & 보기 상태
  const [navFilter, setNavFilter] = useState<NavFilter>("all");
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [globalPlaying, setGlobalPlaying] = useState(true);
  const [cardBg, setCardBg] = useState<PreviewBg>("checker");
  const [largeCards, setLargeCards] = useState(false);
  const [loading, setLoading] = useState(false);

  // 모달 & 드래그 상태
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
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
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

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
        .limit(120);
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

  // 파일 선택/드롭 진입점 → 업로드 확인 모달 열기
  const openUploadWithFiles = useCallback(
    (fileList: FileList | File[]) => {
      const imgs = Array.from(fileList).filter((f) =>
        f.type.startsWith("image/")
      );
      if (imgs.length === 0) {
        showToast("PNG, GIF, WebP, JPG 같은 이미지 파일만 올릴 수 있습니다.");
        return;
      }
      setPendingFiles(imgs);
      setUploadOpen(true);
    },
    [showToast]
  );

  // 전역 드래그 앤 드롭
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
        openUploadWithFiles(e.dataTransfer.files);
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
  }, [openUploadWithFiles]);

  // Supabase 업로드 처리
  const handleUploadAll = async (
    items: PreparedUploadItem[],
    authorName: string
  ) => {
    const supabase = createClient();
    const folderPrefix = user ? user.id : "guest";
    const uploaded: SpriteAsset[] = [];

    for (const item of items) {
      const ext = item.file.name.split(".").pop()?.toLowerCase() || "png";
      const safeExt = ["png", "gif", "webp", "jpg", "jpeg"].includes(ext)
        ? ext
        : "png";
      const storagePath = `${folderPrefix}/${crypto.randomUUID()}.${safeExt}`;

      const { error: uploadError } = await supabase.storage
        .from("sprites")
        .upload(storagePath, item.file, {
          contentType: item.file.type || "image/png",
          upsert: false,
          cacheControl: "3600",
        });

      if (uploadError) {
        throw new Error(`'${item.title}' 업로드 실패: ${uploadError.message}`);
      }

      const { data: urlData } = supabase.storage
        .from("sprites")
        .getPublicUrl(storagePath);

      const { data, error: dbError } = await supabase
        .from("sprite_projects")
        .insert({
          user_id: user ? user.id : null,
          author_name: authorName,
          title: item.title.trim() || "새 도트 이미지",
          folder: item.folder.trim() || "미분류",
          is_animated: item.isAnimated,
          layout: item.layout,
          original_width: item.originalWidth,
          original_height: item.originalHeight,
          frame_width: item.frameWidth,
          frame_height: item.frameHeight,
          frame_count: item.frameCount,
          fps: item.fps,
          sheet_path: storagePath,
          sheet_url: urlData.publicUrl,
          is_public: user ? item.isPublic : true,
        })
        .select("*, sprite_likes(count)")
        .single();

      if (dbError) {
        throw new Error(`'${item.title}' DB 저장 실패: ${dbError.message}`);
      }
      uploaded.push(data as SpriteAsset);
    }

    setAssets((prev) => [...uploaded.reverse(), ...prev]);
    showToast(
      uploaded.length === 1
        ? `"${uploaded[0].title}" 업로드 완료!`
        : `${uploaded.length}개의 도트 이미지가 드라이브에 업로드되었습니다!`
    );
  };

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

  // 본인 파일 정보·분할 설정 업데이트
  const handleUpdateAsset = async (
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
    if (!window.confirm(`"${asset.title}" 파일을 드라이브에서 삭제할까요?`))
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

  // 폴더 목록 집계
  const folderStats = useMemo(() => {
    const counts = new Map<string, number>();
    DEFAULT_FOLDERS.forEach((f) => counts.set(f, 0));
    assets.forEach((a) => {
      counts.set(a.folder, (counts.get(a.folder) ?? 0) + 1);
    });
    return Array.from(counts.entries());
  }, [assets]);

  const existingFolders = useMemo(
    () => folderStats.map(([name]) => name),
    [folderStats]
  );

  // 필터링된 에셋 목록
  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((a) => {
      if (navFilter === "mine" && (!user || a.user_id !== user.id))
        return false;
      if (navFilter === "animated" && !a.is_animated) return false;
      if (navFilter === "static" && a.is_animated) return false;
      if (navFilter === "liked" && !likedIds.has(a.id)) return false;
      if (selectedFolder && a.folder !== selectedFolder) return false;
      if (q) {
        const hay = `${a.title} ${a.folder} ${a.author_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, navFilter, selectedFolder, searchQuery, user, likedIds]);

  const cardBgClass =
    cardBg === "checker"
      ? "checker-bg"
      : cardBg === "dark"
      ? "bg-[#0c0d14]"
      : cardBg === "light"
      ? "bg-[#eef1f8]"
      : "bg-[#00b140]";

  const handleSampleDemo = async () => {
    try {
      const sampleFile = await createSample64x256File();
      openUploadWithFiles([sampleFile]);
    } catch {
      showToast("샘플 이미지 생성에 실패했습니다.");
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0f1018] text-[#eef0ff]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) openUploadWithFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* 상단 구글 드라이브 스타일 헤더 */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#2e324a] bg-[#181a26] px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/20">
            <HardDrive className="h-5 w-5 text-white" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-sm font-extrabold tracking-tight text-white">
              PixelDrive
            </h1>
            <p className="text-[11px] text-[#9aa0c2]">
              도트 스프라이트 보관함 &amp; 자동재생 갤러리
            </p>
          </div>
        </div>

        {/* 검색창 */}
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c83a6]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="도트 이름, 폴더, 작성자 검색..."
            className="w-full rounded-2xl border border-[#2e324a] bg-[#0f1018] py-2 pl-10 pr-4 text-sm text-white placeholder-[#7c83a6] outline-none transition focus:border-violet-500"
          />
        </div>

        {/* 우측 액션 */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-violet-600/30 transition hover:bg-violet-500"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">이미지 올리기</span>
          </button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <span className="hidden items-center gap-1.5 rounded-xl border border-[#2e324a] bg-[#0f1018] px-3 py-2 text-xs text-[#c5cae8] md:inline-flex">
                <UserIcon className="h-3.5 w-3.5 text-violet-400" />
                {user.email?.split("@")[0]}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await createClient().auth.signOut();
                  showToast("로그아웃되었습니다.");
                }}
                className="rounded-xl border border-[#2e324a] bg-[#222536] p-2 text-[#c5cae8] hover:border-rose-500/50 hover:text-rose-300"
                title="로그아웃"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[#2e324a] bg-[#222536] px-3 py-2 text-xs font-semibold text-[#c5cae8] hover:border-violet-500/60 hover:text-white"
            >
              <LogIn className="h-4 w-4" />
              로그인
            </button>
          )}
        </div>
      </header>

      {/* 본문: 좌측 드라이브 사이드바 + 우측 갤러리 */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* 좌측 사이드바 */}
        <aside className="hidden w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-[#2e324a] bg-[#141622] p-3.5 md:flex">
          <div className="space-y-6">
            {/* 새 업로드 CTA */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-500/40 bg-violet-600/20 py-3 text-sm font-bold text-violet-100 transition hover:bg-violet-600/30"
            >
              <Upload className="h-4 w-4 text-violet-300" />+ 새 도트 업로드
            </button>

            {/* 드라이브 뷰 필터 */}
            <nav className="space-y-1">
              <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#7c83a6]">
                드라이브
              </p>
              {(
                [
                  ["all", "전체 에셋", HardDrive, assets.length],
                  ...(user
                    ? [
                        [
                          "mine",
                          "내 파일",
                          UserIcon,
                          assets.filter((a) => a.user_id === user.id).length,
                        ] as const,
                      ]
                    : []),
                  [
                    "animated",
                    "애니메이션 시트",
                    Film,
                    assets.filter((a) => a.is_animated).length,
                  ],
                  [
                    "static",
                    "단일 도트 이미지",
                    ImageIcon,
                    assets.filter((a) => !a.is_animated).length,
                  ],
                  [
                    "liked",
                    "좋아요한 에셋",
                    Heart,
                    assets.filter((a) => likedIds.has(a.id)).length,
                  ],
                ] as const
              ).map(([id, label, Icon, count]) => {
                const active = navFilter === id && selectedFolder === null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setNavFilter(id);
                      setSelectedFolder(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-violet-600 text-white"
                        : "text-[#c5cae8] hover:bg-[#1e2130] hover:text-white"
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
                          : "bg-[#0f1018] text-[#8e95b8]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* 폴더 목록 */}
            <nav className="space-y-1">
              <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#7c83a6]">
                폴더
              </p>
              {folderStats.map(([name, count]) => {
                const active = selectedFolder === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setSelectedFolder(active ? null : name);
                      setNavFilter("all");
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-violet-500/20 text-violet-200 ring-1 ring-violet-500/50"
                        : "text-[#b5bce0] hover:bg-[#1e2130] hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Folder className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                      <span className="truncate">{name}</span>
                    </span>
                    <span className="text-[10px] text-[#7c83a6]">{count}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* 하단 안내 & 샘플 체험 */}
          <div className="mt-6 rounded-2xl border border-[#2e324a] bg-[#181a26] p-3">
            <p className="text-[11px] font-semibold text-white">
              💡 64×256 자동 분할
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#9aa0c2]">
              화면에 스프라이트 시트를 끌어다 놓으면 자동으로 프레임을 쪼갤지
              물어보고 갤러리에서 바로 재생합니다.
            </p>
            <button
              type="button"
              onClick={handleSampleDemo}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#222536] py-1.5 text-[11px] font-semibold text-violet-300 hover:bg-[#2c3047]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              샘플 64×256 체험해보기
            </button>
          </div>
        </aside>

        {/* 우측 메인 갤러리 영역 */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* 갤러리 서브 툴바 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2e324a] bg-[#121420] px-5 py-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">
                {selectedFolder
                  ? `폴더: ${selectedFolder}`
                  : navFilter === "all"
                  ? "전체 도트 드라이브"
                  : navFilter === "mine"
                  ? "내 파일"
                  : navFilter === "animated"
                  ? "애니메이션 시트"
                  : navFilter === "static"
                  ? "단일 도트 이미지"
                  : "좋아요한 에셋"}
              </h2>
              <span className="rounded-full bg-[#1e2130] px-2 py-0.5 text-[11px] font-semibold text-[#9aa0c2]">
                {filteredAssets.length}개
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* 전체 재생/일시정지 */}
              <button
                type="button"
                onClick={() => setGlobalPlaying((p) => !p)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  globalPlaying
                    ? "border-violet-500/50 bg-violet-500/15 text-violet-200"
                    : "border-[#2e324a] bg-[#1b1e2c] text-[#9aa0c2]"
                }`}
              >
                {globalPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" /> 전체 재생 중
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" /> 전체 일시정지
                  </>
                )}
              </button>

              {/* 카드 배경색 */}
              <div className="flex rounded-xl border border-[#2e324a] bg-[#181a26] p-0.5">
                {(
                  [
                    ["checker", "체커"],
                    ["dark", "다크"],
                    ["light", "라이트"],
                  ] as [PreviewBg, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCardBg(id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                      cardBg === id
                        ? "bg-violet-600 text-white"
                        : "text-[#9aa0c2] hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* 카드 크기 토글 */}
              <button
                type="button"
                onClick={() => setLargeCards((v) => !v)}
                className="rounded-xl border border-[#2e324a] bg-[#1b1e2c] p-1.5 text-[#c5cae8] hover:text-white"
                title={largeCards ? "기본 카드 크기" : "큰 카드 크기"}
              >
                {largeCards ? (
                  <LayoutGrid className="h-4 w-4" />
                ) : (
                  <Grid2X2 className="h-4 w-4" />
                )}
              </button>

              {/* 새로고침 */}
              <button
                type="button"
                onClick={fetchAssets}
                className="rounded-xl border border-[#2e324a] bg-[#1b1e2c] p-1.5 text-[#c5cae8] hover:text-white"
                title="새로고침"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* 모바일 폴더 바 */}
          <div className="flex gap-1.5 overflow-x-auto border-b border-[#2e324a] bg-[#141622] px-4 py-2 md:hidden">
            <button
              type="button"
              onClick={() => {
                setSelectedFolder(null);
                setNavFilter("all");
              }}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                selectedFolder === null
                  ? "bg-violet-600 text-white"
                  : "bg-[#1f2233] text-[#9aa0c2]"
              }`}
            >
              전체
            </button>
            {folderStats.map(([name, count]) => (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedFolder(name)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  selectedFolder === name
                    ? "bg-violet-600 text-white"
                    : "bg-[#1f2233] text-[#9aa0c2]"
                }`}
              >
                {name} ({count})
              </button>
            ))}
          </div>

          {/* 에셋 그리드 영역 */}
          <div className="flex-1 overflow-y-auto p-5">
            {filteredAssets.length === 0 ? (
              <div className="mx-auto mt-6 flex max-w-xl flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#2e324a] bg-[#141622]/70 px-8 py-16 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-600/20 text-violet-400">
                  <Upload className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-white">
                  {assets.length === 0
                    ? "도트 이미지를 여기에 드래그해서 올려보세요!"
                    : "조건에 맞는 도트 이미지가 없습니다."}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9aa0c2]">
                  단일 도트 캐릭터부터 <b>64×256</b> 스프라이트 시트까지 자유롭게
                  올릴 수 있습니다. 여러 프레임이 합쳐진 이미지는 올릴 때 자동으로
                  감지해 쪼개서 재생할지 물어봅니다.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-violet-600/30 hover:bg-violet-500"
                  >
                    <Upload className="h-4 w-4" />내 컴퓨터에서 이미지 선택
                  </button>
                  <button
                    type="button"
                    onClick={handleSampleDemo}
                    className="flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
                  >
                    <Sparkles className="h-4 w-4" />
                    샘플 64×256 시트로 체험하기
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
                  return (
                    <div
                      key={asset.id}
                      onClick={() => setSelectedAsset(asset)}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#2e324a] bg-[#161824] transition hover:-translate-y-0.5 hover:border-violet-500/70 hover:shadow-xl hover:shadow-violet-950/30"
                    >
                      {/* 자동 재생 도트 프리뷰 */}
                      <div
                        className={`${cardBgClass} relative flex aspect-square items-center justify-center p-4`}
                      >
                        <SpritePlayerCanvas
                          src={asset.sheet_url}
                          frameWidth={asset.frame_width}
                          frameHeight={asset.frame_height}
                          frameCount={asset.frame_count}
                          layout={asset.layout}
                          fps={asset.fps}
                          playing={globalPlaying}
                        />

                        {/* 좌상단 배지 */}
                        <div className="absolute left-2 top-2 flex items-center gap-1">
                          {asset.is_animated ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-600/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                              <Film className="h-2.5 w-2.5" />
                              {asset.frame_count}F · {asset.fps}FPS
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-[#d6daf2]">
                              <ImageIcon className="h-2.5 w-2.5" />
                              {asset.original_width}×{asset.original_height}
                            </span>
                          )}
                          {!asset.is_public && (
                            <span className="rounded-full bg-amber-500/80 p-1 text-black">
                              <Lock className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </div>

                        {/* 우상단 호버 다운로드 */}
                        <a
                          href={asset.sheet_url}
                          download={`${asset.title}.png`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-2 top-2 rounded-lg bg-black/70 p-1.5 text-white opacity-0 transition hover:bg-violet-600 group-hover:opacity-100"
                          title="원본 이미지 열기/저장"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </div>

                      {/* 카드 하단 메타데이터 */}
                      <div className="flex flex-col gap-1.5 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-xs font-bold text-white">
                            {asset.title}
                          </h3>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLike(asset);
                            }}
                            disabled={isLiked}
                            className={`flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] transition ${
                              isLiked
                                ? "text-rose-400"
                                : "text-[#8e95b8] hover:bg-[#222536] hover:text-rose-300"
                            }`}
                          >
                            <Heart
                              className={`h-3 w-3 ${isLiked ? "fill-rose-400" : ""}`}
                            />
                            {likeCount}
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[#8e95b8]">
                          <span className="inline-flex items-center gap-1 truncate">
                            <Folder className="h-3 w-3 shrink-0 text-violet-400/80" />
                            <span className="truncate">{asset.folder}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-[#7c83a6]">
                            {asset.frame_width}×{asset.frame_height}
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
              여기에 도트 이미지를 놓으세요!
            </p>
            <p className="mt-2 text-sm text-violet-100">
              64×256 같은 스프라이트 시트는 자동으로 감지해 쪼개어 재생할지
              물어봅니다.
            </p>
          </div>
        </div>
      )}

      {/* 토스트 알림 */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-violet-500/50 bg-[#181a26]/95 px-5 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* 모달들 */}
      <UploadDialog
        open={uploadOpen}
        files={pendingFiles}
        user={user}
        existingFolders={existingFolders}
        onClose={() => {
          setUploadOpen(false);
          setPendingFiles([]);
        }}
        onUploadAll={handleUploadAll}
      />

      <AssetDetailModal
        asset={selectedAsset}
        user={user}
        isLiked={selectedAsset ? likedIds.has(selectedAsset.id) : false}
        existingFolders={existingFolders}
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
