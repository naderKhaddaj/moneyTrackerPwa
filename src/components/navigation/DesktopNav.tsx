"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import clsx from "clsx";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { FiSettings } from "react-icons/fi";

const tabs = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/salary", label: "Salary" },
  { href: "/income", label: "Income" },
  { href: "/expenses", label: "Expenses" },
  { href: "/card", label: "Card" },
  { href: "/savings", label: "Savings" },
  { href: "/settings", label: "Settings" },
];

export function DesktopNav() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (typeof router.prefetch !== "function") {
      return;
    }
    tabs.forEach((tab) => {
      try {
        router.prefetch(tab.href);
      } catch {
        // Ignore prefetch failures.
      }
    });
  }, [router]);

  return (
    <nav className="sticky top-0 z-40 hidden w-full border-b border-black/5 bg-[hsl(var(--card))]/90 backdrop-blur-md md:block">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-8 py-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-gray-500">Money Tracker</p>
          <p className="text-lg font-semibold">Personal PWA</p>
        </div>
        <div className="flex items-center gap-4">
          <ul className="flex gap-2 text-sm font-medium">
            {tabs.map((tab) => {
              const active = pathname.startsWith(tab.href);
              return (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    className={clsx(
                      "rounded-full px-4 py-2",
                      active ? "bg-primary text-white" : "text-gray-600 hover:text-primary"
                    )}
                  >
                    {tab.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="flex h-10 w-10 items-center justify-center rounded-2xl border border-black/10 text-gray-500"
              aria-label="Settings"
            >
              <FiSettings />
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </nav>
  );
}
