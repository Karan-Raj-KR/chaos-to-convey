"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Mic,
  MicOff,
  Play,
  Radio,
  Send,
} from "lucide-react";
import { CHENNAI_LOCALITIES, exercise } from "@/lib/chennai";
import { requestData } from "./client-request";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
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

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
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

interface Receipt {
  reference: string;
  tracking: string;
  demoAccess: string | null;
  demo: boolean;
}

const SPEECH_LANG: Record<"ta" | "en" | "tanglish", string> = {
  ta: "ta-IN",
  en: "en-IN",
  tanglish: "en-IN",
};

export function CitizenIntake({ demo = false }: { demo?: boolean }) {
  const [sosText, setSosText] = useState(demo ? exercise.sosText : "");
  const [languageHint, setLanguageHint] = useState<"ta" | "en" | "tanglish">(
    demo ? "ta" : "en",
  );
  const [landmark, setLandmark] = useState(demo ? exercise.landmark : "");
  const [pinLat, setPinLat] = useState(demo ? String(exercise.pin.lat) : "");
  const [pinLng, setPinLng] = useState(demo ? String(exercise.pin.lng) : "");
  const [isListening, setIsListening] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const sosRef = useRef(sosText);

  const speechSupported = useSyncExternalStore(
    subscribeNoop,
    () => getSpeechConstructor() !== null,
    () => false,
  );
  const mediaRecorderSupported = useSyncExternalStore(
    subscribeNoop,
    () => typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia),
    () => false,
  );

  useEffect(() => {
    sosRef.current = sosText;
  }, [sosText]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

  const toggleGeminiAudioNote = async () => {
    if (isRecordingAudio) {
      recorderRef.current?.stop();
      setIsRecordingAudio(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result !== "string") return;
          setIsTranscribingAudio(true);
          setMicNote("Gemini transcribing audio...");
          const res = await requestData<{
            transcript: string;
            detectedLanguage: "ta" | "en" | "tanglish";
            landmarkHint: string | null;
          }>("/api/audio-triage", {
            method: "POST",
            body: { audioDataUrl: reader.result },
            timeoutMs: 15000,
          });
          setIsTranscribingAudio(false);
          if (!res.ok) {
            setMicNote(res.error);
            return;
          }
          setSosText((prev) => [prev.trim(), res.data.transcript].filter(Boolean).join(" "));
          setLanguageHint(res.data.detectedLanguage);
          if (res.data.landmarkHint && !landmark.trim()) {
            setLandmark(res.data.landmarkHint);
          }
          setMicNote(`Gemini transcribed (${res.data.detectedLanguage.toUpperCase()})`);
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecordingAudio(true);
      setMicNote("Recording voice note for Gemini...");
    } catch {
      setIsRecordingAudio(false);
      setMicNote("Microphone access unavailable");
    }
  };

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setMicNote("Voice input paused");
      return;
    }
    const Ctor = getSpeechConstructor();
    if (!Ctor) {
      setMicNote("Voice input unavailable in this browser");
      return;
    }
    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = SPEECH_LANG[languageHint];
      const base = sosRef.current.trim();
      rec.onresult = (event) => {
        let spoken = "";
        for (let i = 0; i < event.results.length; i += 1) {
          spoken += `${event.results[i]?.[0]?.transcript ?? ""} `;
        }
        setSosText([base, spoken.trim()].filter(Boolean).join(" "));
      };
      rec.onerror = (ev) => {
        setIsListening(false);
        setMicNote(`Voice error: ${ev.error}`);
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setMicNote(`Listening (${SPEECH_LANG[languageHint]})`);
    } catch {
      setIsListening(false);
      setMicNote("Microphone permission denied");
    }
  };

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
          latNum !== null && lngNum !== null && Number.isFinite(latNum) && Number.isFinite(lngNum);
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
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-5 lg:grid-cols-[1.2fr_0.8fr]">
      {/* Primary Request Help Card */}
      <section
        aria-labelledby="request-help-heading"
        className="border border-zinc-800 bg-zinc-950 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-400">
              PUBLIC FLOOD INTAKE // CHENNAI
            </p>
            <h1 id="request-help-heading" className="mt-1 text-2xl font-bold text-white">
              Request Help
            </h1>
          </div>

          <button
            type="button"
            onClick={() => submitHelp(true)}
            disabled={submitting}
            aria-label="Run Stage Demo Velachery Tamil exercise"
            className="inline-flex items-center gap-1.5 border border-amber-500/70 bg-amber-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase text-amber-300 transition-colors hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            STAGE DEMO EXERCISE
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          Describe your flood emergency in Tamil, English, or Tanglish. Your request is
          saved immediately with a private tracking link—no account or location permission
          required.
        </p>

        {/* Language & SOS Text */}
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="citizen-sos-input"
              className="font-mono text-xs uppercase tracking-wider text-zinc-300"
            >
              What happened &amp; what do you need?
            </label>
            <div className="flex items-center gap-1" role="group" aria-label="SOS language">
              {(
                [
                  { id: "ta", label: "தமிழ் / TA" },
                  { id: "en", label: "EN" },
                  { id: "tanglish", label: "TANGLISH" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setLanguageHint(lang.id)}
                  aria-pressed={languageHint === lang.id}
                  className={`border px-2 py-0.5 font-mono text-[10px] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    languageHint === lang.id
                      ? "border-zinc-200 bg-zinc-100 font-bold text-black"
                      : "border-zinc-800 bg-[#09090B] text-zinc-300 hover:border-zinc-600"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border border-zinc-800 bg-[#09090B] focus-within:border-zinc-400">
            <textarea
              id="citizen-sos-input"
              rows={4}
              value={sosText}
              onChange={(e) => setSosText(e.target.value)}
              placeholder="Example: Velachery MRTS pakkam water inside house, 2 insulin packs and 1 boat venum..."
              className="w-full resize-none bg-transparent p-3 font-mono text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
            <div className="flex items-center justify-between border-t border-zinc-800 px-3 py-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={!speechSupported && !isListening}
                  aria-label={isListening ? "Stop voice dictation" : "Dictate SOS via microphone"}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40 ${
                    isListening
                      ? "border-red-500 bg-red-500/15 text-red-400"
                      : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {isListening ? "STOP MIC" : "VOICE INPUT"}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleGeminiAudioNote()}
                  disabled={(!mediaRecorderSupported && !isRecordingAudio) || isTranscribingAudio}
                  aria-label={
                    isRecordingAudio
                      ? "Stop audio note and transcribe with Gemini"
                      : "Record audio note for Gemini multimodal transcription"
                  }
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40 ${
                    isRecordingAudio
                      ? "border-red-500 bg-red-500/15 text-red-400"
                      : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500"
                  }`}
                >
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                  {isRecordingAudio
                    ? "STOP & TRANSCRIBE"
                    : isTranscribingAudio
                      ? "GEMINI AUDIO..."
                      : "GEMINI AUDIO"}
                </button>
                {micNote ? (
                  <span className="font-mono text-[11px] text-zinc-400">{micNote}</span>
                ) : null}
              </div>
              <span className="font-mono text-[11px] text-zinc-400">
                {sosText.length}/2000
              </span>
            </div>
          </div>

          {/* Landmark or Optional Pin */}
          <div className="grid grid-cols-1 gap-3 border border-zinc-800 bg-[#09090B] p-3">
            <div>
              <label
                htmlFor="citizen-landmark"
                className="font-mono text-xs uppercase tracking-wider text-zinc-300"
              >
                Landmark or Neighbourhood
              </label>
              <input
                id="citizen-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Velachery MRTS station, Adyar Bus Depot"
                className="mt-1.5 w-full border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Object.values(CHENNAI_LOCALITIES).map((loc) => (
                  <button
                    key={loc.name}
                    type="button"
                    onClick={() => {
                      setLandmark(loc.name);
                      setPinLat(String(loc.point[0]));
                      setPinLng(String(loc.point[1]));
                    }}
                    className="border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-300 hover:border-zinc-500 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                  >
                    {loc.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-zinc-800 pt-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase text-zinc-400">
                  Optional Pin Coordinates (No Permission Required)
                </span>
                <button
                  type="button"
                  onClick={handleUseLocation}
                  className="inline-flex items-center gap-1 border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[10px] uppercase text-zinc-200 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  SHARE GPS PIN (OPT)
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Latitude (optional)"
                  value={pinLat}
                  onChange={(e) => setPinLat(e.target.value)}
                  placeholder="Lat e.g. 12.9783"
                  className="border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
                />
                <input
                  type="text"
                  aria-label="Longitude (optional)"
                  value={pinLng}
                  onChange={(e) => setPinLng(e.target.value)}
                  placeholder="Lng e.g. 80.2188"
                  className="border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
                />
              </div>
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

          <button
            type="button"
            onClick={() => submitHelp(demo)}
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 border border-zinc-100 bg-zinc-100 px-4 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-black transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? "SAVING REQUEST..."
              : demo
                ? "REQUEST HELP (LAUNCH STAGE DEMO)"
                : "REQUEST HELP"}
          </button>
        </div>
      </section>

      {/* Right Column: Private Receipt / Next Steps */}
      <aside
        aria-label="Request confirmation and what happens next"
        className="flex flex-col gap-4 border border-zinc-800 bg-zinc-950 p-5"
      >
        {receipt ? (
          <div className="flex flex-col gap-3">
            <div className="border-b border-zinc-800 pb-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
                REQUEST SAVED // DO NOT LOSE THIS LINK
              </p>
              <h2 className="mt-1 font-mono text-xl font-bold text-white">
                {receipt.reference}
              </h2>
              {receipt.demo ? (
                <span className="mt-1.5 inline-block border border-amber-500/60 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-300">
                  ISOLATED STAGE DEMO EXERCISE
                </span>
              ) : null}
            </div>

            <div className="border border-zinc-800 bg-[#09090B] p-3">
              <p className="font-mono text-[10px] uppercase text-zinc-400">
                PRIVATE STATUS LINK (WORKS ON ANY DEVICE)
              </p>
              <p className="mt-1 break-all font-mono text-xs text-emerald-300">
                {trackingUrl}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copyTrackingLink}
                  className="inline-flex items-center gap-1.5 border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 font-mono text-[11px] uppercase text-zinc-200 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-white"
                >
                  {copiedTracking ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedTracking ? "COPIED" : "COPY LINK"}
                </button>
                <Link
                  href={`/track/${receipt.tracking}`}
                  className="inline-flex items-center gap-1.5 border border-zinc-200 bg-zinc-100 px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase text-black hover:bg-white focus-visible:outline-2 focus-visible:outline-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  OPEN STATUS TRACKER
                </Link>
              </div>
            </div>

            {receipt.demoAccess ? (
              <div className="border border-amber-500/60 bg-amber-500/10 p-3">
                <p className="font-mono text-[10px] font-semibold uppercase text-amber-300">
                  PRESENTER HANDOFF // COORDINATOR EXERCISE LINK
                </p>
                <p className="mt-1 text-xs text-zinc-200">
                  Open this scoped exercise in the Coordinator console to review the
                  flooded MRTS road veto, reserve partial stock, and generate the
                  160-char driver SMS.
                </p>
                <Link
                  href={`/coordinator?exercise=${encodeURIComponent(receipt.demoAccess)}`}
                  className="mt-2.5 inline-flex items-center gap-1.5 border border-amber-400 bg-amber-400 px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-black hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  OPEN COORDINATOR EXERCISE
                </Link>
              </div>
            ) : null}
          </div>
        ) : (
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-400">
              HOW RELIEF DISPATCH WORKS
            </p>
            <ol className="mt-3 space-y-3 font-mono text-xs text-zinc-300">
              <li className="border-l-2 border-zinc-700 pl-3">
                <strong className="block text-white">1. Saved Immediately</strong>
                Your request is written to persistent storage before AI runs, giving
                you a private status link.
              </li>
              <li className="border-l-2 border-zinc-700 pl-3">
                <strong className="block text-white">2. Road &amp; Stock Verified</strong>
                Responders check flooded Chennai routes, live Open-Meteo weather, and
                Guindy hub inventory before dispatching.
              </li>
              <li className="border-l-2 border-zinc-700 pl-3">
                <strong className="block text-white">3. Offline Driver SMS</strong>
                Drivers receive a checksummed 160-character SMS that decodes offline
                when mobile data drops.
              </li>
            </ol>
          </div>
        )}
      </aside>
    </div>
  );
}
