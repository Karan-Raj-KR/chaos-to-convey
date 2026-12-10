"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ClipboardList, LifeBuoy, Radio, Route } from "lucide-react";

export function ConvoyShell({
  children,
  demo = false,
}: {
  children: ReactNode;
  demo?: boolean;
}) {
  const pathname = usePathname();
  const intakeHref = demo ? "/?demo=1" : "/";
  const navItems = [
    { href: intakeHref, label: "Citizen", icon: LifeBuoy, active: pathname === "/" || pathname.startsWith("/track") },
    { href: "/coordinator", label: "Coordinator", icon: ClipboardList, active: pathname === "/coordinator" },
    { href: "/driver", label: "Driver SMS", icon: Radio, active: pathname === "/driver" },
  ];

  return (
    <div className="convoy-shell">
      <header className="convoy-header">
        <Link href={intakeHref} className="convoy-brand">
          <span className="convoy-mark">
            <Route size={20} aria-hidden="true" />
          </span>
          <span>
            <strong>Chaos-to-Convoy</strong>
            <small>Chennai flood relief</small>
          </span>
        </Link>

        {demo ? <span className="convoy-demo">Stage Demo</span> : null}

        <nav aria-label="Primary role navigation" className="convoy-nav">
          {navItems.map(({ href, label, icon: Icon, active }) => (
            <Link key={label} href={href} aria-current={active ? "page" : undefined}>
              <Icon size={16} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="convoy-main">
        {children}
      </main>
    </div>
  );
}
