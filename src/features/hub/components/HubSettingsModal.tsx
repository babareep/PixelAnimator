"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X, ShieldCheck, KeyRound, Save, Trash2, Loader2, Check } from "lucide-react";
import { APPS } from "@/shared/lib/apps";
import ThemeToggle from "@/shared/components/ThemeToggle";

interface HubSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export default function HubSettingsModal({ open, onClose }: HubSettingsModalProps) {
  const router = useRouter();
  const [masterPassword, setMasterPassword] = useState("");
  const [verified, setVerified] = useState(false);
  const [configured, setConfigured] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(false);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!open) return null;

  const handleVerifyMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/access/passwords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masterPassword }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        configured?: Record<string, boolean>;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "마스터 비밀번호가 올바르지 않습니다.");
        return;
      }
      setConfigured(data.configured ?? {});
      setVerified(true);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (targetSlug: string, newPassword: string) => {
    setError(null);
    setMessage(null);
    setSavingSlug(targetSlug);
    try {
      const res = await fetch("/api/access/passwords", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          masterPassword,
          targetSlug,
          newPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "변경에 실패했습니다.");
        return;
      }

      if (targetSlug === "master") {
        setMasterPassword(newPassword.trim());
      }
      setConfigured((prev) => ({
        ...prev,
        [targetSlug]: newPassword.trim().length > 0,
      }));
      setDrafts((prev) => ({ ...prev, [targetSlug]: "" }));
      setMessage(
        newPassword.trim().length > 0
          ? `'${targetSlug}' 비밀번호가 변경되었습니다.`
          : `'${targetSlug}' 전용 비밀번호가 해제되었습니다 (마스터로만 접속).`
      );
      router.refresh();
    } catch {
      setError("저장 중 오류가 발생했습니다.");
    } finally {
      setSavingSlug(null);
    }
  };

  const handleClose = () => {
    setError(null);
    setMessage(null);
    setVerified(false);
    setMasterPassword("");
    setDrafts({});
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="liquid-glass-panel w-full max-w-lg overflow-hidden rounded-[26px] p-6 text-[var(--text-main)]">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-violet-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">마더 사이트 설정</h2>
              <p className="text-[11px] text-[var(--text-sub)]">
                마스터 권한으로 비밀번호를 관리합니다 (갱신 주기: 5일)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-[var(--text-sub)] hover:bg-white/10 hover:text-[var(--text-main)]"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 화면 테마 설정 */}
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
          <div>
            <p className="text-xs font-bold">화면 테마</p>
            <p className="text-[11px] text-[var(--text-sub)]">
              다크모드와 라이트모드를 전환합니다
            </p>
          </div>
          <ThemeToggle />
        </div>

        {!verified ? (
          <form onSubmit={handleVerifyMaster} className="space-y-3.5">
            <div className="rounded-2xl border border-white/15 bg-white/5 p-4 text-xs text-[var(--text-sub)]">
              관리자 본인만 비밀번호를 변경할 수 있습니다. 마스터 비밀번호를 입력해
              주세요.
            </div>
            <input
              type="password"
              autoFocus
              required
              value={masterPassword}
              onChange={(e) => setMasterPassword(e.target.value)}
              placeholder="마스터 비밀번호 입력"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3.5 py-2.5 text-center text-sm tracking-widest text-[var(--text-main)] outline-none focus:border-violet-500"
            />
            {error && (
              <p className="text-center text-xs font-medium text-rose-400">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              관리자 인증하기
            </button>
          </form>
        ) : (
          <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            {message && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-400">
                <Check className="h-4 w-4 shrink-0" />
                {message}
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-400">
                {error}
              </div>
            )}

            {/* 마스터 비밀번호 변경 */}
            <div className="rounded-2xl border border-violet-500/35 bg-violet-500/10 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-extrabold">마스터 비밀번호</span>
                <span className="rounded-full bg-violet-500/25 px-2 py-0.5 text-[10px] font-bold text-violet-300">
                  전체 사이트 열기
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={drafts.master ?? ""}
                  onChange={(e) =>
                    setDrafts((p) => ({ ...p, master: e.target.value }))
                  }
                  placeholder="새 마스터 비밀번호 (4자 이상)"
                  className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-main)] outline-none focus:border-violet-500"
                />
                <button
                  type="button"
                  disabled={
                    savingSlug === "master" || !(drafts.master ?? "").trim()
                  }
                  onClick={() =>
                    handleUpdatePassword("master", drafts.master ?? "")
                  }
                  className="flex items-center gap-1 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-40"
                >
                  {savingSlug === "master" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  변경
                </button>
              </div>
            </div>

            {/* 자식 사이트별 비밀번호 */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                자식 사이트별 비밀번호
              </p>
              {APPS.map((app) => {
                const isSet = Boolean(configured[app.slug]);
                const val = drafts[app.slug] ?? "";
                return (
                  <div
                    key={app.slug}
                    className="rounded-2xl border border-white/15 bg-white/5 p-3.5"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold">
                        {app.emoji} {app.name}{" "}
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          /{app.slug}
                        </span>
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isSet
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-white/10 text-[var(--text-muted)]"
                        }`}
                      >
                        {isSet ? "전용 비번 설정됨" : "미설정 (마스터 전용)"}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={val}
                        onChange={(e) =>
                          setDrafts((p) => ({ ...p, [app.slug]: e.target.value }))
                        }
                        placeholder="새 비밀번호 입력"
                        className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 text-xs text-[var(--text-main)] outline-none focus:border-violet-500"
                      />
                      <button
                        type="button"
                        disabled={savingSlug === app.slug || !val.trim()}
                        onClick={() => handleUpdatePassword(app.slug, val)}
                        className="flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 disabled:opacity-40"
                      >
                        {savingSlug === app.slug ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        저장
                      </button>
                      {isSet && (
                        <button
                          type="button"
                          disabled={savingSlug === app.slug}
                          onClick={() => handleUpdatePassword(app.slug, "")}
                          className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20 disabled:opacity-40"
                          title="전용 비밀번호 해제"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
