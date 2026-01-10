"use client";

import { ButtonHTMLAttributes } from "react";
import clsx from "clsx";

const variants = {
  primary:
    "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] font-semibold shadow-[0_10px_25px_rgba(14,165,233,0.25)] hover:bg-[hsl(var(--primary))]/90",
  secondary:
    "border border-white/25 bg-white/10 text-[hsl(var(--foreground))] hover:bg-white/15",
  ghost:
    "text-[hsl(var(--foreground))] hover:bg-white/5",
  danger:
    "bg-[hsl(var(--danger))] text-white shadow-[0_12px_30px_rgba(220,38,38,0.25)] hover:bg-[hsl(var(--danger))]/90",
};

const sizes = {
  md: "px-4 py-2.5 text-sm",
  sm: "px-3 py-1.5 text-xs",
};

type ButtonVariant = keyof typeof variants;
type ButtonSize = keyof typeof sizes;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  size?: ButtonSize;
};

export function Button({
  children,
  variant = "primary",
  className,
  fullWidth,
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-1 rounded-xl transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent",
        sizes[size],
        variants[variant],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
