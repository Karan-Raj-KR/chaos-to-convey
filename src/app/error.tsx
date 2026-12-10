"use client";

import Link from "next/link";
import { AlertTriangle, Play, RotateCcw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-12">
      <section
        role="alert"
        className="rounded-3xl border border-rose-200 bg-white/95 p-7 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] backdrop-blur-md"
      >
        <div className="flex items-center gap-2.5 text-rose-700">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </span>
          <h1 className="text-base font-bold tracking-tight text-slate-900">
            Something interrupted this view
          </h1>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {error.message || "An unexpected client error occurred."} Saved flood
          requests remain intact in the Chennai ledger.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry View
          </button>
          <Link
            href="/?demo=1"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Open Stage Demo
          </Link>
        </div>
      </section>
    </main>
  );
}
