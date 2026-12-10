"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CloudRain, LogOut, RefreshCw, Wind } from "lucide-react";
import type { Incident, IncidentQueueSummary, OperatorAction } from "@/lib/incidents";
import type { WarehouseInventory, WeatherSnapshot } from "@/lib/types";
import { CoordinatorSignIn } from "./CoordinatorSignIn";
import { IncidentDetail } from "./IncidentDetail";
import { requestData } from "./client-request";

export function Coordinator({ exercise, demoOnly }: { exercise?: string; demoOnly: boolean }) {
  const [queue, setQueue] = useState<IncidentQueueSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Incident | null>(null);
  const [warehouse, setWarehouse] = useState<WarehouseInventory | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot>({ source: "UNAVAILABLE" });
  const [needsAuth, setNeedsAuth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const queueVersion = useRef(0);
  const detailVersion = useRef(0);

  const requireLogin = useCallback(() => {
    queueVersion.current++;
    detailVersion.current++;
    setNeedsAuth(true);
    setSelectedId(null);
    setQueue([]);
    setDetail(null);
    setWarehouse(null);
  }, []);

  const authHeaders = useMemo(
    () => (exercise ? { "X-Convoy-Exercise": exercise } : undefined),
    [exercise],
  );

  const loadWeather = useCallback(async () => {
    if (exercise || demoOnly) return;
    const res = await requestData<WeatherSnapshot>("/api/weather?city=chennai");
    if (res.ok) setWeather(res.data);
  }, [demoOnly, exercise]);

  const loadQueue = useCallback(async () => {
    const version = ++queueVersion.current;
    const res = await requestData<{
      queue: IncidentQueueSummary[];
      warehouse: WarehouseInventory;
    }>("/api/coordinator", { headers: authHeaders });

    if (version !== queueVersion.current) return;
    if (!res.ok) {
      if (res.status === 401 && !exercise) {
        requireLogin();
        return;
      }
      setError(res.error);
      return;
    }

    setNeedsAuth(false);
    setError(null);
    setQueue(res.data.queue);
    setWarehouse(res.data.warehouse);
    const rows = res.data.queue;
    setSelectedId((prev) => rows.some((row) => row.id === prev) ? prev : rows[0]?.id ?? null);
  }, [authHeaders, exercise, requireLogin]);

  const loadDetail = useCallback(
    async (id: string) => {
      const version = ++detailVersion.current;
      const res = await requestData<{
        incident: Incident;
        warehouse: WarehouseInventory;
      }>(`/api/coordinator?id=${encodeURIComponent(id)}`, {
        headers: authHeaders,
      });
      if (version !== detailVersion.current) return;
      if (res.ok) {
        setDetail(res.data.incident);
        setWarehouse(res.data.warehouse);
      } else if (res.status === 401 && !exercise) {
        requireLogin();
      } else {
        setError(res.error);
      }
    },
    [authHeaders, exercise, requireLogin],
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

  const handleLogout = async () => {
    setBusy(true);
    const res = await requestData("/api/coordinator/session", { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      setError("Sign-out failed. Check your connection and try again.");
      return;
    }
    requireLogin();
    setError(null);
  };

  const handleAction = async (operation: OperatorAction) => {
    if (!detail || detail.id !== selectedId) return;
    detailVersion.current++;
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

  if (needsAuth) {
    return <CoordinatorSignIn demoOnly={demoOnly} onAuthenticated={() => {
      setNeedsAuth(false);
      void loadQueue();
    }} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dce3ef] bg-white px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
            {exercise ? "Scoped Stage Exercise" : "Chennai Coordinator Console"}
          </h1>
          {weather.source !== "UNAVAILABLE" ? (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-800">
                <CloudRain className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                {typeof weather.temperature_2m === "number"
                  ? `${weather.temperature_2m.toFixed(1)}°C · `
                  : ""}
                {weather.rain} mm rain
              </span>
              {typeof weather.relative_humidity_2m === "number" ? (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-slate-700">
                  {weather.relative_humidity_2m}% RH
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-slate-700">
                <Wind className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                {weather.wind_speed_10m} km/h
              </span>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase text-emerald-800">
                Open-Meteo {weather.source}
              </span>
            </div>
          ) : (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-[11px] font-semibold text-amber-800">
              {exercise ? "Simulated Conditions" : "Open-Meteo Unavailable"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void loadWeather();
              void loadQueue();
              if (selectedId) void loadDetail(selectedId);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          {!exercise ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800"
        >
          {error}
        </p>
      ) : null}

      {busy ? (
        <p role="status" aria-live="polite" className="sr-only">
          Updating coordinator incident state.
        </p>
      ) : null}

      <div aria-busy={busy} className="grid grid-cols-1 gap-5 lg:grid-cols-[310px_1fr]">
        {/* Left: Incident Queue */}
        <aside
          aria-label="Incident queue"
          className="flex flex-col gap-2.5 rounded-2xl border border-[#dce3ef] bg-white p-4 shadow-xs"
        >
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">
            Incident Queue ({queue.length})
          </h2>
          {queue.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
              No citizen incidents submitted yet.
            </p>
          ) : (
            queue.map((row) => {
              const active = row.id === selectedId;
              return (
                <button
                  key={row.id}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => setSelectedId(row.id)}
                  className={`flex flex-col gap-1.5 rounded-2xl border p-3 text-left transition-all ${
                    active
                      ? "border-slate-900 bg-slate-900 text-white shadow-md"
                      : "border-slate-200/90 bg-slate-50/70 text-slate-900 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <strong className={active ? "text-white" : "text-slate-900"}>
                      {row.reference}
                    </strong>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        active
                          ? "bg-white/15 text-emerald-300"
                          : "border border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      {row.status}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between text-xs ${
                      active ? "text-slate-300" : "text-slate-600"
                    }`}
                  >
                    <span className="truncate">{row.location}</span>
                    {row.priority ? (
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          active ? "text-amber-300" : "text-amber-700"
                        }`}
                      >
                        {row.priority}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Right: Incident Detail */}
        <div>
          {detail && detail.id === selectedId && warehouse ? (
            <IncidentDetail
              key={`${detail.id}:${detail.revision}`}
              incident={detail}
              warehouse={warehouse}
              busy={busy}
              onAction={handleAction}
            />
          ) : (
            <div className="rounded-3xl border border-slate-200/90 bg-white/85 p-8 text-xs text-slate-500 shadow-sm">
              Select an incident from the queue to review location, road hazards,
              warehouse stock, and dispatch status.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
