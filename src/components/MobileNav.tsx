"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Compass,
  Home,
  Highlighter,
  Settings,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "今日", icon: Home },
  { href: "/harvest", label: "选词", icon: Highlighter },
  { href: "/review", label: "复习", icon: Compass },
  { href: "/library", label: "词库", icon: BookOpen },
  { href: "/settings", label: "设置", icon: Settings },
];

export function MobileNav() {
  const pathname = usePathname();

  // Hide bottom tab bar inside focused memorization / verification / login pages
  if (
    pathname.startsWith("/memorize/") ||
    pathname.startsWith("/verify/") ||
    pathname === "/login"
  ) {
    return null;
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex max-w-xl items-center justify-around px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium transition ${
                active
                  ? "text-blue-600"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${active ? "stroke-[2.4]" : "stroke-[1.8]"}`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
