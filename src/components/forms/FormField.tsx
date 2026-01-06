import { ReactNode } from "react";
import clsx from "clsx";

type Props = {
  label: string;
  children: ReactNode;
  hint?: string;
  inline?: boolean;
};

export function FormField({ label, children, hint, inline }: Props) {
  return (
    <label className={clsx("mb-3 block text-sm font-medium", inline && "flex flex-col gap-2")}
      >
      <span className="text-xs uppercase tracking-wide text-gray-500">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}
