"use client";

import { ButtonHTMLAttributes } from "react";
import clsx from "clsx";

const variants = {
  primary:
    "bg-primary text-white font-semibold shadow-card hover:bg-emerald-600 transition-colors",
  secondary:
    "bg-white text-primary border border-primary/30 hover:bg-primary/5",
  ghost: "bg-transparent text-inherit",
  danger: "bg-danger text-white hover:bg-red-600",
};

const sizes = {
  md: "py-3 px-4 text-sm",
  sm: "py-2 px-3 text-xs font-medium",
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
        "rounded-2xl disabled:opacity-60 disabled:cursor-not-allowed",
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
