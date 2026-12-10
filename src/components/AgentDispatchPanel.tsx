"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  FileText,
  MapPin,
  ShieldCheck,
  Terminal,
  TerminalSquare,
} from "lucide-react";
import {
  BENGALURU_HUB,
  BENGALURU_HUBS,
  resolveLocalityGeo,
  type ConvoyHistoryEntry,
  type SwarmApiResponse,
} from "@/lib/bengaluru-data";
import { haversineKm } from "@/lib/routing";
import { decodeDispatchSms } from "@/lib/sms-codec";
import type { AgentMessage, WeatherSnapshot } from "@/lib/types";
import type { MapRouteTelemetry } from "./BengaluruMapCanvas";

interface AgentDispatchPanelProps {
  result: SwarmApiResponse | null;
  isLoading: boolean;
  errorMessage: string | null;
  runTimestamp: string | null;
  weather: WeatherSnapshot;
  activeLocality: string | null | undefined;
  routeTelemetry: MapRouteTelemetry;
  dispatchHistory: ConvoyHistoryEntry[];
}

const AGENT_PHASES: readonly {
  agent: AgentMessage["agent"];
  statusText: string;
}[] = [
  { agent: "TriageAgent", statusText: "Parsing multilingual SOS & urgency..." },
  { agent: "HazardAgent", statusText: "Evaluating Open-Meteo & OSRM corridors..." },
  { agent: "InventoryAgent", statusText: "Enforcing BLR-RELIEF hard scarcity caps..." },
  { agent: "DispatchAgent", statusText: "Resolving vetoes & encoding 160-char SMS..." },
];

function stateBadgeStyle(state: AgentMessage["state"]): {
  label: string;
  classes: string;
} {
  switch (state) {
    case "VETO":
      return {
        label: "VETO",
        classes: "border-red-500/70 bg-red-500/15 text-red-400",
      };
    case "COUNTER_BID":
      return {
        label: "COUNTER_BID",
        classes: "border-amber-500/70 bg-amber-500/15 text-amber-400",
      };
    case "HOLD":
      return {
        label: "HOLD",
        classes: "border-amber-500/70 bg-amber-500/15 text-amber-400",
      };
    case "DISPATCH":
      return {
        label: "APPROVED // DISPATCH",
        classes: "border-emerald-500/70 bg-emerald-500/15 text-emerald-400",
      };
    case "CLEAR":
      return {
        label: "APPROVED // CLEAR",
        classes: "border-emerald-500/70 bg-emerald-500/15 text-emerald-400",
      };
    case "REPORT":
      return {
        label: "REPORT",
        classes: "border-zinc-700 bg-zinc-900 text-zinc-200",
      };
  }
}

function assessFloodRisk(weather: WeatherSnapshot): {
  level: "SEVERE" | "MODERATE" | "LOW" | "UNKNOWN";
  classes: string;
  detail: string;
} {
  if (weather.source === "UNAVAILABLE") {
    return {
      level: "UNKNOWN",
      classes: "border-amber-500/60 bg-amber-500/10 text-amber-400",
      detail: "Open-Meteo link degraded — rely on operator corridor flags",
    };
  }
  const severeCodes = new Set([65, 67, 82, 95, 96, 99]);
  if (severeCodes.has(weather.weather_code) || weather.rain >= 5 || weather.precipitation >= 5) {
    return {
      level: "SEVERE",
      classes: "border-red-500/70 bg-red-500/15 text-red-400",
      detail: `WMO ${weather.weather_code} · ${weather.rain}mm rain — underpasses high risk`,
    };
  }
  if (weather.rain > 0 || weather.precipitation > 0 || weather.wind_speed_10m >= 25) {
    return {
      level: "MODERATE",
      classes: "border-amber-500/60 bg-amber-500/10 text-amber-400",
      detail: `${weather.rain}mm rain · ${weather.wind_speed_10m} km/h wind — watch low-lying roads`,
    };
  }
  return {
    level: "LOW",
    classes: "border-emerald-500/60 bg-emerald-500/10 text-emerald-400",
    detail: `Dry conditions (${weather.wind_speed_10m} km/h wind) — arterial bypasses clear`,
  };
}

export function AgentDispatchPanel({
  result,
  isLoading,
  errorMessage,
  runTimestamp,
  weather,
  activeLocality,
  routeTelemetry,
  dispatchHistory,
}: AgentDispatchPanelProps) {
  const [loadingTick, setLoadingTick] = useState(0);
  const [revealState, setRevealState] = useState<{
    key: string;
    count: number;
  }>({ key: "", count: 0 });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showDecodedBrief, setShowDecodedBrief] = useState(false);
  const [customPacketOverride, setCustomPacketOverride] = useState<{
    basePacket: string | null;
    value: string;
  } | null>(null);

  const resultKey = result
    ? `${result.decision.hubId}-${result.decision.smsPacket ?? "HOLD"}-${runTimestamp ?? ""}`
    : "";

  useEffect(() => {
    if (!isLoading) return;
    const interval = window.setInterval(() => {
      setLoadingTick((prev) => (prev < 4 ? prev + 1 : 4));
    }, 650);
    return () => {
      window.clearInterval(interval);
    };
  }, [isLoading]);

  useEffect(() => {
    if (!result || !resultKey) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const total = result.decision.auditTrail.length;
    if (prefersReducedMotion) {
      const immediate = window.setTimeout(() => {
        setRevealState({ key: resultKey, count: total });
      }, 0);
      return () => window.clearTimeout(immediate);
    }

    const timer = window.setInterval(() => {
      setRevealState((prev) => {
        const current = prev.key === resultKey ? prev.count : 1;
        if (current >= total) {
          window.clearInterval(timer);
          return { key: resultKey, count: total };
        }
        return { key: resultKey, count: current + 1 };
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [result, resultKey]);

  const loadingStep = isLoading ? Math.max(1, loadingTick) : 0;
  const visibleCount = result
    ? revealState.key === resultKey
      ? revealState.count
      : 1
    : 0;
  const smsPacket = result?.decision.smsPacket ?? null;
  const copied = copiedKey !== null && copiedKey === smsPacket;
  const customPacketInput =
    customPacketOverride && customPacketOverride.basePacket === smsPacket
      ? customPacketOverride.value
      : (smsPacket ?? "");
  const packetToDecode = customPacketInput.trim() || smsPacket || "";

  const decodedPreview = useMemo(() => {
    if (!packetToDecode) return null;
    try {
      return { ok: true as const, data: decodeDispatchSms(packetToDecode) };
    } catch (error) {
      return {
        ok: false as const,
        error:
          error instanceof Error
            ? error.message
            : "Invalid 160-char SMS packet",
      };
    }
  }, [packetToDecode]);

  const handleCopySms = async () => {
    if (!smsPacket) return;
    try {
      await navigator.clipboard.writeText(smsPacket);
      setCopiedKey(smsPacket);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const targetGeo = resolveLocalityGeo(result?.triage.locality ?? activeLocality);
  const floodRisk = assessFloodRisk(weather);

  return (
    <section
      aria-label="Adversarial Swarm and Offline SMS Dispatch"
      className="relative z-10 flex w-full flex-col border border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md lg:fixed lg:right-4 lg:top-16 lg:max-h-[calc(100vh-80px)] lg:w-[380px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/95 px-3 py-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-100">
            {result || isLoading ? "ADVERSARIAL SWARM & SMS" : "BLR HUB READINESS & SMS"}
          </h2>
        </div>

        {result ? (
          <span
            className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              result.decision.status === "DISPATCH"
                ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-400"
                : "border-amber-500/60 bg-amber-500/10 text-amber-400"
            }`}
          >
            {result.decision.status} · {result.mode}
          </span>
        ) : (
          <span className="border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-emerald-400">
            GRID ONLINE
          </span>
        )}
      </div>

      {/* Scrollable Middle Area */}
      <div
        aria-live="polite"
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3"
      >
        {errorMessage ? (
          <div
            role="alert"
            className="border border-red-500/70 bg-red-500/10 p-3 font-mono text-xs text-red-300"
          >
            <p className="font-semibold uppercase text-red-400">
              SWARM EXECUTION ERROR
            </p>
            <p className="mt-1 text-[11px] leading-relaxed">{errorMessage}</p>
          </div>
        ) : null}

        {isLoading ? (
          <div className="flex flex-col gap-2" role="status" aria-label="Swarm agents executing">
            {AGENT_PHASES.map((phase, index) => {
              const active = index + 1 <= loadingStep;
              return (
                <div
                  key={phase.agent}
                  className={`border px-3 py-2 font-mono text-xs transition-colors ${
                    active
                      ? "border-zinc-500 bg-zinc-900/90 text-zinc-100"
                      : "border-zinc-800/70 bg-[#09090B]/80 text-zinc-600"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{phase.agent}</span>
                    <span className="text-[10px] uppercase">
                      {active ? "EXECUTING" : "QUEUED"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-400">
                    {phase.statusText}
                  </p>
                </div>
              );
            })}
          </div>
        ) : result ? (
          <>
            {result.decision.auditTrail
              .slice(0, visibleCount)
              .map((message, index) => {
                const badge = stateBadgeStyle(message.state);
                return (
                  <article
                    key={`${message.agent}-${index}`}
                    className="border border-zinc-800 bg-[#09090B]/90 p-2.5 transition-opacity duration-150"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-zinc-800/80 pb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-zinc-500">
                          [{runTimestamp ?? "00:00:00"}]
                        </span>
                        <span className="font-mono text-xs font-semibold text-zinc-100">
                          {message.agent}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400">
                          {message.source}
                        </span>
                        <span
                          className={`border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                      {message.reason}
                    </p>
                  </article>
                );
              })}

            {/* Audit Trail + OSRM Route Telemetry */}
            <div className="border border-zinc-800 bg-[#09090B]/95 p-2.5 font-mono text-[10px]">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-1 text-zinc-400">
                <span className="inline-flex items-center gap-1 uppercase">
                  <ShieldCheck className="h-3 w-3 text-zinc-300" aria-hidden="true" />
                  DECISION AUDIT TRAIL
                </span>
                <span className="text-zinc-200">{result.decision.hubId}</span>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-zinc-300">
                <span>
                  PRIORITY: <strong className="text-white">{result.triage.priority}</strong>
                </span>
                <span>
                  INCIDENT: <strong className="text-white">{result.triage.incidentType}</strong>
                </span>
                <span>
                  VETOED:{" "}
                  <strong
                    className={
                      result.vetoes.length > 0 ? "text-red-400" : "text-zinc-300"
                    }
                  >
                    {result.vetoes.length > 0
                      ? result.vetoes.map((v) => v.routeId).join(", ")
                      : "NONE"}
                  </strong>
                </span>
                <span>
                  ASSIGNED:{" "}
                  <strong
                    className={
                      result.decision.status === "DISPATCH"
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }
                  >
                    {result.decision.status === "DISPATCH"
                      ? result.decision.routeId
                      : "HELD"}
                  </strong>
                </span>
                {routeTelemetry.detour ? (
                  <span className="col-span-2 text-zinc-400">
                    OSRM DETOUR:{" "}
                    <strong className="text-emerald-400">
                      {routeTelemetry.detour.distanceKm} KM · ~
                      {routeTelemetry.detour.durationMin} MIN ({routeTelemetry.detour.source})
                    </strong>
                  </span>
                ) : null}
              </div>
            </div>

            {dispatchHistory.length > 0 ? (
              <div className="border border-zinc-800 bg-[#09090B]/90 p-2.5 font-mono text-[10px]">
                <div className="mb-1.5 flex items-center justify-between border-b border-zinc-800 pb-1 text-zinc-400">
                  <span className="uppercase">DISPATCH QUEUE LOG</span>
                  <span className="text-zinc-200">{dispatchHistory.length} RUNS</span>
                </div>
                <div className="flex flex-col gap-1">
                  {dispatchHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 text-[10px]"
                    >
                      <span className="truncate text-zinc-300">
                        <span className="text-zinc-500">[{entry.timestamp}]</span>{" "}
                        <strong className="text-white">{entry.priority}</strong>{" "}
                        {entry.locality}
                      </span>
                      <span
                        className={`shrink-0 ${
                          entry.status === "DISPATCH"
                            ? "text-emerald-400"
                            : "text-amber-400"
                        }`}
                      >
                        {entry.status} ({entry.cargoSummary})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : (
          /* Live Bengaluru Relief Hub Readiness (Zero Dead Empty State) */
          <div className="flex flex-col gap-2.5">
            {/* Live Open-Meteo Flood Risk */}
            <div className="border border-zinc-800 bg-[#09090B]/95 p-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  <Activity className="h-3 w-3 text-zinc-300" aria-hidden="true" />
                  BLR FLOOD RISK LEVEL
                </span>
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${floodRisk.classes}`}
                >
                  {floodRisk.level}
                </span>
              </div>
              <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-zinc-400">
                {floodRisk.detail}
              </p>
            </div>

            {/* Active Target Telemetry */}
            <div className="flex items-center justify-between border border-zinc-800 bg-[#09090B]/90 px-2.5 py-2 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1.5 text-zinc-400">
                <MapPin className="h-3 w-3 text-amber-400" aria-hidden="true" />
                ACTIVE SECTOR:{" "}
                <strong className="text-zinc-100">
                  {targetGeo.name.toUpperCase()}
                </strong>
              </span>
              {routeTelemetry.detour ? (
                <span className="text-zinc-300">
                  BYPASS {routeTelemetry.detour.distanceKm} KM (~
                  {routeTelemetry.detour.durationMin}M)
                </span>
              ) : (
                <span className="text-zinc-500">
                  {targetGeo.target[0].toFixed(3)}°N {targetGeo.target[1].toFixed(3)}°E
                </span>
              )}
            </div>

            {/* Real Bengaluru Relief Hubs + Distances */}
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                BENGALURU RELIEF HUB READINESS
              </p>
              {BENGALURU_HUBS.map((hub) => {
                const distKm = haversineKm(hub.coords, targetGeo.target).toFixed(1);
                const isPrimary = hub.hubId === BENGALURU_HUB.hubId;
                return (
                  <div
                    key={hub.hubId}
                    className="border border-zinc-800 bg-[#09090B]/90 p-2 font-mono"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-semibold text-zinc-100">
                        {hub.name}
                      </span>
                      <span
                        className={`shrink-0 border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                          isPrimary
                            ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-400"
                            : "border-zinc-700 bg-zinc-950 text-zinc-400"
                        }`}
                      >
                        {hub.status}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-zinc-400">
                      <span>
                        {hub.hubId} · {hub.sector}
                      </span>
                      <span className="text-zinc-200">{distKm} KM</span>
                    </div>
                    {isPrimary ? (
                      <div className="mt-1.5 border-t border-zinc-800/80 pt-1 text-[10px] text-zinc-400">
                        STOCK:{" "}
                        <span className="text-zinc-200">
                          {BENGALURU_HUB.stock.insulinPacks} INS ·{" "}
                          {BENGALURU_HUB.stock.rescueBoats} BOAT ·{" "}
                          {BENGALURU_HUB.stock.foodCrates} FOOD
                        </span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Dedicated Offline 160-Char SMS Packet Terminal */}
      <div className="border-t border-zinc-800/80 bg-zinc-950/95 p-3">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <TerminalSquare
              className="h-3.5 w-3.5 text-emerald-400"
              aria-hidden="true"
            />
            <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-zinc-100">
              OFFLINE 160-CHAR SMS PACKET
            </h3>
          </div>

          <div className="flex items-center gap-1">
            <span
              className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                smsPacket
                  ? smsPacket.length <= 160
                    ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-400"
                    : "border-red-500/60 bg-red-500/10 text-red-400"
                  : "border-zinc-800 bg-[#09090B] text-zinc-500"
              }`}
            >
              {smsPacket ? `${smsPacket.length}/160` : "0/160"}
            </span>
            <button
              type="button"
              onClick={handleCopySms}
              disabled={!smsPacket}
              aria-label="Copy 160-character SMS packet"
              className="inline-flex items-center gap-1 border border-zinc-700 bg-[#09090B] px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-200 transition-colors hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40"
            >
              {copied ? (
                <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3 w-3" aria-hidden="true" />
              )}
              {copied ? "OK" : "COPY"}
            </button>
            <button
              type="button"
              onClick={() => setShowDecodedBrief((prev) => !prev)}
              aria-pressed={showDecodedBrief}
              aria-label="Toggle decoded offline driver brief preview"
              className={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                showDecodedBrief
                  ? "border-zinc-200 bg-zinc-100 font-semibold text-black"
                  : "border-zinc-700 bg-[#09090B] text-zinc-200 hover:border-zinc-500"
              }`}
            >
              <FileText className="h-3 w-3" aria-hidden="true" />
              {showDecodedBrief ? "RAW" : "DECODE"}
            </button>
          </div>
        </div>

        {!showDecodedBrief ? (
          <div
            aria-label="Compressed 160-character SMS output"
            className="min-h-[60px] break-all border border-zinc-800 bg-[#09090B] p-2 font-mono text-[11px] leading-relaxed text-emerald-400"
          >
            {smsPacket ? (
              smsPacket
            ) : (
              <span className="text-zinc-500">
                {result?.decision.status === "HOLD"
                  ? "[HOLD // NO SMS PACKET DISPATCHED — ALL ROUTES VETOED OR STOCK UNAVAILABLE]"
                  : "[READY // RUN SWARM TO GENERATE <=160-CHAR DRIVER SMS PACKET]"}
              </span>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 border border-zinc-800 bg-[#09090B] p-2">
            <label
              htmlFor="offline-sms-decoder-input"
              className="font-mono text-[9px] uppercase tracking-wider text-zinc-500"
            >
              DRIVER OFFLINE DECODER
            </label>
            <input
              id="offline-sms-decoder-input"
              type="text"
              value={customPacketInput}
              onChange={(event) =>
                setCustomPacketOverride({
                  basePacket: smsPacket,
                  value: event.target.value,
                })
              }
              placeholder="C1:..."
              aria-label="SMS packet input for offline decoding"
              className="w-full border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[10px] text-zinc-200 focus:border-zinc-500 focus:outline-none"
            />
            {decodedPreview ? (
              decodedPreview.ok ? (
                <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-emerald-300">
                  {decodedPreview.data.brief}
                </pre>
              ) : (
                <p className="font-mono text-[10px] text-red-400">
                  DECODE ERROR: {decodedPreview.error}
                </p>
              )
            ) : (
              <p className="font-mono text-[10px] text-zinc-500">
                NO PACKET TO DECODE.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
