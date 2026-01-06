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

type ButtonVariant = keyof typeof variants;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  fullWidth?: boolean;
};

export function Button({
  children,
  variant = "primary",
  className,
  fullWidth,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        "py-3 px-4 rounded-2xl text-sm disabled:opacity-60 disabled:cursor-not-allowed",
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
