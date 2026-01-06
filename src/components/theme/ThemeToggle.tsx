"use client";

import clsx from "clsx";
import { useTheme } from "@/components/providers/ThemeProvider";

type Props = {
  compact?: boolean;
  className?: string;
};

export function ThemeToggle({ compact, className }: Props) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={clsx(
        "flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-2 text-sm font-medium text-gray-600 shadow-sm transition-colors hover:bg-primary/10",
        compact && "h-10 w-10 justify-center rounded-2xl border-none bg-transparent shadow-none",
        className,
      )}
      aria-label="Toggle theme"
    >
      <span aria-hidden>{isDark ? "🌙" : "☀️"}</span>
      {!compact && <span>{isDark ? "Dark" : "Light"}</span>}
    </button>
  );
}
