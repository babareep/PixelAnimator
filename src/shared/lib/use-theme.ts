"use client";

import { useCallback, useEffect, useState } from "react";
import type { ThemeMode } from "@/shared/types/theme";

export const THEME_STORAGE_KEY = "hub_theme";

/** 허브와 모든 자식 앱이 함께 쓰는 다크/라이트 테마 훅 */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>("dark");

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    if (current === "light" || current === "dark") setTheme(current);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // 무시
      }
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
