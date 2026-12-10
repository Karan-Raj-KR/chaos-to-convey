"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function WarRoomError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("War room UI boundary caught error:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090B] p-6 text-zinc-100">
      <section
        aria-label="Application recovery"
        className="w-full max-w-lg border border-red-500/60 bg-zinc-950 p-6 font-mono"
      >
        <div className="flex items-center gap-2 text-red-400">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <h1 className="text-xs font-bold uppercase tracking-[0.14em]">
            TACTICAL UI FAULT DETECTED
          </h1>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-zinc-300">
          {error.message || "An unexpected rendering error occurred."}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-[11px] font-bold uppercase text-black hover:bg-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            RETRY WAR ROOM
          </button>
          <Link
            href="/?demo=1"
            className="inline-flex items-center border border-zinc-700 bg-[#09090B] px-3 py-1.5 text-[11px] uppercase text-zinc-200 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-white"
          >
            LAUNCH STAGE DEMO (?demo=1)
          </Link>
        </div>
      </section>
    </main>
  );
}
