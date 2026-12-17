"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  LayoutGrid,
  Lock,
  LockOpen,
  Plus,
  Settings,
} from "lucide-react";
import type { HubApp } from "@/shared/lib/apps";
import { SITE_NAME, SITE_TAGLINE } from "@/shared/lib/apps";
import HubSettingsModal from "./HubSettingsModal";

interface HubAppWithLock extends HubApp {
  unlocked: boolean;
}

interface HubHomeProps {
  apps: HubAppWithLock[];
}

export default function HubHome({ apps }: HubHomeProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden text-[var(--text-main)]">
      {/* SVG Liquid Glass Optical Refraction Filter (Chromium에서 배경만 부드럽게 굴절) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed h-0 w-0 overflow-hidden"
      >
        <defs>
          <filter
            id="liquid-glass-refract"
            x="-5%"
            y="-5%"
            width="110%"
            height="110%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.009 0.009"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feGaussianBlur
              in="noise"
              stdDeviation="3.5"
              result="smoothMap"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="smoothMap"
              scale="16"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Living Liquid Aurora + 3D Glass Orbs & Neon Rings Backdrop */}
      <div className="liquid-stage" aria-hidden="true">
        <div className="liquid-mesh">
          <div className="liquid-blob liquid-blob-1" />
          <div className="liquid-blob liquid-blob-2" />
          <div className="liquid-blob liquid-blob-3" />
          <div className="liquid-blob liquid-blob-4" />
          <div className="liquid-blob liquid-blob-5" />
        </div>
        <div className="liquid-ring liquid-ring-1" />
        <div className="liquid-ring liquid-ring-2" />
        <div className="liquid-ring liquid-ring-3" />
        <div className="liquid-orb liquid-orb-1" />
        <div className="liquid-orb liquid-orb-2" />
        <div className="liquid-orb liquid-orb-3" />
      </div>
      <div className="liquid-caustic-veil" aria-hidden="true" />

      {/* Content Shell */}
      <div
        className={`relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-4 transition-all duration-300 ease-out sm:px-6 ${
          settingsOpen ? "scale-[0.985] opacity-85" : ""
        }`}
      >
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
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:border-violet-500/60"
              title="설정"
            >
              <Settings className="h-4 w-4 text-violet-400" />
              <span>설정</span>
            </button>
          </div>
        </header>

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
                      {app.status === "live" ? (
                        <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                          사용 가능
                        </span>
                      ) : (
                        <span className="rounded-full border border-[var(--border)] bg-[var(--bg-surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                          준비 중
                        </span>
                      )}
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
              className="liquid-glass-card relative flex min-h-[180px] flex-col items-center justify-center overflow-hidden rounded-[24px] border-dashed p-6 text-center text-[var(--text-muted)] sm:min-h-[250px]"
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

      <HubSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
