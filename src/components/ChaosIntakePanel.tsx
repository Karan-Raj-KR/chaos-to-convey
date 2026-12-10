"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Camera,
  Mic,
  MicOff,
  Package,
  Radio,
  RotateCcw,
  Send,
  Trash2,
} from "lucide-react";
import {
  BENGALURU_HUB,
  FLOOD_PRESETS,
  type FloodPreset,
} from "@/lib/bengaluru-data";
import type { RouteReport, StockAllocation, Supplies } from "@/lib/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function subscribeNoop() {
  return () => {};
}

function useSpeechSupported(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => getSpeechRecognitionConstructor() !== null,
    () => false,
  );
}

const SPEECH_LANG_MAP: Record<"en" | "hinglish" | "kn", string> = {
  en: "en-IN",
  hinglish: "hi-IN",
  kn: "kn-IN",
};

interface ChaosIntakePanelProps {
  sosText: string;
  onSosTextChange: (value: string) => void;
  languageHint: "en" | "hinglish" | "kn";
  onLanguageHintChange: (value: "en" | "hinglish" | "kn") => void;
  routes: RouteReport[];
  onToggleRouteCondition: (routeId: string) => void;
  photoDataUrl: string | undefined;
  photoName: string | undefined;
  photoRouteId: string | undefined;
  onPhotoChange: (
    dataUrl: string | undefined,
    fileName: string | undefined,
    routeId?: string,
  ) => void;
  onPhotoRouteIdChange: (routeId: string) => void;
  activePresetId: string | null;
  onSelectPreset: (preset: FloodPreset) => void;
  onSubmit: () => void;
  onReset: () => void;
  isLoading: boolean;
  formError: string | null;
  currentStock: Supplies;
  allocation: StockAllocation | null;
  onRestockHub: () => void;
}

export function ChaosIntakePanel({
  sosText,
  onSosTextChange,
  languageHint,
  onLanguageHintChange,
  routes,
  onToggleRouteCondition,
  photoDataUrl,
  photoName,
  photoRouteId,
  onPhotoChange,
  onPhotoRouteIdChange,
  activePresetId,
  onSelectPreset,
  onSubmit,
  onReset,
  isLoading,
  formError,
  currentStock,
  allocation,
  onRestockHub,
}: ChaosIntakePanelProps) {
  const [isListening, setIsListening] = useState(false);
  const speechSupported = useSpeechSupported();
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sosTextRef = useRef(sosText);

  useEffect(() => {
    sosTextRef.current = sosText;
  }, [sosText]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setSpeechStatus("MIC STANDBY");
      return;
    }

    const SpeechCtor = getSpeechRecognitionConstructor();
    if (!SpeechCtor) {
      setSpeechStatus("WEB SPEECH UNAVAILABLE");
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = SPEECH_LANG_MAP[languageHint];
      const baseText = sosTextRef.current.trim();

      recognition.onresult = (event) => {
        let finalSegment = "";
        let interimSegment = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i];
          const transcript = item?.[0]?.transcript ?? "";
          if (item?.isFinal) {
            finalSegment += `${transcript} `;
          } else {
            interimSegment += transcript;
          }
        }
        const combined = [baseText, finalSegment.trim(), interimSegment.trim()]
          .filter(Boolean)
          .join(" ");
        onSosTextChange(combined);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        setSpeechStatus(`MIC ERR: ${event.error.toUpperCase()}`);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      setSpeechStatus(`LISTENING [${SPEECH_LANG_MAP[languageHint]}]`);
    } catch {
      setIsListening(false);
      setSpeechStatus("MIC ACCESS BLOCKED");
    }
  };

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("ONLY JPEG, PNG, OR WEBP SUPPORTED.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("IMAGE EXCEEDS 2 MIB LIMIT.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const defaultRouteId = photoRouteId ?? routes[0]?.id;
        onPhotoChange(reader.result, file.name, defaultRouteId);
      }
    };
    reader.onerror = () => {
      setPhotoError("FAILED TO READ IMAGE FILE.");
    };
    reader.readAsDataURL(file);
  };

  const remainingStock: Supplies = currentStock;
  const allocatedCargo: Supplies = allocation?.cargo ?? {
    insulinPacks: 0,
    rescueBoats: 0,
    foodCrates: 0,
  };
  const shortages: Supplies = allocation?.shortage ?? {
    insulinPacks: 0,
    rescueBoats: 0,
    foodCrates: 0,
  };

  const inventoryItems: Array<{
    key: keyof Supplies;
    code: string;
    label: string;
    total: number;
    remaining: number;
    allocated: number;
    shortage: number;
  }> = [
    {
      key: "insulinPacks",
      code: "INS",
      label: "INSULIN PACKS",
      total: BENGALURU_HUB.stock.insulinPacks,
      remaining: remainingStock.insulinPacks,
      allocated: allocatedCargo.insulinPacks,
      shortage: shortages.insulinPacks,
    },
    {
      key: "rescueBoats",
      code: "BOT",
      label: "RESCUE BOATS",
      total: BENGALURU_HUB.stock.rescueBoats,
      remaining: remainingStock.rescueBoats,
      allocated: allocatedCargo.rescueBoats,
      shortage: shortages.rescueBoats,
    },
    {
      key: "foodCrates",
      code: "FOD",
      label: "FOOD CRATES",
      total: BENGALURU_HUB.stock.foodCrates,
      remaining: remainingStock.foodCrates,
      allocated: allocatedCargo.foodCrates,
      shortage: shortages.foodCrates,
    },
  ];

  return (
    <section
      aria-label="Chaos Intake and Scarce Inventory"
      className="relative z-10 flex w-full flex-col border border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md lg:fixed lg:left-4 lg:top-16 lg:max-h-[calc(100vh-80px)] lg:w-[340px] lg:overflow-y-auto"
    >
      {/* Panel Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/95 px-3 py-2 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Radio className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-100">
            CHAOS INTAKE &amp; INVENTORY
          </h2>
        </div>
        <button
          type="button"
          onClick={onReset}
          disabled={isLoading}
          aria-label="Reset intake and warehouse view"
          className="inline-flex items-center gap-1 border border-zinc-800 bg-[#09090B] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40"
        >
          <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
          RESET
        </button>
      </div>

      {/* Body */}
      <div className="flex flex-col gap-3 p-3">
        {/* 3 Quick Presets — Clean Single-Line Titles */}
        <div>
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
            BENGALURU FLOOD SCENARIOS
          </p>
          <div className="flex flex-col gap-1.5">
            {FLOOD_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  disabled={isLoading}
                  aria-label={`Load preset: ${preset.label}`}
                  className={`flex w-full flex-col gap-0.5 border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50 ${
                    isSelected
                      ? "border-zinc-300 bg-zinc-900/90 text-white"
                      : "border-zinc-800 bg-[#09090B]/90 text-zinc-300 hover:border-zinc-600 hover:bg-zinc-900/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[11px] font-semibold text-zinc-100">
                      <span className="mr-1.5 text-zinc-500">{preset.code}</span>
                      {preset.label}
                    </span>
                    <span className="shrink-0 border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                      {preset.locality}
                    </span>
                  </div>
                  <span className="truncate font-mono text-[10px] text-zinc-400">
                    {preset.summary}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SOS Text + Language + Mic */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="sos-intake-textarea"
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400"
            >
              SOS SIGNAL (EN / HI / KN)
            </label>
            <div className="flex items-center gap-1" role="group" aria-label="SOS input language">
              {(["en", "hinglish", "kn"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onLanguageHintChange(lang)}
                  aria-pressed={languageHint === lang}
                  aria-label={`Set SOS language to ${lang === "en" ? "English" : lang === "hinglish" ? "Hinglish" : "Kannada"}`}
                  className={`border px-1.5 py-0.5 font-mono text-[10px] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    languageHint === lang
                      ? "border-zinc-300 bg-zinc-200 font-semibold text-black"
                      : "border-zinc-800 bg-[#09090B] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                  }`}
                >
                  {lang === "kn" ? "KN" : lang.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="border border-zinc-800 bg-[#09090B]/95 focus-within:border-zinc-400">
            <textarea
              id="sos-intake-textarea"
              aria-label="Emergency SOS text input in English, Hinglish, or Kannada"
              rows={3}
              value={sosText}
              onChange={(event) => onSosTextChange(event.target.value)}
              placeholder="Paste or dictate English, Hinglish, or Kannada SOS..."
              className="w-full resize-none bg-transparent px-2.5 py-2 font-mono text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
            />
            <div className="flex items-center justify-between border-t border-zinc-800/80 px-2 py-1.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={!speechSupported && !isListening}
                  aria-label={isListening ? "Stop voice dictation" : "Start live voice SOS dictation"}
                  title={
                    speechSupported
                      ? "Dictate SOS in English, Hinglish, or Kannada"
                      : "Web Speech API not supported in this browser"
                  }
                  className={`inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40 ${
                    isListening
                      ? "border-red-500 bg-red-500/15 text-red-400"
                      : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Mic className="h-3 w-3" aria-hidden="true" />
                  )}
                  {isListening ? "STOP MIC" : "VOICE SOS"}
                </button>
                {speechStatus ? (
                  <span className="font-mono text-[10px] text-zinc-400">
                    {speechStatus}
                  </span>
                ) : null}
              </div>
              <span className="font-mono text-[10px] text-zinc-500">
                {sosText.length}/2000
              </span>
            </div>
          </div>
        </div>

        {/* Road Hazard Photo + Operator Corridors */}
        <div className="flex flex-col gap-2 border border-zinc-800 bg-[#09090B]/90 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-400">
              HAZARD PHOTO (OPT)
            </span>
            <input
              ref={fileInputRef}
              id="hazard-photo-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              aria-label="Upload optional road hazard photo"
              className="sr-only"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Select road hazard photo file"
                className="inline-flex items-center gap-1 border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[10px] uppercase text-zinc-200 transition-colors hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-white"
              >
                <Camera className="h-3 w-3" aria-hidden="true" />
                {photoDataUrl ? "REPLACE" : "UPLOAD"}
              </button>
              {photoDataUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    onPhotoChange(undefined, undefined, undefined);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  aria-label="Remove attached road hazard photo"
                  className="border border-zinc-800 p-1 text-zinc-400 hover:border-red-500/70 hover:text-red-400 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {photoError ? (
            <p role="alert" className="font-mono text-[10px] text-red-400">
              {photoError}
            </p>
          ) : null}

          {photoDataUrl ? (
            <div className="flex items-center gap-2 border border-zinc-800 bg-zinc-950 p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoDataUrl}
                alt="Uploaded road hazard preview"
                className="h-10 w-12 shrink-0 border border-zinc-800 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-[10px] text-zinc-200">
                  {photoName ?? "hazard-photo"}
                </p>
                <label className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
                  <span>ROUTE:</span>
                  <select
                    value={photoRouteId ?? routes[0]?.id ?? ""}
                    onChange={(event) => onPhotoRouteIdChange(event.target.value)}
                    aria-label="Select route associated with hazard photo"
                    className="border border-zinc-700 bg-[#09090B] px-1 py-0.5 font-mono text-[10px] text-zinc-200 focus:outline-none"
                  >
                    {routes.map((route) => (
                      <option key={route.id} value={route.id}>
                        {route.id}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ) : null}

          <div className="border-t border-zinc-800/80 pt-2">
            <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-400">
              CORRIDORS (CLICK TO TOGGLE)
            </p>
            <div className="flex flex-col gap-1">
              {routes.map((route) => {
                const isHazardous = route.condition !== "CLEAR";
                return (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => onToggleRouteCondition(route.id)}
                    aria-label={`Toggle route ${route.id} condition, currently ${route.condition}`}
                    className="flex items-center justify-between gap-2 border border-zinc-800 bg-zinc-950 px-2 py-1 text-left transition-colors hover:border-zinc-600 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <span className="truncate font-mono text-[10px] text-zinc-300">
                      {route.directions}
                    </span>
                    <span
                      className={`shrink-0 border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                        isHazardous
                          ? "border-red-500/60 bg-red-500/10 text-red-400"
                          : "border-emerald-500/60 bg-emerald-500/10 text-emerald-400"
                      }`}
                    >
                      {route.condition}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Execute CTA */}
        {formError ? (
          <p
            role="alert"
            className="border border-red-500/60 bg-red-500/10 px-2.5 py-1.5 font-mono text-[11px] text-red-400"
          >
            {formError}
          </p>
        ) : null}

        <button
          type="button"
          onClick={onSubmit}
          disabled={isLoading}
          aria-label="Execute 4-agent adversarial swarm dispatch"
          className="inline-flex w-full items-center justify-center gap-2 border border-zinc-200 bg-zinc-100 px-3 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-black transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {isLoading ? "RUNNING 4-AGENT SWARM..." : "EXECUTE SWARM DISPATCH"}
        </button>

        {/* Live Scarce Inventory Tracker */}
        <div className="border border-zinc-800 bg-[#09090B]/95 p-2.5">
          <div className="mb-2 flex items-center justify-between border-b border-zinc-800 pb-1.5">
            <div className="flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
              <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-200">
                {BENGALURU_HUB.hubId} {"//"} VICTORIA EOC
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              {allocation &&
              (shortages.insulinPacks > 0 ||
                shortages.rescueBoats > 0 ||
                shortages.foodCrates > 0) ? (
                <span className="border border-amber-500/60 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-amber-400">
                  SCARCITY CAP
                </span>
              ) : null}
              <button
                type="button"
                onClick={onRestockHub}
                disabled={isLoading}
                aria-label="Restock Victoria EOC hub inventory to initial limits"
                className="border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40"
              >
                RESTOCK
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {inventoryItems.map((item) => {
              const pct = Math.round((item.remaining / item.total) * 100);
              const isDepleted = item.remaining === 0;
              const hasShortage = item.shortage > 0;
              return (
                <div key={item.key} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-zinc-300">
                      <span className="text-zinc-500">{item.code} </span>
                      {item.label}
                    </span>
                    <div className="flex items-center gap-2">
                      {hasShortage ? (
                        <span className="text-amber-400">-{item.shortage} SHORT</span>
                      ) : null}
                      {item.allocated > 0 ? (
                        <span className="text-emerald-400">{item.allocated} SENT</span>
                      ) : null}
                      <span
                        className={`font-semibold ${
                          isDepleted || hasShortage ? "text-amber-400" : "text-zinc-100"
                        }`}
                      >
                        {item.remaining}/{item.total}
                      </span>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${item.label} remaining stock`}
                    aria-valuenow={item.remaining}
                    aria-valuemin={0}
                    aria-valuemax={item.total}
                    className="h-1.5 w-full border border-zinc-800 bg-zinc-950"
                  >
                    <div
                      className={`h-full transition-all duration-200 ${
                        isDepleted || hasShortage ? "bg-amber-500" : "bg-zinc-200"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
