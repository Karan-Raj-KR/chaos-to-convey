"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { HoldReason, IncidentStatus, TrackingProjection } from "@/lib/incidents";
import { CargoList } from "./CargoList";
import { requestData } from "./client-request";

const STEPS: readonly { status: IncidentStatus; title: string; detail: string }[] = [
  {
    status: "RECEIVED",
    title: "Received",
    detail: "Your request is saved and queued for the Chennai relief desk.",
  },
  {
    status: "REVIEW",
    title: "Under Review",
    detail: "Coordinators are checking flooded roads and Guindy relief stock.",
  },
  {
    status: "ASSIGNED",
    title: "Help Assigned",
    detail: "A relief convoy is assigned and loading supplies at the hub.",
  },
  {
    status: "EN_ROUTE",
    title: "On the Way",
    detail: "A responder confirmed convoy departure toward your area.",
  },
  {
    status: "DELIVERED",
    title: "Delivered",
    detail: "Assigned relief supplies have arrived.",
  },
];

const HOLD_LABELS: Record<HoldReason, string> = {
  CLEARANCE: "Awaiting safe road clearance from field teams.",
  SUPPLIES: "Awaiting relief stock replenishment at the hub.",
  WEATHER: "Held due to severe Chennai storm conditions.",
  REVIEW: "Awaiting coordinator review of your location or route.",
};

function stepIndex(status: IncidentStatus): number {
  if (status === "WAITING") return 1;
  return STEPS.findIndex((s) => s.status === status);
}

export function CitizenTracking({ token }: { token: string }) {
  const [data, setData] = useState<TrackingProjection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    const res = await requestData<TrackingProjection>(
      `/api/tracking/${encodeURIComponent(token)}`,
    );
    if (!res.ok) {
      setError(res.error);
    } else {
      setData(res.data);
      setError(null);
    }
    setLoading(false);
  }, [token]);

  const isTerminal = data?.status === "DELIVERED";

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void loadStatus();
    }, 0);
    if (isTerminal) {
      return () => {
        window.clearTimeout(initial);
      };
    }
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void loadStatus();
    }, 5000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [loadStatus, isTerminal]);

  if (error && !data) {
    return (
      <section
        aria-label="Tracking status error"
        className="mx-auto max-w-xl border border-red-500/70 bg-zinc-950 p-6 font-mono"
      >
        <h1 className="text-sm font-bold uppercase text-red-400">
          Tracking Link Unavailable
        </h1>
        <p className="mt-2 text-xs text-zinc-300">{error}</p>
      </section>
    );
  }

  if (!data) {
    return (
      <section
        aria-label="Loading tracking status"
        className="mx-auto max-w-xl border border-zinc-800 bg-zinc-950 p-6 font-mono text-xs text-zinc-400"
      >
        Loading private request status...
      </section>
    );
  }

  const currentIdx = stepIndex(data.status);

  return (
    <section
      aria-labelledby="tracking-ref-heading"
      className="mx-auto flex max-w-2xl flex-col gap-4 border border-zinc-800 bg-zinc-950 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            PRIVATE CITIZEN STATUS TRACKER
          </p>
          <div className="mt-1 flex items-center gap-2">
            <h1 id="tracking-ref-heading" className="font-mono text-xl font-bold text-white">
              {data.reference}
            </h1>
            {data.demo ? (
              <span className="border border-amber-500/60 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-300">
                STAGE DEMO
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loading}
          aria-label="Refresh relief request status"
          className="inline-flex items-center gap-1.5 border border-zinc-700 bg-[#09090B] px-2.5 py-1 font-mono text-[11px] uppercase text-zinc-200 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          REFRESH
        </button>
      </div>

      {/* Hold Banner when WAITING */}
      {data.status === "WAITING" ? (
        <div
          role="status"
          className="border border-amber-500/70 bg-amber-500/10 p-3 font-mono text-xs text-amber-200"
        >
          <p className="font-bold uppercase text-amber-300">
            Awaiting Clearance or Supplies
          </p>
          <p className="mt-1 text-zinc-200">
            {data.hold ? HOLD_LABELS[data.hold] : "Held for coordinator clearance."}
          </p>
        </div>
      ) : null}

      {/* Plain-Language Timeline */}
      <ol className="flex flex-col gap-2">
        {STEPS.map((step, index) => {
          const isReached = index <= currentIdx;
          const isCurrent = index === currentIdx && data.status !== "WAITING";
          return (
            <li
              key={step.status}
              className={`border px-3 py-2.5 transition-colors ${
                isCurrent
                  ? "border-emerald-500/70 bg-emerald-500/10"
                  : isReached
                    ? "border-zinc-700 bg-[#09090B]"
                    : "border-zinc-800/70 bg-[#09090B]/50 opacity-60"
              }`}
            >
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="font-bold uppercase text-white">{step.title}</span>
                <span
                  className={`text-[10px] uppercase ${
                    isCurrent
                      ? "text-emerald-300"
                      : isReached
                        ? "text-zinc-300"
                        : "text-zinc-500"
                  }`}
                >
                  {isCurrent ? "CURRENT" : isReached ? "DONE" : "PENDING"}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-300">{step.detail}</p>
            </li>
          );
        })}
      </ol>

      {/* Assigned vs Pending Partial Supplies */}
      {data.cargo || data.pending ? (
        <div className="grid grid-cols-1 gap-3 border-t border-zinc-800 pt-3 sm:grid-cols-2">
          <div className="border border-zinc-800 bg-[#09090B] p-3">
            <h2 className="mb-2 font-mono text-[11px] font-semibold uppercase text-emerald-300">
              {data.status === "DELIVERED" ? "Delivered Supplies" : "Assigned Convoy Cargo"}
            </h2>
            <CargoList supplies={data.cargo ?? {}} tone="assigned" />
          </div>
          <div className="border border-zinc-800 bg-[#09090B] p-3">
            <h2 className="mb-2 font-mono text-[11px] font-semibold uppercase text-amber-300">
              Still Pending (Hub Shortage)
            </h2>
            <CargoList supplies={data.pending ?? {}} tone="pending" />
          </div>
        </div>
      ) : null}

      <p className="font-mono text-[10px] text-zinc-400">
        Last updated: {new Date(data.updated).toLocaleString()} · Keep this link private.
      </p>
    </section>
  );
}
