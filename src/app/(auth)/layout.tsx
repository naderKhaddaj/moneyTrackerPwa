import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-[32px] border border-white/15 bg-white/10 p-8 shadow-[0_25px_60px_rgba(15,23,42,0.25)] backdrop-blur-xl">
        {children}
      </div>
    </div>
  );
}
