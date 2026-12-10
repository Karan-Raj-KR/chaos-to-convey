"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";

export function ConvoyShell({
  children,
  demo = false,
}: {
  children: ReactNode;
  demo?: boolean;
}) {
  const pathname = usePathname();

  const navItems = [
    { href: demo ? "/?demo=1" : "/", match: "/", label: "CITIZEN" },
    { href: "/coordinator", match: "/coordinator", label: "COORDINATOR" },
    { href: "/driver", match: "/driver", label: "DRIVER SMS" },
  ];

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center border border-zinc-700 bg-[#09090B] text-zinc-100"
            >
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-white sm:text-sm">
                  CHAOS-TO-CONVOY
                </span>
                <span className="border border-zinc-800 bg-[#09090B] px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-300">
                  CHENNAI // MAA-RELIEF
                </span>
                {demo ? (
                  <span className="border border-amber-500/70 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-amber-400">
                    STAGE DEMO
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <nav aria-label="Primary role navigation" className="flex items-center gap-1.5 font-mono text-[11px]">
            {navItems.map((item) => {
              const active =
                item.match === "/"
                  ? pathname === "/" || pathname.startsWith("/track")
                  : pathname.startsWith(item.match);
              return (
                <Link
                  key={item.match}
                  href={item.href}
                  className={`border px-2.5 py-1 uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    active
                      ? "border-zinc-200 bg-zinc-100 font-bold text-black"
                      : "border-zinc-800 bg-[#09090B] text-zinc-300 hover:border-zinc-600 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-5">
        {children}
      </main>
    </div>
  );
}
