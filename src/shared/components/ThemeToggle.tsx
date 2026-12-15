"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/shared/lib/use-theme";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:border-violet-500/60"
      title={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
    >
      {theme === "dark" ? (
        <>
          <Sun className="h-4 w-4 text-amber-400" />
          라이트
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-violet-600" />
          다크
        </>
      )}
    </button>
  );
}
