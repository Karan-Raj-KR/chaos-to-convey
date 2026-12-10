"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { ConvoyShell } from "@/components/ConvoyShell";

export default function AppError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Relief app rendering failed", error.name);
  }, [error]);

  return (
    <ConvoyShell>
      <section
        aria-labelledby="app-error-heading"
        className="mx-auto max-w-lg border border-red-500/70 bg-zinc-950 p-6 font-mono"
      >
        <div className="flex items-center gap-2 text-red-400">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <h1 id="app-error-heading" className="text-sm font-bold uppercase tracking-wider">
            This page couldn’t load
          </h1>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-300">
          Try again to reconnect to the relief app or launch the isolated Stage Demo.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-xs font-bold uppercase text-black hover:bg-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
          <Link
            href="/?demo=1"
            className="inline-flex items-center border border-zinc-700 bg-[#09090B] px-3 py-1.5 text-xs uppercase text-zinc-200 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-white"
          >
            Open Stage Demo
          </Link>
        </div>
      </section>
    </ConvoyShell>
  );
}
