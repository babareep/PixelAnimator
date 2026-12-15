"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, ArrowRight, ChevronLeft, Loader2 } from "lucide-react";
import { APPS, SITE_NAME } from "@/shared/lib/apps";

function UnlockForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") || "/";
  const safeNext = rawNext.startsWith("/") ? rawNext : "/";
  const slug = safeNext.split("/").filter(Boolean)[0] || "";
  const targetApp = APPS.find((a) => a.slug === slug);

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/access/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "비밀번호가 올바르지 않습니다.");
        setLoading(false);
        return;
      }
      router.replace(safeNext);
      router.refresh();
    } catch {
      setError("네트워크 오류가 발생했습니다.");
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-2xl">
      <div className="mb-5 flex flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600/15 text-violet-500">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-3 text-lg font-extrabold text-[var(--text-main)]">
          {targetApp ? `${targetApp.emoji} ${targetApp.name}` : SITE_NAME}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-sub)]">
          비밀번호를 한 번 입력하면 5일 동안 유지됩니다.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="비밀번호 입력"
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3.5 py-2.5 text-center text-sm tracking-widest text-[var(--text-main)] outline-none focus:border-violet-500"
        />

        {error && (
          <p className="text-center text-xs font-medium text-rose-500">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white transition hover:bg-violet-500 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              들어가기
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-4 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs text-[var(--text-sub)] hover:text-[var(--text-main)]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          허브로 돌아가기
        </Link>
      </div>
    </div>
  );
}

export default function UnlockPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-app)] p-4 text-[var(--text-main)]">
      <Suspense fallback={null}>
        <UnlockForm />
      </Suspense>
    </div>
  );
}
