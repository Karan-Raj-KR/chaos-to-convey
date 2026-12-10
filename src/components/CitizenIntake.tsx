"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink, MapPin, Play, Send } from "lucide-react";
import { CHENNAI_LOCALITIES, exercise } from "@/lib/chennai";
import { VoiceIntakeControls } from "./VoiceIntakeControls";
import { requestData } from "./client-request";

interface Receipt {
  reference: string;
  tracking: string;
  demoAccess: string | null;
  demo: boolean;
}

export function CitizenIntake({ demo = false }: { demo?: boolean }) {
  const [sosText, setSosText] = useState(demo ? exercise.sosText : "");
  const [languageHint, setLanguageHint] = useState<"ta" | "en" | "tanglish">(
    demo ? "ta" : "en",
  );
  const [landmark, setLandmark] = useState(demo ? exercise.landmark : "");
  const [pinLat, setPinLat] = useState(demo ? String(exercise.pin.lat) : "");
  const [pinLng, setPinLng] = useState(demo ? String(exercise.pin.lng) : "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Browser geolocation unavailable. Enter a landmark instead.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPinLat(pos.coords.latitude.toFixed(4));
        setPinLng(pos.coords.longitude.toFixed(4));
        setError(null);
      },
      () => {
        setError("Location permission skipped — landmark alone is enough.");
      },
      { timeout: 5000 },
    );
  };

  const submitHelp = async (asDemoExercise: boolean) => {
    setError(null);
    setSubmitting(true);
    try {
      let body: unknown;
      if (asDemoExercise) {
        body = { demo: true };
      } else {
        const latNum = pinLat.trim() ? Number(pinLat.trim()) : null;
        const lngNum = pinLng.trim() ? Number(pinLng.trim()) : null;
        const hasBothCoords =
          latNum !== null &&
          lngNum !== null &&
          Number.isFinite(latNum) &&
          Number.isFinite(lngNum);
        body = {
          sosText: sosText.trim(),
          languageHint,
          ...(landmark.trim() ? { landmark: landmark.trim() } : {}),
          pin: hasBothCoords ? { lat: latNum, lng: lngNum } : null,
        };
      }

      const res = await requestData<Receipt>("/api/incidents", {
        method: "POST",
        body,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setReceipt(res.data);
      setCopiedTracking(false);
    } finally {
      setSubmitting(false);
    }
  };

  const trackingUrl =
    receipt && typeof window !== "undefined"
      ? `${window.location.origin}/track/${receipt.tracking}`
      : receipt
        ? `/track/${receipt.tracking}`
        : "";

  const copyTrackingLink = async () => {
    if (!trackingUrl) return;
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopiedTracking(true);
      window.setTimeout(() => setCopiedTracking(false), 1800);
    } catch {
      setCopiedTracking(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Guided Entry & Quick Cards for Citizens, Judges & Evaluators */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => void submitHelp(true)}
          disabled={submitting}
          aria-label="Run Stage Demo Velachery Tamil exercise"
          className="group flex items-center justify-between rounded-3xl border border-amber-200/90 bg-gradient-to-br from-amber-50 via-white to-orange-50/80 p-4 text-left shadow-[0_12px_28px_-14px_rgba(245,158,11,0.28)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:opacity-50"
        >
          <div className="min-w-0 pr-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800">
              <Play className="h-3 w-3 fill-amber-600 text-amber-700" aria-hidden="true" />
              1-Click Guided Demo
            </span>
            <strong className="mt-1 block text-sm font-bold text-slate-900">
              Launch Velachery Exercise
            </strong>
            <span className="mt-0.5 block text-xs text-slate-600">
              Tamil SOS, road veto &amp; partial stock
            </span>
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white shadow-sm transition-transform group-hover:scale-105">
            <Play className="h-4 w-4 fill-white" aria-hidden="true" />
          </span>
        </button>

        <Link
          href="/coordinator"
          className="group flex items-center justify-between rounded-3xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50 via-white to-sky-50/80 p-4 shadow-[0_12px_28px_-14px_rgba(99,102,241,0.25)] transition-transform hover:-translate-y-0.5"
        >
          <div className="min-w-0 pr-3">
            <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-indigo-700">
              4-Agent Swarm Console
            </span>
            <strong className="mt-1 block text-sm font-bold text-slate-900">
              Open Coordinator Desk
            </strong>
            <span className="mt-0.5 block text-xs text-slate-600">
              Live map, vetoes &amp; instant demo launch
            </span>
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm transition-transform group-hover:scale-105">
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>

        <Link
          href="/driver"
          className="group flex items-center justify-between rounded-3xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50 via-white to-teal-50/80 p-4 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.25)] transition-transform hover:-translate-y-0.5"
        >
          <div className="min-w-0 pr-3">
            <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Zero-Data Field Brief
            </span>
            <strong className="mt-1 block text-sm font-bold text-slate-900">
              Offline Driver Decoder
            </strong>
            <span className="mt-0.5 block text-xs text-slate-600">
              Verify 160-char GSM-7 CRC-16 SMS
            </span>
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-transform group-hover:scale-105">
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <section
        aria-labelledby="request-help-heading"
        className="rounded-3xl border border-white/90 bg-white/85 p-6 shadow-[0_20px_50px_-18px_rgba(15,23,42,0.1)] backdrop-blur-md sm:p-7"
      >
        <div className="flex flex-wrap items-center gap-3.5 border-b border-slate-200/80 pb-4">
          <div className="convoy-orb h-11 w-11 shrink-0 rounded-full" aria-hidden="true" />
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-700">
              Chennai Flood Dispatch Intake
            </p>
            <h1
              id="request-help-heading"
              className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900"
            >
              How can we help right now?
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          Describe your flood emergency in Tamil, English, or Tanglish. Your request saves
          immediately with a private tracking link—no login or location permission needed.
        </p>

        <div className="mt-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="citizen-sos-input"
              className="text-xs font-semibold tracking-tight text-slate-800"
            >
              What happened &amp; what supplies are needed?
            </label>
            <div
              className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100/80 p-0.5"
              role="group"
              aria-label="SOS language"
            >
              {(
                [
                  { id: "ta", label: "தமிழ் / TA" },
                  { id: "en", label: "EN" },
                  { id: "tanglish", label: "Tanglish" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setLanguageHint(lang.id)}
                  aria-pressed={languageHint === lang.id}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    languageHint === lang.id
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 transition-colors focus-within:border-slate-400 focus-within:bg-white">
            <textarea
              id="citizen-sos-input"
              rows={4}
              value={sosText}
              onChange={(e) => setSosText(e.target.value)}
              placeholder="Example: Velachery MRTS pakkam water inside house, 2 insulin packs and 1 boat venum..."
              className="w-full resize-none bg-transparent p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white/60 px-3.5 py-2.5">
              <VoiceIntakeControls
                languageHint={languageHint}
                sosText={sosText}
                onTranscript={setSosText}
                onDetectedLanguage={setLanguageHint}
                onLandmarkHint={(hint) => {
                  if (!landmark.trim()) setLandmark(hint);
                }}
              />
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                {sosText.length}/2000
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
            <div>
              <label
                htmlFor="citizen-landmark"
                className="text-xs font-semibold text-slate-800"
              >
                Landmark or Neighbourhood
              </label>
              <input
                id="citizen-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Velachery MRTS station, Adyar Bus Depot"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {Object.values(CHENNAI_LOCALITIES).map((loc) => (
                  <button
                    key={loc.name}
                    type="button"
                    onClick={() => {
                      setLandmark(loc.name);
                      setPinLat(String(loc.point[0]));
                      setPinLng(String(loc.point[1]));
                    }}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900"
                  >
                    {loc.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200/80 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">
                  Optional Pin Coordinates (No Permission Required)
                </span>
                <button
                  type="button"
                  onClick={handleUseLocation}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900"
                >
                  <MapPin className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Share GPS Pin (Optional)
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  aria-label="Latitude (optional)"
                  value={pinLat}
                  onChange={(e) => setPinLat(e.target.value)}
                  placeholder="Lat e.g. 12.9783"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                />
                <input
                  type="text"
                  aria-label="Longitude (optional)"
                  value={pinLng}
                  onChange={(e) => setPinLng(e.target.value)}
                  placeholder="Lng e.g. 80.2188"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                />
              </div>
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

          <button
            type="button"
            onClick={() => void submitHelp(demo)}
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-3.5 text-xs font-semibold tracking-wide text-white shadow-sm transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? "Saving Request..."
              : demo
                ? "Request Help (Launch Stage Demo)"
                : "Request Help"}
          </button>
        </div>
      </section>

      <aside
        aria-label="Request confirmation and what happens next"
        className="flex flex-col gap-4 rounded-3xl border border-slate-200/90 bg-white/85 p-6 shadow-[0_20px_50px_-18px_rgba(15,23,42,0.1)] backdrop-blur-md sm:p-7"
      >
        {receipt ? (
          <div className="flex flex-col gap-4">
            <div className="border-b border-slate-200/80 pb-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Request Saved · Keep This Link Private
              </p>
              <h2 className="mt-1 font-mono text-2xl font-bold text-slate-900">
                {receipt.reference}
              </h2>
              {receipt.demo ? (
                <span className="mt-2 inline-block rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
                  Isolated Stage Demo Exercise
                </span>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="font-mono text-[11px] font-semibold uppercase text-slate-500">
                Private Status Link (Any Device)
              </p>
              <p className="mt-1.5 break-all font-mono text-xs text-emerald-800">
                {trackingUrl}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copyTrackingLink}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900"
                >
                  {copiedTracking ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedTracking ? "Copied" : "Copy Link"}
                </button>
                <Link
                  href={`/track/${receipt.tracking}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-slate-900"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Status Tracker
                </Link>
              </div>
            </div>

            {receipt.demoAccess ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4">
                <p className="font-mono text-[11px] font-semibold uppercase text-amber-900">
                  Presenter Handoff · Coordinator Console
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-amber-900/85">
                  Open this isolated exercise in the Coordinator view to inspect the flooded
                  MRTS veto, reserve partial stock, and generate the 160-char driver SMS.
                </p>
                <Link
                  href={`/coordinator?exercise=${encodeURIComponent(receipt.demoAccess)}`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-slate-900"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Coordinator Exercise
                </Link>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex h-full flex-col justify-between gap-5">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-slate-900">
                How Relief Dispatch Works
              </h2>
              <ol className="mt-4 space-y-4 text-xs leading-relaxed text-slate-600">
                <li className="flex gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 font-mono text-[11px] font-bold text-white">
                    1
                  </span>
                  <div>
                    <strong className="block text-sm font-semibold text-slate-900">
                      Saved Immediately
                    </strong>
                    Your request persists to SQLite WAL storage before AI runs, issuing an
                    unlinked private status link.
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 font-mono text-[11px] font-bold text-white">
                    2
                  </span>
                  <div>
                    <strong className="block text-sm font-semibold text-slate-900">
                      Adversarial Hazard &amp; Stock Check
                    </strong>
                    Four specialized agents cross-check live Chennai weather, road vetoes, and
                    Guindy hub reserves before dispatch.
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 font-mono text-[11px] font-bold text-white">
                    3
                  </span>
                  <div>
                    <strong className="block text-sm font-semibold text-slate-900">
                      Offline Driver SMS Brief
                    </strong>
                    Drivers receive a CRC-16 checksummed 160-character SMS that decodes
                    without cellular data.
                  </div>
                </li>
              </ol>
            </div>

            <div className="rounded-2xl bg-slate-900 p-4 text-white">
              <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                Zero-Drop Guarantee
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Other citizens&apos; reports and internal responder telemetry stay strictly
                private on your status tracker.
              </p>
            </div>
          </div>
        )}
      </aside>
      </div>
    </div>
  );
}
