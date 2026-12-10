"use client";

import { CloudRain, Droplets, RefreshCw, ShieldAlert, Thermometer, Wind } from "lucide-react";
import type { SwarmApiResponse } from "@/lib/bengaluru-data";
import type { AgentMessage, WeatherSnapshot } from "@/lib/types";

interface TopTelemetryBarProps {
  weather: WeatherSnapshot;
  isWeatherLoading: boolean;
  onRefreshWeather: () => void;
  result: SwarmApiResponse | null;
  isLoading: boolean;
  demoMode: boolean;
}

const AGENTS: readonly {
  id: AgentMessage["agent"];
  shortLabel: string;
}[] = [
  { id: "TriageAgent", shortLabel: "TRIAGE" },
  { id: "HazardAgent", shortLabel: "HAZARD" },
  { id: "InventoryAgent", shortLabel: "INVENTORY" },
  { id: "DispatchAgent", shortLabel: "DISPATCH" },
];

function agentPillClass(
  state: AgentMessage["state"] | undefined,
  isLoading: boolean,
): string {
  if (isLoading) {
    return "border-zinc-500 bg-zinc-900 text-zinc-200";
  }
  switch (state) {
    case "VETO":
      return "border-red-500/70 bg-red-500/15 text-red-400";
    case "COUNTER_BID":
    case "HOLD":
      return "border-amber-500/70 bg-amber-500/15 text-amber-400";
    case "DISPATCH":
    case "CLEAR":
      return "border-emerald-500/70 bg-emerald-500/15 text-emerald-400";
    case "REPORT":
      return "border-zinc-500 bg-zinc-900 text-zinc-100";
    default:
      return "border-zinc-800 bg-[#09090B] text-zinc-400";
  }
}

export function TopTelemetryBar({
  weather,
  isWeatherLoading,
  onRefreshWeather,
  result,
  isLoading,
  demoMode,
}: TopTelemetryBarProps) {
  const isAvailable = weather.source !== "UNAVAILABLE";
  const isRainy = isAvailable && (weather.rain > 0 || weather.precipitation > 0);

  return (
    <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-950/85 px-3 py-2 backdrop-blur-md lg:fixed lg:inset-x-0 lg:top-0 lg:h-12 lg:px-4">
      {/* Left: Brand & Mode */}
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="inline-flex h-6 w-6 items-center justify-center border border-zinc-700 bg-[#09090B] text-zinc-100"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
        </span>
        <div className="flex items-center gap-2">
          <h1 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-white sm:text-sm">
            CHAOS-TO-CONVOY
          </h1>
          <span className="hidden border border-zinc-800 bg-[#09090B] px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400 sm:inline-block">
            BLR-EOC
          </span>
          {demoMode ? (
            <span className="border border-amber-500/60 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-amber-400">
              STAGE DEMO
            </span>
          ) : null}
        </div>
      </div>

      {/* Center: Live Open-Meteo Bengaluru Weather Telemetry */}
      <div
        aria-label="Live Bengaluru Open-Meteo weather telemetry"
        className="flex flex-wrap items-center gap-2 font-mono text-[10px]"
      >
        {isAvailable ? (
          <>
            <span className="inline-flex items-center gap-1 border border-zinc-800 bg-[#09090B] px-2 py-0.5 text-zinc-200">
              <Thermometer className="h-3 w-3 text-zinc-400" aria-hidden="true" />
              {typeof weather.temperature_2m === "number"
                ? `${weather.temperature_2m.toFixed(1)}°C`
                : "--°C"}
            </span>
            <span
              className={`inline-flex items-center gap-1 border px-2 py-0.5 ${
                isRainy
                  ? "border-red-500/60 bg-red-500/10 text-red-400"
                  : "border-zinc-800 bg-[#09090B] text-zinc-200"
              }`}
            >
              <CloudRain className="h-3 w-3" aria-hidden="true" />
              RAIN {weather.rain}MM
            </span>
            <span className="inline-flex items-center gap-1 border border-zinc-800 bg-[#09090B] px-2 py-0.5 text-zinc-200">
              <Wind className="h-3 w-3 text-zinc-400" aria-hidden="true" />
              {weather.wind_speed_10m} KM/H
            </span>
            <span className="hidden items-center gap-1 border border-zinc-800 bg-[#09090B] px-2 py-0.5 text-zinc-200 sm:inline-flex">
              <Droplets className="h-3 w-3 text-zinc-400" aria-hidden="true" />
              {typeof weather.relative_humidity_2m === "number"
                ? `${weather.relative_humidity_2m}% RH`
                : "--% RH"}
            </span>
            <span
              className={`border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                weather.source === "LIVE"
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-400"
                  : "border-amber-500/50 bg-amber-500/10 text-amber-400"
              }`}
            >
              OPEN-METEO {weather.source}
            </span>
          </>
        ) : (
          <span className="border border-amber-500/50 bg-amber-500/10 px-2 py-0.5 text-amber-400">
            OPEN-METEO UNAVAILABLE
          </span>
        )}
        <button
          type="button"
          onClick={onRefreshWeather}
          disabled={isWeatherLoading}
          aria-label="Refresh Open-Meteo Bengaluru weather"
          className="inline-flex items-center gap-1 border border-zinc-800 bg-[#09090B] px-1.5 py-0.5 text-[10px] text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40"
        >
          <RefreshCw
            className={`h-2.5 w-2.5 ${isWeatherLoading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          SYNC
        </button>
      </div>

      {/* Right: 4 Active Agent Status Pills */}
      <div
        aria-label="Swarm agent status indicators"
        className="hidden items-center gap-1.5 font-mono text-[9px] xl:flex"
      >
        {AGENTS.map((agent) => {
          const msg = result?.decision.auditTrail.find(
            (entry) => entry.agent === agent.id,
          );
          const label = isLoading
            ? `${agent.shortLabel}:RUN`
            : msg
              ? `${agent.shortLabel}:${msg.state}`
              : `${agent.shortLabel}:RDY`;
          return (
            <span
              key={agent.id}
              className={`border px-1.5 py-0.5 font-semibold uppercase ${agentPillClass(
                msg?.state,
                isLoading,
              )}`}
            >
              {label}
            </span>
          );
        })}
      </div>
    </header>
  );
}
