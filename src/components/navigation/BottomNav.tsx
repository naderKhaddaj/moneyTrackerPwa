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
} from "react-icons/fi";

const tabs = [
  { href: "/dashboard", label: "Dashboard", icon: FiHome },
  { href: "/salary", label: "Salary", icon: FiBriefcase },
  { href: "/income", label: "Income", icon: FiTrendingUp },
  { href: "/expenses", label: "Expenses", icon: FiShoppingCart },
  { href: "/card", label: "Card", icon: FiCreditCard },
  { href: "/savings", label: "Savings", icon: FiShield },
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
    <nav className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 rounded-3xl border border-black/5 bg-[hsl(var(--card))] px-2 py-2 shadow-[0_20px_60px_rgba(0,0,0,0.2)] sm:static sm:my-6 sm:px-4">
      <ul className="flex items-center justify-between text-[11px] font-medium sm:text-xs">
        {tabs.map((tab) => {
          const isActive = pathname.startsWith(tab.href);
          const Icon = tab.icon;
          return (
            <li key={tab.href} className="flex-1 px-1">
              <Link
                href={tab.href}
                className={clsx(
                  "flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-gray-500 hover:text-primary"
                )}
              >
                <Icon className="text-lg" aria-hidden />
                <span>{tab.label}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1 flex-col items-center gap-1 px-1 py-2">
          <ThemeToggle compact />
          <span className="text-[10px] text-gray-500">Theme</span>
        </li>
      </ul>
    </nav>
  );
}
