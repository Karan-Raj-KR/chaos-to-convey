"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
} from "lucide-react";
import { reliefHub, supplyLabels } from "@/lib/chennai";
import { buildGoogleMapsDirectionsUrl } from "@/lib/google-maps";
import {
  referenceFor,
  type HoldReason,
  type Incident,
  type OperatorAction,
} from "@/lib/incidents";
import type { RouteReport, Supplies, WarehouseInventory } from "@/lib/types";
import { CargoList } from "./CargoList";

const ReliefMap = dynamic(() => import("./ReliefMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[300px] w-full items-center justify-center border border-zinc-800 bg-[#09090B] font-mono text-xs text-zinc-400">
      Loading Chennai tactical map...
    </div>
  ),
});

const CONDITIONS: RouteReport["condition"][] = ["CLEAR", "FLOODED", "CLOSED", "UNKNOWN"];

function badgeClass(state: string): string {
  switch (state) {
    case "VETO":
      return "border-red-500/70 bg-red-500/15 text-red-300";
    case "COUNTER_BID":
    case "HOLD":
      return "border-amber-500/70 bg-amber-500/15 text-amber-300";
    case "DISPATCH":
    case "CLEAR":
      return "border-emerald-500/70 bg-emerald-500/15 text-emerald-300";
    default:
      return "border-zinc-700 bg-zinc-900 text-zinc-200";
  }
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
  const [newRoadId, setNewRoadId] = useState("");
  const [newRoadDir, setNewRoadDir] = useState("");
  const [newRoadCond, setNewRoadCond] = useState<RouteReport["condition"]>("CLEAR");
  const [overridePriority, setOverridePriority] = useState<"P1" | "P2" | "P3">(
    incident.assessment?.triage.priority ?? "P1",
  );
  const [overrideLocality, setOverrideLocality] = useState(
    incident.assessment?.triage.locality ?? incident.report.landmark ?? "",
  );
  const [overrideSupplies, setOverrideSupplies] = useState<Supplies>(
    incident.assessment?.triage.requiredSupplies ?? {
      insulinPacks: 1,
      rescueBoats: 1,
      foodCrates: 2,
    },
  );
  const [holdReason, setHoldReason] = useState<HoldReason>("CLEARANCE");
  const [copiedSms, setCopiedSms] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);
  const [photoRouteId, setPhotoRouteId] = useState<string | undefined>(undefined);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Only JPEG, PNG, or WebP images are supported.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Photo exceeds 2 MiB limit.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
        setPhotoName(file.name);
        setPhotoRouteId((prev) => prev ?? roads[0]?.id);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleRoadCondition = (id: string) => {
    setRoads((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next = CONDITIONS[(CONDITIONS.indexOf(r.condition) + 1) % CONDITIONS.length]!;
        return { ...r, condition: next };
      }),
    );
  };

  const addRoad = () => {
    const cleanId = newRoadId.trim().replace(/[^A-Za-z0-9-]/g, "");
    const cleanDir = newRoadDir.trim();
    if (!cleanId || !cleanDir) return;
    setRoads((prev) => [
      ...prev.filter((r) => r.id !== cleanId),
      { id: cleanId, directions: cleanDir, condition: newRoadCond },
    ]);
    setNewRoadId("");
    setNewRoadDir("");
  };

  const smsPacket =
    incident.assessment?.decision.status === "DISPATCH"
      ? incident.assessment.decision.smsPacket
      : null;

  const copySms = async () => {
    if (!smsPacket) return;
    try {
      await navigator.clipboard.writeText(smsPacket);
      setCopiedSms(true);
      window.setTimeout(() => setCopiedSms(false), 1800);
    } catch {
      setCopiedSms(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-zinc-800 bg-zinc-950 p-3">
        <div>
          <div className="flex items-center gap-2 font-mono">
            <span className="text-base font-bold text-white">
              {referenceFor(incident.id)}
            </span>
            <span className="border border-zinc-700 px-1.5 py-0.5 text-[10px] uppercase text-zinc-200">
              {incident.status}
            </span>
            <span className="text-[11px] text-zinc-400">REV {incident.revision}</span>
          </div>
          <p className="mt-1 font-mono text-xs text-zinc-300">
            Landmark: {incident.report.landmark || "Pin only"} ·{" "}
            {incident.report.pin
              ? `${incident.report.pin.lat.toFixed(4)}°N, ${incident.report.pin.lng.toFixed(4)}°E`
              : "No GPS pin"}
          </p>
        </div>

        <div className="border border-zinc-800 bg-[#09090B] px-3 py-1.5 font-mono text-[11px]">
          <span className="text-zinc-400">{reliefHub.id} STOCK: </span>
          <strong className="text-white">
            {warehouse.stock.insulinPacks} INS · {warehouse.stock.rescueBoats} BOAT ·{" "}
            {warehouse.stock.foodCrates} FOOD
          </strong>
        </div>
      </div>

      {/* Map-Centered Detail */}
      <ReliefMap incident={{ ...incident, roads }} />

      {/* Original SOS & Triage Correction */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="border border-zinc-800 bg-zinc-950 p-3">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Citizen SOS Report
          </h3>
          <p className="mt-2 font-mono text-xs leading-relaxed text-zinc-100">
            {incident.report.sosText}
          </p>

          <div className="mt-3 border-t border-zinc-800 pt-2.5">
            <h4 className="font-mono text-[10px] font-semibold uppercase text-zinc-400">
              Triage Review / Correction
            </h4>
            <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Locality</span>
                <input
                  type="text"
                  value={overrideLocality}
                  onChange={(e) => setOverrideLocality(e.target.value)}
                  className="border border-zinc-800 bg-[#09090B] px-2 py-1 text-zinc-100"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Priority</span>
                <select
                  value={overridePriority}
                  onChange={(e) =>
                    setOverridePriority(e.target.value as "P1" | "P2" | "P3")
                  }
                  className="border border-zinc-800 bg-[#09090B] px-2 py-1 text-zinc-100"
                >
                  <option value="P1">P1 (Immediate)</option>
                  <option value="P2">P2 (Urgent)</option>
                  <option value="P3">P3 (Routine)</option>
                </select>
              </label>
              {(Object.keys(supplyLabels) as Array<keyof Supplies>).map((key) => (
                <label key={key} className="flex flex-col gap-1">
                  <span className="text-zinc-400">{supplyLabels[key]}</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={overrideSupplies[key]}
                    onChange={(e) =>
                      setOverrideSupplies((prev) => ({
                        ...prev,
                        [key]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="border border-zinc-800 bg-[#09090B] px-2 py-1 text-zinc-100"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Road Reports & Assessment Action */}
        <div className="flex flex-col justify-between gap-3 border border-zinc-800 bg-zinc-950 p-3">
          <div>
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Candidate Road Reports (Click to Toggle)
            </h3>
            <div className="mt-2 flex flex-col gap-1.5">
              {roads.length === 0 ? (
                <p className="font-mono text-xs text-zinc-400">
                  No candidate roads yet. Add a clear alternate route below before
                  assessing.
                </p>
              ) : (
                roads.map((road) => (
                  <button
                    key={road.id}
                    type="button"
                    disabled={incident.assigned || busy}
                    onClick={() => toggleRoadCondition(road.id)}
                    className="flex items-center justify-between border border-zinc-800 bg-[#09090B] px-2.5 py-1.5 text-left font-mono text-[11px] hover:border-zinc-600 disabled:opacity-50"
                  >
                    <span className="truncate text-zinc-200">
                      <span className="text-zinc-400">{road.id} {"//"} </span>
                      {road.directions}
                    </span>
                    <span
                      className={`ml-2 shrink-0 border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                        road.condition === "CLEAR"
                          ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300"
                          : "border-red-500/60 bg-red-500/10 text-red-300"
                      }`}
                    >
                      {road.condition}
                    </span>
                  </button>
                ))
              )}
            </div>

            {!incident.assigned ? (
              <div className="mt-2.5 grid grid-cols-1 gap-1.5 font-mono text-[11px] sm:grid-cols-[85px_1fr_95px_auto]">
                <input
                  type="text"
                  placeholder="route-id"
                  aria-label="New road ID"
                  value={newRoadId}
                  onChange={(e) => setNewRoadId(e.target.value)}
                  className="border border-zinc-800 bg-[#09090B] px-2 py-1 text-zinc-100"
                />
                <input
                  type="text"
                  placeholder="Directions (<=80 chars)"
                  aria-label="New road directions"
                  value={newRoadDir}
                  onChange={(e) => setNewRoadDir(e.target.value)}
                  className="border border-zinc-800 bg-[#09090B] px-2 py-1 text-zinc-100"
                />
                <select
                  aria-label="New road condition"
                  value={newRoadCond}
                  onChange={(e) =>
                    setNewRoadCond(e.target.value as RouteReport["condition"])
                  }
                  className="border border-zinc-800 bg-[#09090B] px-1.5 py-1 text-zinc-100"
                >
                  {CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addRoad}
                  aria-label="Add candidate road"
                  className="inline-flex items-center justify-center gap-1 border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200 hover:border-zinc-500"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  ADD
                </button>
              </div>
            ) : null}
          </div>

            {!incident.assigned ? (
              <div className="mt-2.5 border-t border-zinc-800 pt-2.5 font-mono text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase text-zinc-400">
                    Hazard Photo for Gemini Vision (Optional)
                  </span>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    aria-label="Upload optional road hazard photo for Gemini Vision"
                    className="sr-only"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] uppercase text-zinc-200 hover:border-zinc-500"
                    >
                      <Camera className="h-3 w-3" aria-hidden="true" />
                      {photoDataUrl ? "CHANGE PHOTO" : "ATTACH PHOTO"}
                    </button>
                    {photoDataUrl ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoDataUrl(undefined);
                          setPhotoName(undefined);
                          setPhotoRouteId(undefined);
                          if (photoInputRef.current) photoInputRef.current.value = "";
                        }}
                        aria-label="Remove road hazard photo"
                        className="border border-zinc-800 p-1 text-zinc-400 hover:border-red-500/70 hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
                {photoError ? (
                  <p role="alert" className="mt-1 text-[10px] text-red-400">
                    {photoError}
                  </p>
                ) : null}
                {photoDataUrl ? (
                  <div className="mt-2 flex items-center gap-2 border border-zinc-800 bg-[#09090B] p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoDataUrl}
                      alt="Road hazard preview"
                      className="h-9 w-12 border border-zinc-800 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] text-zinc-200">{photoName}</p>
                      {roads.length > 0 ? (
                        <select
                          aria-label="Route depicted in hazard photo"
                          value={photoRouteId ?? roads[0]?.id ?? ""}
                          onChange={(e) => setPhotoRouteId(e.target.value)}
                          className="mt-1 border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-200"
                        >
                          {roads.map((r) => (
                            <option key={r.id} value={r.id}>
                              Route: {r.id}
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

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
              className="inline-flex w-full items-center justify-center gap-2 border border-zinc-200 bg-zinc-100 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-black hover:bg-white disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {busy ? "ASSESSING 4-AGENT SWARM..." : "RUN 4-AGENT ASSESSMENT"}
            </button>
          ) : null}
        </div>
      </div>

      {/* 4-Agent Decision Audit Trail + Confirmation / Departure / Delivery */}
      {incident.assessment ? (
        <div className="border border-zinc-800 bg-zinc-950 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
              4-Agent Decision Audit Trail ({incident.assessment.mode})
            </h3>
            <span
              className={`border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeClass(
                incident.assessment.decision.status,
              )}`}
            >
              {incident.assessment.decision.status}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {incident.assessment.decision.auditTrail.map((msg, i) => (
              <article
                key={`${msg.agent}-${i}`}
                className="border border-zinc-800 bg-[#09090B] p-2.5"
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <strong className="text-white">{msg.agent}</strong>
                  <div className="flex items-center gap-1">
                    <span className="border border-zinc-800 px-1 py-0.5 text-zinc-400">
                      {msg.source}
                    </span>
                    <span className={`border px-1.5 py-0.5 font-bold ${badgeClass(msg.state)}`}>
                      {msg.state}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  {msg.reason}
                </p>
              </article>
            ))}
          </div>

          {/* Allocation & Shortage */}
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-zinc-800 pt-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 font-mono text-[10px] uppercase text-emerald-300">
                Proposed / Assigned Cargo
              </p>
              <CargoList supplies={incident.assessment.allocation.cargo} tone="assigned" />
            </div>
            <div>
              <p className="mb-1.5 font-mono text-[10px] uppercase text-amber-300">
                Unfilled Hub Shortage
              </p>
              <CargoList supplies={incident.assessment.allocation.shortage} tone="pending" />
            </div>
          </div>

          {/* Coordinator Decision Controls */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3">
            {!incident.assigned ? (
              <>
                <button
                  type="button"
                  disabled={busy || incident.assessment.decision.status !== "DISPATCH"}
                  onClick={() =>
                    void onAction({ action: "assign", revision: incident.revision })
                  }
                  className="border border-emerald-400 bg-emerald-400 px-3 py-2 font-mono text-xs font-bold uppercase text-black hover:bg-emerald-300 disabled:opacity-40"
                >
                  CONFIRM DISPATCH &amp; RESERVE STOCK
                </button>
                <div className="flex items-center gap-1.5 font-mono text-xs">
                  <select
                    aria-label="Hold reason"
                    value={holdReason}
                    onChange={(e) => setHoldReason(e.target.value as HoldReason)}
                    className="border border-zinc-700 bg-[#09090B] px-2 py-1.5 text-zinc-200"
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
                    className="border border-amber-500/70 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold uppercase text-amber-300 hover:bg-amber-500/20"
                  >
                    PLACE ON HOLD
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
                    className="inline-flex items-center gap-1.5 border border-emerald-400 bg-emerald-400 px-3 py-2 font-mono text-xs font-bold uppercase text-black hover:bg-emerald-300"
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    CONFIRM DEPARTURE (ON THE WAY)
                  </button>
                ) : null}
                {incident.status === "EN_ROUTE" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onAction({ action: "deliver" })}
                    className="inline-flex items-center gap-1.5 border border-emerald-400 bg-emerald-400 px-3 py-2 font-mono text-xs font-bold uppercase text-black hover:bg-emerald-300"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    RECORD DELIVERY
                  </button>
                ) : null}
                {incident.status === "DELIVERED" ? (
                  <span className="border border-emerald-500/60 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs font-bold uppercase text-emerald-300">
                    DELIVERY RECORDED
                  </span>
                ) : null}
              </div>
            )}
          </div>

          {/* 160-Char Driver SMS Packet + Google Maps Handoff */}
          {smsPacket ? (
            <div className="mt-3 border border-zinc-800 bg-[#09090B] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                  DRIVER 160-CHAR SMS PACKET ({smsPacket.length}/160)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={copySms}
                    className="inline-flex items-center gap-1 border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-[10px] uppercase text-zinc-200 hover:border-zinc-500"
                  >
                    {copiedSms ? (
                      <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                    {copiedSms ? "COPIED" : "COPY SMS"}
                  </button>
                  <a
                    href={buildGoogleMapsDirectionsUrl({
                      origin: reliefHub.point,
                      destinationCoords: incident.report.pin
                        ? [incident.report.pin.lat, incident.report.pin.lng]
                        : null,
                      destinationQuery:
                        incident.assessment?.triage.locality || incident.report.landmark,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-[10px] uppercase text-zinc-200 hover:border-zinc-500"
                  >
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    GOOGLE MAPS
                  </a>
                  <Link
                    href={`/driver?sms=${encodeURIComponent(smsPacket)}`}
                    className="border border-zinc-200 bg-zinc-100 px-2 py-1 font-mono text-[10px] font-bold uppercase text-black hover:bg-white"
                  >
                    OPEN DRIVER DECODER
                  </Link>
                </div>
              </div>
              <p className="mt-2 break-all font-mono text-xs text-emerald-300">
                {smsPacket}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
