"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import clsx from "clsx";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  FiHome,
  FiBriefcase,
  FiTrendingUp,
  FiCreditCard,
  FiShield,
  FiShoppingCart,
  FiSettings,
} from "react-icons/fi";

const tabs = [
  { href: "/dashboard", label: "Dashboard", icon: FiHome },
  { href: "/salary", label: "Salary", icon: FiBriefcase },
  { href: "/income", label: "Income", icon: FiTrendingUp },
  { href: "/expenses", label: "Expenses", icon: FiShoppingCart },
  { href: "/card", label: "Card", icon: FiCreditCard },
  { href: "/savings", label: "Savings", icon: FiShield },
  { href: "/settings", label: "Settings", icon: FiSettings },
];

export function BottomNav() {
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
        // Prefetch failures are non-blocking; ignore silently.
      }
    });
  }, [router]);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-[hsl(var(--card))]/95 px-3 py-3 shadow-[0_-10px_30px_rgba(0,0,0,0.15)] backdrop-blur supports-[backdrop-filter]:bg-[hsl(var(--card))]/80"
      style={{ paddingBottom: "calc(max(env(safe-area-inset-bottom), 8px))" }}
    >
      <div className="mx-auto flex max-w-xl items-center gap-2 overflow-x-auto text-[11px] font-medium sm:text-xs">
        {tabs.map((tab) => {
          const isActive = pathname.startsWith(tab.href);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={clsx(
                "flex min-w-[80px] flex-none flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2.5 transition-colors",
                isActive ? "bg-primary/10 text-primary" : "text-gray-500 hover:text-primary"
              )}
            >
              <Icon className="text-xl" aria-hidden />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <div className="flex flex-none flex-col items-center gap-1 rounded-2xl border border-black/5 px-3 py-2.5">
          <ThemeToggle compact />
          <span className="text-[10px] text-gray-500">Theme</span>
        </div>
      </div>
    </nav>
  );
}
