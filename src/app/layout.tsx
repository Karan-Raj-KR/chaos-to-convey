import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Chaos-to-Convoy", template: "%s · Chaos-to-Convoy" },
  description:
    "Offline-first citizen-to-responder emergency flood relief and supply chain swarm for Chennai.",
  referrer: "no-referrer",
  openGraph: {
    title: "Chaos-to-Convoy · Chennai Flood Relief Swarm",
    description:
      "Multilingual flood SOS intake, 4-agent adversarial dispatch with server route vetoes and atomic SQLite stock locking, and offline 160-char driver SMS decoding.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Chaos-to-Convoy · Chennai Flood Relief Swarm",
    description:
      "Citizen-to-responder flood relief coordination with Gemini structured triage, hard route vetoes, and offline CRC-16 driver SMS.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen text-slate-900 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:border focus:border-slate-300 focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-slate-900 focus:shadow-lg"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
