"use client";

import { TextareaHTMLAttributes } from "react";
import clsx from "clsx";

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  error?: string;
};

export function Textarea({ className, error, ...props }: Props) {
  return (
    <div>
      <textarea
        className={clsx(
          "min-w-0 w-full resize-none rounded-2xl border border-black/10 bg-white px-4 py-3 text-base focus:border-primary focus:outline-none",
          className,
        )}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
