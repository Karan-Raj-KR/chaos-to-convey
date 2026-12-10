import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chaos-to-Convoy · Chennai Flood Relief Swarm",
  description:
    "Offline-first citizen-to-responder emergency flood relief and supply chain swarm for Chennai.",
  referrer: "no-referrer",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#09090B] text-zinc-100 antialiased selection:bg-zinc-700 selection:text-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:border focus:border-zinc-200 focus:bg-[#09090B] focus:px-3 focus:py-1.5 focus:font-mono focus:text-xs focus:text-white"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
