"use client";

import { SelectHTMLAttributes } from "react";
import clsx from "clsx";

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  error?: string;
};

export function Select({ className, children, error, ...props }: Props) {
  return (
    <div>
      <select
        className={clsx(
          "w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-base focus:border-primary focus:outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
