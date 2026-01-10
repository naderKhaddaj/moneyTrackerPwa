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
        "relative flex h-9 w-16 items-center rounded-full border border-black/10 bg-muted px-1 text-xs font-medium text-gray-500 transition-colors",
        isDark ? "bg-primary/20 text-white" : "bg-white",
        compact && "h-8 w-14",
        className,
      )}
      aria-label="Toggle theme"
    >
      <span
        className="absolute inset-y-1 w-7 rounded-full bg-white shadow-card transition-all"
        style={{ left: isDark ? "calc(100% - 1.75rem)" : "0.25rem" }}
      />
      <div className="relative flex w-full justify-between px-1">
        <FiSun className={clsx("text-sm", isDark && "text-white/60")} />
        <FiMoon className={clsx("text-sm", !isDark && "text-primary/60")} />
      </div>
    </button>
  );
}
