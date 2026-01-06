import { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-sm rounded-3xl border border-black/5 bg-white p-6 shadow-card">
      <p className="text-xs uppercase tracking-[0.3em] text-gray-500">Money Tracker</p>
      <h1 className="mt-2 text-2xl font-semibold">{title}</h1>
      <p className="text-sm text-gray-600">{subtitle}</p>
      <div className="mt-6 space-y-4">{children}</div>
      {footer && <div className="mt-6 text-center text-sm text-gray-600">{footer}</div>}
    </div>
  );
}
