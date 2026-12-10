"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CloudRain, KeyRound, LogOut, Play, RefreshCw, Wind } from "lucide-react";
import type { Incident, IncidentStatus, OperatorAction } from "@/lib/incidents";
import type { WarehouseInventory, WeatherSnapshot } from "@/lib/types";
import { IncidentDetail } from "./IncidentDetail";
import { requestData } from "./client-request";

interface QueueRow {
  id: string;
  status: IncidentStatus;
  created: string;
  reference: string;
  location: string;
  priority: string | null;
}

export function Coordinator({ exercise }: { exercise?: string }) {
  const router = useRouter();
  const [queue, setQueue] = useState<QueueRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Incident | null>(null);
  const [warehouse, setWarehouse] = useState<WarehouseInventory | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot>({ source: "UNAVAILABLE" });
  const [needsAuth, setNeedsAuth] = useState(false);
  const [accessKey, setAccessKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const authHeaders = useMemo(
    () => (exercise ? { "X-Convoy-Exercise": exercise } : undefined),
    [exercise],
  );

  const loadWeather = useCallback(async () => {
    const res = await requestData<WeatherSnapshot>("/api/weather?city=chennai");
    if (res.ok) setWeather(res.data);
  }, []);

  const loadQueue = useCallback(async () => {
    const res = await requestData<{
      queue: QueueRow[];
      warehouse: WarehouseInventory;
    }>("/api/coordinator", { headers: authHeaders });

    if (!res.ok) {
      if (res.status === 401 && !exercise) {
        setNeedsAuth(true);
        return;
      }
      setError(res.error);
      return;
    }

    setNeedsAuth(false);
    setError(null);
    setQueue(res.data.queue);
    setWarehouse(res.data.warehouse);
    if (res.data.queue[0]) {
      setSelectedId((prev) => prev ?? res.data.queue[0]!.id);
    }
  }, [authHeaders, exercise]);

  const loadDetail = useCallback(
    async (id: string) => {
      const res = await requestData<{
        incident: Incident;
        warehouse: WarehouseInventory;
      }>(`/api/coordinator?id=${encodeURIComponent(id)}`, {
        headers: authHeaders,
      });
      if (res.ok) {
        setDetail(res.data.incident);
        setWarehouse(res.data.warehouse);
      } else {
        setError(res.error);
      }
    },
    [authHeaders],
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadWeather();
      void loadQueue();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadWeather, loadQueue]);

  useEffect(() => {
    if (!selectedId) return;
    const t = window.setTimeout(() => {
      void loadDetail(selectedId);
    }, 0);
    return () => window.clearTimeout(t);
  }, [selectedId, loadDetail]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await requestData<{ authenticated: boolean }>("/api/coordinator/session", {
      method: "POST",
      body: { key: accessKey },
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setAccessKey("");
    setNeedsAuth(false);
    await loadQueue();
  };

  const handleLogout = async () => {
    await requestData("/api/coordinator/session", { method: "DELETE" });
    setNeedsAuth(true);
    setQueue([]);
    setDetail(null);
  };

  const handleAction = async (operation: OperatorAction) => {
    if (!detail) return;
    setBusy(true);
    setError(null);
    const res = await requestData<{
      incident: Incident;
      warehouse: WarehouseInventory;
    }>("/api/coordinator", {
      method: "POST",
      headers: authHeaders,
      body: { id: detail.id, operation },
      timeoutMs: 45000,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      await loadDetail(detail.id);
      return;
    }
    setDetail(res.data.incident);
    setWarehouse(res.data.warehouse);
    await loadQueue();
  };

  const handleLaunchDemoConsole = async () => {
    setBusy(true);
    setError(null);
    const res = await requestData<{ demoAccess: string | null }>("/api/incidents", {
      method: "POST",
      body: { demo: true },
    });
    setBusy(false);
    if (!res.ok || !res.data.demoAccess) {
      setError(res.ok ? "Demo exercise capability missing." : res.error);
      return;
    }
    router.push(`/coordinator?exercise=${encodeURIComponent(res.data.demoAccess)}`);
  };

  if (needsAuth) {
    return (
      <section
        aria-labelledby="coord-login-heading"
        className="mx-auto max-w-md border border-zinc-800 bg-zinc-950 p-6"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-zinc-200" aria-hidden="true" />
          <h1 id="coord-login-heading" className="font-mono text-sm font-bold uppercase text-white">
            Coordinator Sign-In
          </h1>
        </div>
        <p className="mt-2 text-xs text-zinc-300">
          Enter the server-configured `COORDINATOR_ACCESS_KEY` to access live Chennai
          citizen reports and reserve Guindy relief hub stock.
        </p>
        <form onSubmit={handleLogin} className="mt-4 flex flex-col gap-3">
          <input
            type="password"
            aria-label="Coordinator access key"
            value={accessKey}
            onChange={(e) => setAccessKey(e.target.value)}
            placeholder="Coordinator access key"
            className="border border-zinc-800 bg-[#09090B] px-3 py-2 font-mono text-xs text-white focus:border-zinc-400 focus:outline-none"
          />
          {error ? (
            <p role="alert" className="font-mono text-xs text-red-400">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy || !accessKey.trim()}
            className="border border-zinc-100 bg-zinc-100 px-3 py-2 font-mono text-xs font-bold uppercase text-black hover:bg-white disabled:opacity-50"
          >
            {busy ? "VERIFYING..." : "UNLOCK CONSOLE"}
          </button>
        </form>

        <div className="mt-4 border-t border-zinc-800 pt-4">
          <p className="font-mono text-[10px] uppercase text-zinc-400">
            NO ACCESS KEY? TRY ISOLATED STAGE EXERCISE
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLaunchDemoConsole()}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 border border-amber-500/70 bg-amber-500/10 px-3 py-2 font-mono text-xs font-semibold uppercase text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            LAUNCH ISOLATED STAGE DEMO CONSOLE
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-bold uppercase text-white">
            {exercise ? "Scoped Stage Exercise" : "Chennai Coordinator Console"}
          </h1>
          {weather.source !== "UNAVAILABLE" ? (
            <>
              <span className="inline-flex items-center gap-1 border border-zinc-800 bg-[#09090B] px-2 py-0.5 text-zinc-200">
                <CloudRain className="h-3 w-3" aria-hidden="true" />
                {typeof weather.temperature_2m === "number"
                  ? `${weather.temperature_2m.toFixed(1)}°C · `
                  : ""}
                RAIN {weather.rain}MM
              </span>
              <span className="inline-flex items-center gap-1 border border-zinc-800 bg-[#09090B] px-2 py-0.5 text-zinc-200">
                <Wind className="h-3 w-3" aria-hidden="true" />
                {weather.wind_speed_10m} KM/H
              </span>
              <span className="border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300">
                OPEN-METEO {weather.source}
              </span>
            </>
          ) : (
            <span className="border border-amber-500/50 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
              OPEN-METEO UNAVAILABLE
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadWeather();
              void loadQueue();
              if (selectedId) void loadDetail(selectedId);
            }}
            className="inline-flex items-center gap-1 border border-zinc-800 bg-[#09090B] px-2 py-1 text-[10px] uppercase text-zinc-300 hover:border-zinc-600"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            REFRESH
          </button>
          {!exercise ? (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1 border border-zinc-800 bg-[#09090B] px-2 py-1 text-[10px] uppercase text-zinc-300 hover:border-red-500/70 hover:text-red-300"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              SIGN OUT
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="border border-red-500/70 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-300"
        >
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
        {/* Left: Incident Queue */}
        <aside
          aria-label="Incident queue"
          className="flex flex-col gap-2 border border-zinc-800 bg-zinc-950 p-3"
        >
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Incident Queue ({queue.length})
          </h2>
          {queue.length === 0 ? (
            <p className="font-mono text-xs text-zinc-400">
              No citizen incidents submitted yet.
            </p>
          ) : (
            queue.map((row) => {
              const active = row.id === selectedId;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setSelectedId(row.id)}
                  className={`flex flex-col gap-1 border p-2.5 text-left font-mono transition-colors ${
                    active
                      ? "border-zinc-200 bg-zinc-900"
                      : "border-zinc-800 bg-[#09090B] hover:border-zinc-600"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <strong className="text-white">{row.reference}</strong>
                    <span className="border border-zinc-700 px-1.5 py-0.5 text-[9px] uppercase text-zinc-200">
                      {row.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-zinc-400">
                    <span className="truncate">{row.location}</span>
                    {row.priority ? (
                      <span className="text-amber-300">{row.priority}</span>
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Right: Incident Detail */}
        <div>
          {detail && warehouse ? (
            <IncidentDetail
              key={`${detail.id}:${detail.revision}`}
              incident={detail}
              warehouse={warehouse}
              busy={busy}
              onAction={handleAction}
            />
          ) : (
            <div className="border border-zinc-800 bg-zinc-950 p-6 font-mono text-xs text-zinc-400">
              Select an incident from the queue to review location, road hazards,
              warehouse stock, and dispatch status.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
