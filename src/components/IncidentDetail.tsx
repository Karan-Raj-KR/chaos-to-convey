"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Copy, ShieldCheck, Truck } from "lucide-react";
import { initialStock, supplyLabels } from "@/lib/chennai";
import {
  referenceFor,
  type HoldReason,
  type Incident,
  type OperatorAction,
} from "@/lib/incidents";
import { supplyKinds } from "@/lib/schemas";
import type { RouteReport, Supplies, WarehouseInventory } from "@/lib/types";
import { CargoList } from "./CargoList";
import { RoadReportEditor } from "./RoadReportEditor";

const ReliefMap = dynamic(() => import("./ReliefMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[310px] w-full items-center justify-center rounded-3xl border border-slate-200 bg-white/85 font-mono text-xs text-slate-500">
      Loading Chennai tactical map...
    </div>
  ),
});

function badgeClass(state: string): string {
  switch (state) {
    case "VETO":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "COUNTER_BID":
    case "HOLD":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "DISPATCH":
    case "CLEAR":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
}

function StockRing({
  label,
  value,
  max,
  stroke,
}: {
  label: string;
  value: number;
  max: number;
  stroke: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const radius = 16;
  const circ = 2 * Math.PI * radius;
  const dash = circ - (pct / 100) * circ;
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/85 px-3 py-1.5">
      <svg width="38" height="38" viewBox="0 0 40 40" className="-rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="4" />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dash}
        />
      </svg>
      <div className="leading-tight">
        <span className="block font-mono text-xs font-bold tabular-nums text-slate-900">
          {value}/{max}
        </span>
        <span className="block text-[10px] font-medium text-slate-500">{label}</span>
      </div>
    </div>
  );
}

export function IncidentDetail({
  incident,
  warehouse,
  busy,
  onAction,
}: {
  incident: Incident;
  warehouse: WarehouseInventory;
  busy: boolean;
  onAction: (operation: OperatorAction) => Promise<void>;
}) {
  const [roads, setRoads] = useState<RouteReport[]>(incident.roads);
  const triage = incident.assessment?.triage;
  const mappedIncident = useMemo(() => ({ ...incident, roads }), [incident, roads]);
  const [overridePriority, setOverridePriority] = useState<"P1" | "P2" | "P3">(
    triage?.priority ?? "P3",
  );
  const [overrideLocality, setOverrideLocality] = useState(
    triage?.locality ?? "",
  );
  const [overrideSupplies, setOverrideSupplies] = useState<Supplies>(
    triage?.requiredSupplies ?? { insulinPacks: 0, rescueBoats: 0, foodCrates: 0 },
  );
  const [holdReason, setHoldReason] = useState<HoldReason>("CLEARANCE");
  const [copyFeedback, setCopyFeedback] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);
  const [photoRouteId, setPhotoRouteId] = useState<string | undefined>(undefined);

  const saveRoad = (road: RouteReport) => {
    setRoads((prev) => prev.some(({ id }) => id === road.id)
      ? prev.map((entry) => entry.id === road.id ? road : entry)
      : [...prev, road]);
  };

  const roadEvidenceChanged = Boolean(photoDataUrl) || JSON.stringify(roads) !== JSON.stringify(incident.roads);
  const reviewChanged = roadEvidenceChanged || Boolean(triage && (
    overridePriority !== triage.priority ||
    (overrideLocality.trim() || null) !== triage.locality ||
    supplyKinds.some((kind) => overrideSupplies[kind] !== triage.requiredSupplies[kind])
  ));
  const smsPacket =
    incident.assigned && incident.assessment?.decision.status === "DISPATCH"
      ? incident.assessment.decision.smsPacket
      : null;

  const copySms = async () => {
    if (!smsPacket) return;
    try {
      await navigator.clipboard.writeText(smsPacket);
      setCopyFeedback("SMS copied.");
    } catch {
      setCopyFeedback("Select the packet below and copy it manually.");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dce3ef] bg-white p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 font-mono">
            <h2 className="text-lg font-bold text-slate-900">
              {referenceFor(incident.id)}
            </h2>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
              {incident.status}
            </span>
            <span className="text-xs text-slate-500">REV {incident.revision}</span>
          </div>
          <p className="mt-1 font-mono text-xs text-slate-600">
            Landmark: {incident.report.landmark || "Pin only"} ·{" "}
            {incident.report.pin
              ? `${incident.report.pin.lat.toFixed(4)}°N, ${incident.report.pin.lng.toFixed(4)}°E`
              : "No GPS pin"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StockRing
            label="Insulin"
            value={warehouse.stock.insulinPacks}
            max={initialStock.insulinPacks}
            stroke="#6366f1"
          />
          <StockRing
            label="Boats"
            value={warehouse.stock.rescueBoats}
            max={initialStock.rescueBoats}
            stroke="#10b981"
          />
          <StockRing
            label="Food"
            value={warehouse.stock.foodCrates}
            max={initialStock.foodCrates}
            stroke="#f59e0b"
          />
        </div>
      </div>

      <ReliefMap incident={mappedIncident} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#dce3ef] bg-white p-5 shadow-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Citizen SOS Report
          </h3>
          <p lang={incident.report.languageHint === "ta" || incident.report.languageHint === "kn" ? incident.report.languageHint : undefined} className="mt-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 text-sm leading-relaxed text-slate-900">
            {incident.report.sosText}
          </p>

          <div className="mt-4 border-t border-slate-200/80 pt-3.5">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Triage Review / Correction
            </h4>
            {triage ? <fieldset disabled={busy || incident.assigned} aria-label="Reviewed triage" className="mt-2.5 grid grid-cols-2 gap-2.5 font-mono text-xs">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Locality</span>
                <input
                  type="text"
                  maxLength={120}
                  value={overrideLocality}
                  onChange={(e) => setOverrideLocality(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-slate-600">Priority</span>
                <select
                  value={overridePriority}
                  onChange={(e) =>
                    setOverridePriority(e.target.value as "P1" | "P2" | "P3")
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                >
                  <option value="P1">P1 (Immediate)</option>
                  <option value="P2">P2 (Urgent)</option>
                  <option value="P3">P3 (Routine)</option>
                </select>
              </label>
              {supplyKinds.map((key) => (
                <label key={key} className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    {supplyLabels[key]}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={overrideSupplies[key]}
                    onChange={(e) =>
                      setOverrideSupplies((prev) => ({
                        ...prev,
                        [key]: Math.min(999, Math.max(0, Math.trunc(Number(e.target.value) || 0))),
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 tabular-nums text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                </label>
              ))}
            </fieldset> : <p className="mt-2 text-sm text-slate-700">Run the first assessment to review the location, priority and requested supplies.</p>}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#dce3ef] bg-white p-5 shadow-xs">
          <RoadReportEditor
            roads={roads}
            assigned={incident.assigned}
            busy={busy}
            photoDataUrl={photoDataUrl}
            photoName={photoName}
            photoRouteId={photoRouteId}
            onSaveRoad={saveRoad}
            onPhotoChange={(url, name) => {
              setPhotoDataUrl(url);
              setPhotoName(name);
              setPhotoRouteId(url ? photoRouteId ?? roads[0]?.id : undefined);
            }}
            onPhotoRouteIdChange={setPhotoRouteId}
          />

          {!incident.assigned ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void onAction({
                  action: "assess",
                  revision: incident.revision,
                  roads,
                  ...(photoDataUrl ? { photoDataUrl } : {}),
                  ...(photoDataUrl && (photoRouteId ?? roads[0]?.id)
                    ? { photoRouteId: photoRouteId ?? roads[0]?.id }
                    : {}),
                  ...(incident.assessment
                    ? {
                        correction: {
                          locality: overrideLocality.trim() || null,
                          priority: overridePriority,
                          requiredSupplies: overrideSupplies,
                        },
                      }
                    : {}),
                })
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-xs font-semibold tracking-wide text-white shadow-sm transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              {busy ? "Assessing 4-Agent Swarm..." : "Run 4-Agent Assessment"}
            </button>
          ) : null}
        </div>
      </div>

      {incident.assessment ? (
        <div className="rounded-2xl border border-[#dce3ef] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              4-Agent Decision Audit Trail ({incident.assessment.mode})
            </h3>
            <span
              className={`rounded-full border px-3 py-0.5 font-mono text-[11px] font-bold uppercase ${badgeClass(
                incident.assessment.decision.status,
              )}`}
            >
              {incident.assessment.decision.status}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {incident.assessment.decision.auditTrail.map((msg, i) => (
              <article
                key={`${msg.agent}-${i}`}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-3.5"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <strong className="text-slate-900">{msg.agent}</strong>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-600">
                      {msg.source}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass(
                        msg.state,
                      )}`}
                    >
                      {msg.state}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{msg.reason}</p>
              </article>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-800">
                Proposed / Assigned Cargo
              </p>
              <CargoList supplies={incident.assessment.allocation.cargo} tone="assigned" />
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-800">
                Unfilled Hub Shortage
              </p>
              <CargoList supplies={incident.assessment.allocation.shortage} tone="pending" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
            {!incident.assigned ? (
              <>
                <button
                  type="button"
                  disabled={
                    busy ||
                    reviewChanged ||
                    incident.status !== "REVIEW" ||
                    incident.assessment.decision.status !== "DISPATCH"
                  }
                  onClick={() =>
                    void onAction({ action: "assign", revision: incident.revision })
                  }
                  className="rounded-full bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-40"
                >
                  Confirm Dispatch &amp; Reserve Stock
                </button>
                <div className="flex items-center gap-2 text-xs">
                  <select
                    aria-label="Hold reason"
                    value={holdReason}
                    onChange={(e) => setHoldReason(e.target.value as HoldReason)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800"
                  >
                    <option value="CLEARANCE">Hold: Clearance</option>
                    <option value="SUPPLIES">Hold: Supplies</option>
                    <option value="WEATHER">Hold: Weather</option>
                    <option value="REVIEW">Hold: Review</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void onAction({
                        action: "hold",
                        revision: incident.revision,
                        reason: holdReason,
                      })
                    }
                    className="rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Place on Hold
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {incident.status === "ASSIGNED" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onAction({ action: "depart" })}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800"
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    Confirm Departure (On the Way)
                  </button>
                ) : null}
                {incident.status === "EN_ROUTE" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onAction({ action: "deliver" })}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Record Delivery
                  </button>
                ) : null}
                {incident.status === "DELIVERED" ? (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 font-mono text-xs font-bold uppercase text-emerald-800">
                    Delivery Recorded
                  </span>
                ) : null}
              </div>
            )}
          </div>

          {incident.assessment.decision.status === "DISPATCH" && (
            <p className="mt-3 text-xs font-medium text-slate-700">
              {incident.assigned ? "Confirmed route: " : "Proposed route: "}
              {incident.assessment.decision.manifest.route}
              {!incident.assigned &&
                (reviewChanged
                  ? " Reassess the edited triage or road evidence before confirming."
                  : " Confirm the dispatch to release the driver SMS.")}
            </p>
          )}
          {smsPacket ? (
            <div className="mt-3 rounded-2xl bg-slate-900 p-4 text-white shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase text-emerald-400">
                  Driver 160-Char SMS Packet ({smsPacket.length}/160)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={copySms}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 font-mono text-[11px] text-slate-200 hover:bg-slate-700"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy SMS
                  </button>
                  <Link
                    href={`/driver?sms=${encodeURIComponent(smsPacket)}`}
                    className="rounded-full bg-white px-3 py-1 font-mono text-[11px] font-bold text-slate-900 hover:bg-slate-100"
                  >
                    Open Driver Decoder
                  </Link>
                  <a
                    href={`sms:?&body=${encodeURIComponent(smsPacket)}`}
                    className="rounded-full border border-emerald-400/60 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    Send SMS App
                  </a>
                </div>
              </div>
              <p role="status" className="text-xs text-white">{copyFeedback}</p>
              <p className="mt-2.5 select-all break-all font-mono text-xs text-emerald-300">
                {smsPacket}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
