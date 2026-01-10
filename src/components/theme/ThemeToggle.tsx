"use client";

import clsx from "clsx";
import { FiSun, FiMoon } from "react-icons/fi";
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
        "flex items-center justify-center rounded-xl border border-white/20 bg-white/10 p-2 text-[hsl(var(--foreground))] transition-all hover:bg-white/20",
        compact ? "h-8 w-8" : "h-10 w-10",
        isDark && "bg-slate-900/50",
        className,
      )}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? <FiSun className="text-lg" /> : <FiMoon className="text-lg" />}
    </button>
  );
}
