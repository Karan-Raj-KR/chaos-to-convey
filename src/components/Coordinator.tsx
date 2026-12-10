"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CloudRain, KeyRound, LogOut, Play, RefreshCw, ShieldCheck, Wind } from "lucide-react";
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
    if (exercise) return;
    const res = await requestData<WeatherSnapshot>("/api/weather?city=chennai");
    if (res.ok) setWeather(res.data);
  }, [exercise]);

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
      <div className="mx-auto grid max-w-4xl grid-cols-1 gap-5 md:grid-cols-2">
        <section
          aria-labelledby="coord-demo-heading"
          className="flex flex-col justify-between gap-5 rounded-2xl border border-[#dce3ef] bg-white p-6 shadow-xs"
        >
          <div>
            <div className="flex items-center gap-3">
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#473daf] text-white"
                aria-hidden="true"
              >
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h1 id="coord-demo-heading" className="text-lg font-bold tracking-tight text-slate-900">
                  Stage Demo Swarm Console
                </h1>
                <p className="font-mono text-[11px] font-medium text-[#473daf]">
                  No access key required
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Launch an isolated Chennai Velachery flood exercise. Inspect live
              triage, road veto enforcement, partial stock reservation, the Chennai map, and
              the 160-char offline driver SMS packet.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-[11px]">
              <div className="rounded-xl border border-[#dce3ef] bg-[#f8faff] p-2.5 text-center">
                <span className="block text-[10px] text-slate-500">Intake</span>
                <strong className="text-slate-900">Tamil SOS</strong>
              </div>
              <div className="rounded-xl border border-[#dce3ef] bg-[#f8faff] p-2.5 text-center">
                <span className="block text-[10px] text-slate-500">Swarm</span>
                <strong className="text-[#473daf]">4 Agents</strong>
              </div>
              <div className="rounded-xl border border-[#dce3ef] bg-[#f8faff] p-2.5 text-center">
                <span className="block text-[10px] text-slate-500">Offline</span>
                <strong className="text-emerald-700">CRC SMS</strong>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLaunchDemoConsole()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#473daf] px-5 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#382f92] disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-white" aria-hidden="true" />
            {busy ? "Creating Isolated Exercise..." : "Launch Stage Demo Console"}
          </button>
        </section>

        <section
          aria-labelledby="coord-login-heading"
          className="flex flex-col justify-between rounded-2xl border border-[#dce3ef] bg-white p-6 shadow-xs"
        >
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#24254a] text-white">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 id="coord-login-heading" className="text-base font-bold tracking-tight text-slate-900">
                Live Coordinator Sign-In
              </h2>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Authorized responders enter the server-configured `COORDINATOR_ACCESS_KEY`
              to review live public citizen reports and commit Guindy hub inventory.
            </p>
          </div>
          <form onSubmit={handleLogin} className="mt-4 flex flex-col gap-3">
            <input
              type="password"
              aria-label="Coordinator access key"
              value={accessKey}
              onChange={(e) => setAccessKey(e.target.value)}
              placeholder="Coordinator access key"
              className="rounded-xl border border-[#dce3ef] bg-[#f8faff] px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-600 focus:border-[#473daf] focus:bg-white focus:outline-none"
            />
            {error ? (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy || !accessKey.trim()}
              className="rounded-xl bg-[#24254a] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              {busy ? "Verifying..." : "Unlock Live Console"}
            </button>
          </form>
        </section>
      </div>
    );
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
          {detail && warehouse ? (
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
