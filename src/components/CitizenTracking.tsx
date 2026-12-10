"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  const inFlight = useRef(false);

  const loadStatus = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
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
    inFlight.current = false;
  }, [token]);

  const isTerminal = data?.status === "DELIVERED";

  useEffect(() => {
    if (isTerminal) return;
    const initial = window.setTimeout(() => {
      void loadStatus();
    }, 0);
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
        className="mx-auto max-w-xl rounded-3xl border border-rose-200 bg-white/90 p-6 shadow-sm"
      >
        <h1 className="text-base font-bold text-rose-800">
          Tracking Link Unavailable
        </h1>
        <p role="alert" className="mt-2 text-xs text-slate-600">{error}</p>
        <button type="button" onClick={() => void loadStatus()} aria-disabled={loading}
          className="mt-3 rounded-lg border border-slate-500 px-3 py-2 text-sm">
          Try again
        </button>
      </section>
    );
  }

  if (!data) {
    return (
      <section
        aria-label="Loading tracking status"
        className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white/85 p-6 font-mono text-xs text-slate-500 shadow-sm"
      >
        <p role="status">Loading private request status…</p>
      </section>
    );
  }

  const currentIdx = stepIndex(data.status);
  const holdMessage = data.hold ? HOLD_LABELS[data.hold] : "Held for coordinator clearance.";

  return (
    <section
      aria-labelledby="tracking-ref-heading"
      className="mx-auto flex max-w-2xl flex-col gap-5 rounded-2xl border border-[#dce3ef] bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Private Citizen Status Tracker
          </p>
          <div className="mt-1 flex items-center gap-2.5">
            <h1 id="tracking-ref-heading" className="font-mono text-2xl font-bold text-slate-900">
              {data.reference}
            </h1>
            {data.demo ? (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
                Stage Demo
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus()}
          aria-disabled={loading}
          aria-label="Refresh relief request status"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      <p role="status" className="sr-only">
        {data.status === "WAITING" ? holdMessage : STEPS[currentIdx]?.detail}
      </p>
      {error && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
          The latest update is unavailable. Showing the last saved status.
        </p>
      )}
      {data.status === "WAITING" ? (
        <div
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <p className="font-bold uppercase tracking-wide text-amber-800">
            Awaiting Clearance or Supplies
          </p>
          <p className="mt-1 leading-relaxed text-amber-900">
            {holdMessage}
          </p>
        </div>
      ) : null}

      {/* Plain-Language Timeline */}
      <ol className="flex flex-col gap-2.5">
        {STEPS.map((step, index) => {
          const isReached = index <= currentIdx;
          const isCurrent = index === currentIdx && data.status !== "WAITING";
          return (
            <li
              key={step.status}
              aria-current={isCurrent ? "step" : undefined}
              className={`rounded-2xl border px-4 py-3 transition-colors ${
                isCurrent
                  ? "border-emerald-300 bg-emerald-50/75"
                  : isReached
                    ? "border-slate-200 bg-slate-50/80"
                    : "border-slate-200/80 bg-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-tight text-slate-900">
                  {step.title}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    isCurrent
                      ? "bg-emerald-800 text-white"
                      : isReached
                        ? "bg-slate-200 text-slate-700"
                        : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {isCurrent ? "Current" : isReached ? "Done" : "Pending"}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{step.detail}</p>
            </li>
          );
        })}
      </ol>

      {/* Assigned vs Pending Partial Supplies */}
      {data.cargo || data.pending ? (
        <div className="grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-800">
              {data.status === "DELIVERED" ? "Delivered Supplies" : "Assigned Convoy Cargo"}
            </h2>
            <CargoList supplies={data.cargo ?? {}} tone="assigned" />
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-800">
              Still Pending (Hub Shortage)
            </h2>
            <CargoList supplies={data.pending ?? {}} tone="pending" />
          </div>
        </div>
      ) : null}

      <p className="font-mono text-[11px] text-slate-500">
        Last updated: {new Date(data.updated).toLocaleString()} · Keep this link private.
      </p>
    </section>
  );
}
