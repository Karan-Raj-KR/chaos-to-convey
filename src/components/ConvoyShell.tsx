"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";

export function ConvoyShell({
  children,
  demo = false,
}: {
  children: ReactNode;
  demo?: boolean;
}) {
  const pathname = usePathname();

  const navItems = [
    { href: demo ? "/?demo=1" : "/", match: "/", label: "Citizen Intake" },
    { href: "/coordinator", match: "/coordinator", label: "Coordinator" },
    { href: "/driver", match: "/driver", label: "Driver SMS" },
  ];

  return (
    <div className="min-h-screen text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="convoy-orb inline-flex h-9 w-9 items-center justify-center rounded-full text-white"
            >
              <ShieldCheck className="h-4.5 w-4.5 drop-shadow-xs" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                  Chaos-to-Convoy
                </span>
                <span className="rounded-full border border-indigo-200/80 bg-indigo-50/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-indigo-800">
                  Chennai · MAA-RELIEF
                </span>
                {demo ? (
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
                    Stage Demo
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <nav
            aria-label="Primary role navigation"
            className="flex items-center gap-1 rounded-full border border-slate-200/90 bg-slate-100/80 p-1 shadow-inner"
          >
            {navItems.map((item) => {
              const active =
                item.match === "/"
                  ? pathname === "/" || pathname.startsWith("/track")
                  : pathname.startsWith(item.match);
              return (
                <Link
                  key={item.match}
                  href={item.href}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
