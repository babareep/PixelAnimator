"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LayoutGrid, Lock, LockOpen, Plus, Sparkles } from "lucide-react";
import type { HubApp } from "@/shared/lib/apps";
import { SITE_NAME, SITE_TAGLINE } from "@/shared/lib/apps";
import ThemeToggle from "@/shared/components/ThemeToggle";

interface HubAppWithLock extends HubApp {
  unlocked: boolean;
}

interface HubHomeProps {
  apps: HubAppWithLock[];
  hasAnyUnlock: boolean;
}

export default function HubHome({ apps, hasAnyUnlock }: HubHomeProps) {
  const router = useRouter();
  const [locking, setLocking] = useState(false);

  const liveCount = apps.filter((a) => a.status === "live").length;
  const unlockedCount = apps.filter((a) => a.unlocked).length;

  const handleLockAll = async () => {
    setLocking(true);
    try {
      await fetch("/api/access/lock", { method: "POST" });
      router.refresh();
    } finally {
      setLocking(false);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden text-[var(--text-main)]">
      {/* Living Liquid Aurora Backdrop */}
      <div className="liquid-stage" aria-hidden="true">
        <div className="liquid-mesh">
          <div className="liquid-blob liquid-blob-1" />
          <div className="liquid-blob liquid-blob-2" />
          <div className="liquid-blob liquid-blob-3" />
          <div className="liquid-blob liquid-blob-4" />
          <div className="liquid-blob liquid-blob-5" />
        </div>
      </div>
      <div className="liquid-caustic-veil" aria-hidden="true" />

      {/* Content Shell */}
      <div className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-4 sm:px-6">
        {/* Sticky Liquid Glass Dock Header */}
        <header className="liquid-glass-dock sticky top-3 z-40 mb-6 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/25">
              <LayoutGrid className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-[var(--text-main)]">
                {SITE_NAME}
              </h1>
              <p className="text-[11px] text-[var(--text-sub)]">
                {SITE_TAGLINE}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasAnyUnlock && (
              <button
                type="button"
                disabled={locking}
                onClick={handleLockAll}
                className="flex items-center gap-1.5 rounded-xl border border-[var(--lg-border)] bg-white/10 px-3 py-2 text-xs font-semibold text-[var(--text-main)] backdrop-blur-md transition hover:bg-white/20 disabled:opacity-50"
                title="잠금 해제된 모든 자식 사이트 다시 잠그기"
              >
                <Lock className="h-3.5 w-3.5 text-rose-400" />
                <span className="hidden sm:inline">전체 잠금</span>
              </button>
            )}
            <ThemeToggle />
          </div>
        </header>

        {/* Hero Liquid Glass Panel */}
        <section
          onPointerMove={handlePointerMove}
          className="liquid-glass-panel relative mb-8 overflow-hidden rounded-[28px] p-6 sm:p-8"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(115deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.02) 38%, transparent 68%, rgba(56,189,248,0.1) 100%)",
            }}
          />

          <div className="relative z-10">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold tracking-wider text-sky-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
              BABAREEPHUB · PERSONAL WORKSPACE
            </div>

            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {SITE_NAME}
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-[var(--text-sub)]">
              도트 스프라이트 보관함부터 리뷰·시험 족보 아카이브까지, 필요한 도구를
              한곳에서 열어보세요.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  연결된 앱
                </div>
                <div className="mt-0.5 text-xl font-extrabold">{liveCount}개</div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  잠금 해제됨
                </div>
                <div className="mt-0.5 text-xl font-extrabold text-emerald-400">
                  {unlockedCount} / {liveCount}
                </div>
              </div>
              <div className="col-span-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] sm:col-span-1">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  인증 유지
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-sky-400">
                  <Sparkles className="h-4 w-4" />
                  30일 자동 기억
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Apps Grid */}
        <section>
          <div className="mb-4 flex items-center justify-between px-1">
            <h3 className="text-base font-extrabold tracking-tight">
              자식 사이트
            </h3>
            <span className="text-xs text-[var(--text-muted)]">
              카드를 눌러 이동하세요
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {apps.map((app) => {
              const card = (
                <article
                  onPointerMove={handlePointerMove}
                  className="liquid-glass-card group relative flex h-full flex-col overflow-hidden rounded-[24px]"
                >
                  {/* 상단 유리 비주얼 배너 */}
                  <div
                    className={`relative flex h-32 items-center justify-center overflow-hidden bg-gradient-to-br ${app.accent}`}
                  >
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.35),transparent_60%)]" />
                    <span className="relative z-10 text-5xl drop-shadow-[0_10px_20px_rgba(0,0,0,0.35)] transition duration-300 group-hover:scale-110">
                      {app.emoji}
                    </span>

                    {/* 잠금 상태 배지 */}
                    <div className="absolute right-3 top-3 z-10">
                      {app.unlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/40 bg-black/35 px-2.5 py-1 text-[10px] font-bold text-emerald-300 backdrop-blur-md">
                          <LockOpen className="h-3 w-3" />
                          열림
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/40 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-md">
                          <Lock className="h-3 w-3" />
                          잠금
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 본문 */}
                  <div className="relative z-10 flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-base font-extrabold tracking-tight">
                        {app.name}
                      </h4>
                      <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                        사용 가능
                      </span>
                    </div>

                    <p className="mt-2 flex-1 text-xs leading-relaxed text-[var(--text-sub)]">
                      {app.description}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        /{app.slug}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-400">
                        들어가기
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </div>
                </article>
              );

              return app.status === "live" ? (
                <Link key={app.slug} href={`/${app.slug}`} className="block">
                  {card}
                </Link>
              ) : (
                <div key={app.slug} className="cursor-not-allowed opacity-60">
                  {card}
                </div>
              );
            })}

            {/* 다음 앱 자리 */}
            <div
              onPointerMove={handlePointerMove}
              className="liquid-glass-card relative flex min-h-[250px] flex-col items-center justify-center overflow-hidden rounded-[24px] border-dashed p-6 text-center text-[var(--text-muted)]"
            >
              <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
                <Plus className="h-6 w-6" />
              </div>
              <p className="relative z-10 mt-3 text-sm font-bold text-[var(--text-sub)]">
                다음 자식 사이트 자리
              </p>
              <p className="relative z-10 mt-1 text-[11px]">
                새 도구를 추가하면 여기에 유리 카드로 나타납니다.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
