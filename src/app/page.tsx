import Link from "next/link";
import { ArrowRight, LayoutGrid, Plus } from "lucide-react";
import { APPS, SITE_NAME, SITE_TAGLINE } from "@/shared/lib/apps";
import ThemeToggle from "@/shared/components/ThemeToggle";

export default function HubPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-main)]">
      {/* 헤더 */}
      <header className="border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-violet-500 shadow-md">
              <LayoutGrid className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight">
                {SITE_NAME}
              </h1>
              <p className="text-[11px] text-[var(--text-sub)]">
                {SITE_TAGLINE}
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* 앱 목록 */}
      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-6">
          <h2 className="text-2xl font-extrabold">앱 목록</h2>
          <p className="mt-1 text-sm text-[var(--text-sub)]">
            사용할 도구를 골라 들어가세요.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {APPS.map((app) => {
            const card = (
              <div className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] transition hover:-translate-y-0.5 hover:border-violet-500/60 hover:shadow-lg">
                <div
                  className={`flex h-28 items-center justify-center bg-gradient-to-br ${app.accent}`}
                >
                  <span className="text-5xl drop-shadow">{app.emoji}</span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold">{app.name}</h3>
                    {app.status === "live" ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-500">
                        사용 가능
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--bg-surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                        준비 중
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[var(--text-sub)]">
                    {app.description}
                  </p>
                  {app.status === "live" && (
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-violet-500">
                      열기
                      <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                    </span>
                  )}
                </div>
              </div>
            );

            return app.status === "live" ? (
              <Link key={app.slug} href={`/${app.slug}`}>
                {card}
              </Link>
            ) : (
              <div key={app.slug} className="cursor-not-allowed opacity-60">
                {card}
              </div>
            );
          })}

          {/* 다음 앱 자리 */}
          <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-strong)] p-6 text-center text-[var(--text-muted)]">
            <Plus className="h-8 w-8" />
            <p className="mt-2 text-sm font-semibold">다음 앱 자리</p>
            <p className="mt-1 text-[11px]">
              새 도구가 추가되면 여기에 나타납니다.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
