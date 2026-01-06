import Link from "next/link";
import { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-6 flex items-start justify-between gap-4 pt-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-gray-500">Money Tracker</p>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-600">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">
        {action}
        <Link
          href="/settings"
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-black/10 text-gray-500"
          aria-label="Settings"
        >
          ⚙️
        </Link>
      </div>
    </header>
  );
}
