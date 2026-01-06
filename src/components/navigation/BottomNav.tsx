"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

const tabs = [
  { href: "/dashboard", label: "Dashboard", icon: "🏠" },
  { href: "/salary", label: "Salary", icon: "💰" },
  { href: "/income", label: "Income", icon: "➕" },
  { href: "/expenses", label: "Expenses", icon: "💳" },
  { href: "/savings", label: "Savings", icon: "🔒" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 border-t border-black/5 bg-[hsl(var(--card))] safe-area-bottom shadow-[0_-2px_20px_rgba(15,118,110,0.12)] sm:static sm:shadow-none sm:border sm:rounded-3xl sm:my-6 sm:mx-auto sm:max-w-xl">
      <ul className="flex items-center justify-around text-xs font-medium">
        {tabs.map((tab) => {
          const isActive = pathname.startsWith(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                className={clsx(
                  "flex flex-col items-center gap-1 py-3",
                  isActive ? "text-primary" : "text-gray-500"
                )}
              >
                <span className="text-lg" aria-hidden>
                  {tab.icon}
                </span>
                {tab.label}
              </Link>
           </li>
         );
       })}
        <li className="flex flex-1 flex-col items-center gap-1 py-3">
          <ThemeToggle compact />
          <span className="text-xs text-gray-500">Theme</span>
        </li>
      </ul>
    </nav>
  );
}
