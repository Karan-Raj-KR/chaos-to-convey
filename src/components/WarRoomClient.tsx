"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import {
  BENGALURU_HUB,
  DEFAULT_CUSTOM_ROUTES,
  FLOOD_PRESETS,
  type ConvoyHistoryEntry,
  type FloodPreset,
  type SwarmApiResponse,
} from "@/lib/bengaluru-data";
import type {
  RouteReport,
  Supplies,
  WarehouseInventory,
  WeatherSnapshot,
} from "@/lib/types";
import { AgentDispatchPanel } from "./AgentDispatchPanel";
import type { MapRouteTelemetry } from "./BengaluruMapCanvas";
import { ChaosIntakePanel } from "./ChaosIntakePanel";
import { TopTelemetryBar } from "./TopTelemetryBar";

const BengaluruMapCanvas = dynamic(() => import("./BengaluruMapCanvas"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      aria-label="Loading Bengaluru OpenStreetMap tactical canvas"
      className="flex h-full w-full items-center justify-center bg-[#09090B] font-mono text-xs uppercase tracking-widest text-zinc-500"
    >
      INITIALIZING BENGALURU OSM GRID...
    </div>
  ),
});

const CYCLE_ORDER: RouteReport["condition"][] = [
  "CLEAR",
  "FLOODED",
  "CLOSED",
  "UNKNOWN",
];

function inferActiveLocality(
  sosText: string,
  presetLocality: string | null,
): string | null {
  if (presetLocality) return presetLocality;
  const text = sosText.toLowerCase();
  if (text.includes("kengeri") || sosText.includes("ಕೆಂಗೇರಿ")) return "Kengeri";
  if (
    text.includes("mysore") ||
    text.includes("nayandahalli") ||
    sosText.includes("ಮೈಸೂರು")
  ) {
    return "Mysore Road";
  }
  if (
    text.includes("bellandur") ||
    sosText.includes("ಬೆಳ್ಳಂದೂರು") ||
    sosText.includes("ಬೆಲ್ಲಂದೂರು")
  ) {
    return "Bellandur";
  }
  if (text.includes("koramangala") || sosText.includes("ಕೋರಮಂಗಲ")) {
    return "Koramangala";
  }
  if (text.includes("silk board") || sosText.includes("ಸಿಲ್ಕ್")) {
    return "Silk Board";
  }
  if (text.includes("whitefield") || sosText.includes("ವೈಟ್")) {
    return "Whitefield";
  }
  if (text.includes("yelahanka") || sosText.includes("ಯಲಹಂಕ")) {
    return "Yelahanka";
  }
  if (text.includes("hebbal") || sosText.includes("ಹೆಬ್ಬಾಳ")) {
    return "Hebbal";
  }
  if (text.includes("indiranagar") || sosText.includes("ಇಂದಿರಾನಗರ")) {
    return "Indiranagar";
  }
  return null;
}

function formatClockTime(date: Date): string {
  return date.toTimeString().slice(0, 8);
}

export function WarRoomClient({
  initialDemoMode = false,
}: {
  initialDemoMode?: boolean;
}) {
  const initialPreset = FLOOD_PRESETS[0]!;
  const [sosText, setSosText] = useState(initialPreset.intake.sosText);
  const [languageHint, setLanguageHint] = useState<"en" | "hinglish" | "kn">(
    initialPreset.intake.languageHint ?? "en",
  );
  const [routes, setRoutes] = useState<RouteReport[]>(
    initialPreset.intake.routes,
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialPreset.id,
  );
  const [activePresetLocality, setActivePresetLocality] = useState<string | null>(
    initialPreset.locality,
  );
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined,
  );
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);
  const [photoRouteId, setPhotoRouteId] = useState<string | undefined>(
    undefined,
  );

  const [weather, setWeather] = useState<WeatherSnapshot>({
    source: "UNAVAILABLE",
  });
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);

  const [currentStock, setCurrentStock] = useState<Supplies>({
    ...BENGALURU_HUB.stock,
  });
  const [result, setResult] = useState<SwarmApiResponse | null>(null);
  const [dispatchHistory, setDispatchHistory] = useState<ConvoyHistoryEntry[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [runTimestamp, setRunTimestamp] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(initialDemoMode);
  const [routeTelemetry, setRouteTelemetry] = useState<MapRouteTelemetry>({
    detour: null,
    vetoed: null,
  });

  const refreshWeather = useCallback(async () => {
    setIsWeatherLoading(true);
    try {
      const response = await fetch("/api/weather", {
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
      });
      if (response.ok) {
        const data = (await response.json()) as WeatherSnapshot;
        setWeather(data);
      }
    } catch {
      setWeather({ source: "UNAVAILABLE" });
    } finally {
      setIsWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/weather", {
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    })
      .then((res) => (res.ok ? (res.json() as Promise<WeatherSnapshot>) : null))
      .then((data) => {
        if (active && data) setWeather(data);
      })
      .catch(() => {
        if (active) setWeather({ source: "UNAVAILABLE" });
      });

    fetch("/api/warehouse", {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    })
      .then((res) => (res.ok ? (res.json() as Promise<WarehouseInventory>) : null))
      .then((data) => {
        if (active && data) setCurrentStock(data.stock);
      })
      .catch(() => {
        // Keep current local snapshot if offline
      });

    return () => {
      active = false;
    };
  }, []);

  // Hidden Stage Demo Mode shortcut (Cmd/Ctrl+Shift+D)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "d"
      ) {
        event.preventDefault();
        setDemoMode((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSelectPreset = (preset: FloodPreset) => {
    setActivePresetId(preset.id);
    setActivePresetLocality(preset.locality);
    setSosText(preset.intake.sosText);
    setLanguageHint(preset.intake.languageHint ?? "en");
    setRoutes(preset.intake.routes.map((route) => ({ ...route })));
    setFormError(null);
    setApiError(null);
    if (photoDataUrl) {
      setPhotoRouteId(preset.intake.routes[0]?.id);
    }
  };

  const handleSosChange = (value: string) => {
    setSosText(value);
    setActivePresetId(null);
    setActivePresetLocality(null);
    setFormError(null);
  };

  const handleToggleRouteCondition = (routeId: string) => {
    setRoutes((prev) =>
      prev.map((route) => {
        if (route.id !== routeId) return route;
        const currentIndex = CYCLE_ORDER.indexOf(route.condition);
        const nextCondition =
          CYCLE_ORDER[(currentIndex + 1) % CYCLE_ORDER.length] ?? "CLEAR";
        return { ...route, condition: nextCondition };
      }),
    );
  };

  const handlePhotoChange = (
    dataUrl: string | undefined,
    fileName: string | undefined,
    routeId?: string,
  ) => {
    setPhotoDataUrl(dataUrl);
    setPhotoName(fileName);
    setPhotoRouteId(dataUrl ? routeId ?? routes[0]?.id : undefined);
  };

  const handleRestockHub = async () => {
    try {
      const response = await fetch("/api/warehouse", {
        method: "POST",
        signal: AbortSignal.timeout(3000),
      });
      if (response.ok) {
        const data = (await response.json()) as WarehouseInventory;
        setCurrentStock(data.stock);
        return;
      }
    } catch {
      // Fallback to local reset
    }
    setCurrentStock({ ...BENGALURU_HUB.stock });
  };

  const handleReset = () => {
    setSosText("");
    setActivePresetId(null);
    setActivePresetLocality(null);
    setRoutes(DEFAULT_CUSTOM_ROUTES.map((route) => ({ ...route })));
    setPhotoDataUrl(undefined);
    setPhotoName(undefined);
    setPhotoRouteId(undefined);
    setResult(null);
    setDispatchHistory([]);
    setFormError(null);
    setApiError(null);
    setRunTimestamp(null);
    void handleRestockHub();
  };

  const handleSubmit = async () => {
    const trimmed = sosText.trim();
    if (!trimmed) {
      setFormError("ENTER AN SOS MESSAGE OR SELECT A PRESET BEFORE DISPATCH.");
      return;
    }

    setFormError(null);
    setApiError(null);
    setIsLoading(true);

    try {
      const endpoint = demoMode ? "/api/swarm?demo=1" : "/api/swarm";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(45000),
        body: JSON.stringify({
          sosText: trimmed,
          languageHint,
          routes,
          ...(photoDataUrl ? { photoDataUrl } : {}),
          ...(photoDataUrl && photoRouteId ? { photoRouteId } : {}),
        }),
      });

      const data = (await response.json()) as SwarmApiResponse & {
        error?: string;
        issues?: Array<{ message: string }>;
      };

      if (!response.ok) {
        const detail = data.issues?.[0]?.message;
        setApiError(
          [data.error ?? `HTTP ${response.status}`, detail]
            .filter(Boolean)
            .join(" — "),
        );
        return;
      }

      const ts = formatClockTime(new Date());
      setResult(data);
      setWeather(data.weather);
      setCurrentStock(data.allocation.remaining);
      setRunTimestamp(ts);

      const cargo = data.allocation.cargo;
      const cargoSummary =
        data.decision.status === "DISPATCH"
          ? `${cargo.insulinPacks}I/${cargo.rescueBoats}B/${cargo.foodCrates}F`
          : "0 SENT";
      setDispatchHistory((prev) =>
        [
          {
            id: `${ts}-${prev.length + 1}`,
            timestamp: ts,
            locality: data.triage.locality ?? "Unknown",
            priority: data.triage.priority,
            status: data.decision.status,
            routeId:
              data.decision.status === "DISPATCH"
                ? data.decision.routeId
                : null,
            cargoSummary,
          },
          ...prev,
        ].slice(0, 4),
      );
    } catch (error) {
      setApiError(
        error instanceof Error
          ? `NETWORK / TIMEOUT: ${error.message}`
          : "FAILED TO REACH /api/swarm",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const activeLocality = inferActiveLocality(sosText, activePresetLocality);

  return (
    <div className="relative min-h-screen w-full bg-[#09090B] text-zinc-100 lg:h-screen lg:overflow-hidden">
      {/* Slim Floating Top Telemetry Bar */}
      <TopTelemetryBar
        weather={weather}
        isWeatherLoading={isWeatherLoading}
        onRefreshWeather={refreshWeather}
        result={result}
        isLoading={isLoading}
        demoMode={demoMode}
      />

      {/* Full-Bleed Bengaluru Tactical Map Background */}
      <main className="flex flex-col gap-3 p-2 lg:block lg:p-0">
        <div
          aria-label="Full-bleed Bengaluru tactical map"
          className="order-2 relative h-[380px] w-full border border-zinc-800 lg:fixed lg:inset-0 lg:z-0 lg:order-none lg:h-auto lg:border-0"
        >
          <BengaluruMapCanvas
            activeLocality={activeLocality}
            routes={routes}
            result={result}
            onRouteTelemetry={setRouteTelemetry}
          />
        </div>

        {/* Floating Left Panel: Chaos Intake & Inventory */}
        <div className="order-1 lg:order-none">
          <ChaosIntakePanel
            sosText={sosText}
            onSosTextChange={handleSosChange}
            languageHint={languageHint}
            onLanguageHintChange={setLanguageHint}
            routes={routes}
            onToggleRouteCondition={handleToggleRouteCondition}
            photoDataUrl={photoDataUrl}
            photoName={photoName}
            photoRouteId={photoRouteId}
            onPhotoChange={handlePhotoChange}
            onPhotoRouteIdChange={setPhotoRouteId}
            activePresetId={activePresetId}
            onSelectPreset={handleSelectPreset}
            onSubmit={handleSubmit}
            onReset={handleReset}
            isLoading={isLoading}
            formError={formError}
            currentStock={currentStock}
            allocation={result?.allocation ?? null}
            onRestockHub={handleRestockHub}
          />
        </div>

        {/* Floating Right Panel: Readiness / Adversarial Swarm & SMS */}
        <div className="order-3 lg:order-none">
          <AgentDispatchPanel
            result={result}
            isLoading={isLoading}
            errorMessage={apiError}
            runTimestamp={runTimestamp}
            weather={weather}
            activeLocality={activeLocality}
            routeTelemetry={routeTelemetry}
            dispatchHistory={dispatchHistory}
          />
        </div>
      </main>
    </div>
  );
}
