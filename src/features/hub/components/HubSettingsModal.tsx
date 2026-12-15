"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X, KeyRound, Save, Trash2, Loader2, Check } from "lucide-react";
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
          : `'${targetSlug}' 전용 비밀번호가 해제되었습니다.`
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[7px] transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="liquid-glass-modal relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] p-5 text-[var(--text-main)] sm:p-6">
        {/* 상단 스페큘러 광택 */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.02) 45%, transparent 100%)",
          }}
        />

        <div className="relative z-10">
          {/* 헤더 */}
          <div className="flex items-center justify-between pb-4">
            <h2 className="text-base font-extrabold tracking-tight">설정</h2>
            <button
              type="button"
              onClick={handleClose}
              className="rounded-full p-1.5 text-[var(--text-sub)] transition hover:bg-white/20 hover:text-[var(--text-main)]"
              aria-label="닫기"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 화면 테마 (구분선으로 깔끔하게 분리) */}
          <div className="flex items-center justify-between border-y border-white/20 py-3.5">
            <span className="text-xs font-bold">화면 테마</span>
            <ThemeToggle />
          </div>

          {/* 마스터 비밀번호 관리 영역 */}
          <div className="pt-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold">비밀번호 관리</span>
              <span className="text-[11px] text-[var(--text-sub)]">
                갱신 5일
              </span>
            </div>

            {!verified ? (
              <form onSubmit={handleVerifyMaster} className="space-y-3">
                <input
                  type="password"
                  autoFocus
                  required
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  placeholder="마스터 비밀번호"
                  className="w-full rounded-2xl border border-white/25 bg-white/15 px-4 py-2.5 text-center text-sm tracking-widest text-[var(--text-main)] placeholder-[var(--text-muted)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)] outline-none backdrop-blur-md transition focus:border-violet-400/70 focus:bg-white/25"
                />
                {error && (
                  <p className="text-center text-xs font-semibold text-rose-500">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/30 bg-gradient-to-r from-violet-500/80 to-sky-500/80 py-2.5 text-xs font-bold text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_10px_24px_rgba(124,58,237,0.28)] backdrop-blur-md transition hover:from-violet-500 hover:to-sky-500 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  관리자 인증
                </button>
              </form>
            ) : (
              <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
                {message && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-400">
                    <Check className="h-4 w-4 shrink-0" />
                    {message}
                  </div>
                )}
                {error && (
                  <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-400">
                    {error}
                  </div>
                )}

                {/* 마스터 비밀번호 */}
                <div className="rounded-2xl border border-white/20 bg-white/10 p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold">마스터</span>
                    <span className="text-[10px] font-semibold text-violet-400">
                      전체 권한
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={drafts.master ?? ""}
                      onChange={(e) =>
                        setDrafts((p) => ({ ...p, master: e.target.value }))
                      }
                      placeholder="새 마스터 비밀번호"
                      className="flex-1 rounded-xl border border-white/20 bg-white/15 px-3 py-1.5 text-xs text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none focus:border-violet-400"
                    />
                    <button
                      type="button"
                      disabled={
                        savingSlug === "master" || !(drafts.master ?? "").trim()
                      }
                      onClick={() =>
                        handleUpdatePassword("master", drafts.master ?? "")
                      }
                      className="flex items-center gap-1 rounded-xl bg-violet-600/85 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-600 disabled:opacity-40"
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
                {APPS.map((app) => {
                  const isSet = Boolean(configured[app.slug]);
                  const val = drafts[app.slug] ?? "";
                  return (
                    <div
                      key={app.slug}
                      className="rounded-2xl border border-white/20 bg-white/10 p-3.5"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-bold">
                          {app.emoji} {app.name}
                        </span>
                        <span
                          className={`text-[10px] font-semibold ${
                            isSet
                              ? "text-emerald-400"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {isSet ? "설정됨" : "마스터 전용"}
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={val}
                          onChange={(e) =>
                            setDrafts((p) => ({
                              ...p,
                              [app.slug]: e.target.value,
                            }))
                          }
                          placeholder="새 비밀번호"
                          className="flex-1 rounded-xl border border-white/20 bg-white/15 px-3 py-1.5 text-xs text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none focus:border-sky-400"
                        />
                        <button
                          type="button"
                          disabled={savingSlug === app.slug || !val.trim()}
                          onClick={() => handleUpdatePassword(app.slug, val)}
                          className="flex items-center gap-1 rounded-xl bg-sky-600/85 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-600 disabled:opacity-40"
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
                            className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-1.5 text-rose-400 hover:bg-rose-500/25 disabled:opacity-40"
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
