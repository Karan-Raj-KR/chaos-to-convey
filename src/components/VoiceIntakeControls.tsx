"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, MicOff, Radio } from "lucide-react";
import { audioDataUrl, startVoiceNote } from "./voice-note";
import { requestData } from "./client-request";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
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

const SPEECH_LANG: Record<"ta" | "en" | "tanglish", string> = {
  ta: "ta-IN",
  en: "en-IN",
  tanglish: "en-IN",
};

export function VoiceIntakeControls({
  languageHint,
  sosText,
  onTranscript,
  onDetectedLanguage,
  onLandmarkHint,
}: {
  languageHint: "ta" | "en" | "tanglish";
  sosText: string;
  onTranscript: (text: string) => void;
  onDetectedLanguage: (lang: "ta" | "en" | "tanglish") => void;
  onLandmarkHint: (landmark: string) => void;
}) {
  const [isListening, setIsListening] = useState(false);
  const [notePhase, setNotePhase] = useState<"idle" | "opening" | "recording" | "transcribing">("idle");
  const [micNote, setMicNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeNote = useRef<{ lifetime: AbortController; finish?: () => void } | null>(null);
  const sosRef = useRef(sosText);

  const speechSupported = useSyncExternalStore(
    subscribeNoop,
    () => getSpeechConstructor() !== null,
    () => false,
  );
  const mediaRecorderSupported = useSyncExternalStore(
    subscribeNoop,
    () =>
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia),
    () => false,
  );

  useEffect(() => {
    sosRef.current = sosText;
  }, [sosText]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      activeNote.current?.lifetime.abort();
    };
  }, []);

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
        onTranscript([base, spoken.trim()].filter(Boolean).join(" "));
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

  const toggleGeminiAudioNote = async () => {
    if (activeNote.current) {
      activeNote.current.finish?.();
      return;
    }
    const lifetime = new AbortController();
    const { signal } = lifetime;
    activeNote.current = { lifetime };
    setNotePhase("opening");

    const transcribe = async (note: Blob | null) => {
      try {
        if (!note) {
          setMicNote("Recording ended. The audio note was discarded.");
          return;
        }
        setNotePhase("transcribing");
        setMicNote("Transcribing your audio note…");
        const audio = await audioDataUrl(note);
        if (signal.aborted) return;
        const res = await requestData<{
          transcript: string;
          detectedLanguage: "ta" | "en" | "tanglish";
          landmarkHint: string | null;
        }>("/api/audio-triage", { method: "POST", body: { audioDataUrl: audio } });
        if (signal.aborted) return;
        if (!res.ok) {
          setMicNote(res.error);
          return;
        }
        onTranscript([sosRef.current.trim(), res.data.transcript].filter(Boolean).join(" "));
        onDetectedLanguage(res.data.detectedLanguage);
        if (res.data.landmarkHint) onLandmarkHint(res.data.landmarkHint);
        setMicNote("Audio note added to your request.");
      } catch {
        if (!signal.aborted) setMicNote("Could not read this recording. Please type or record again.");
      } finally {
        activeNote.current = null;
        if (!signal.aborted) setNotePhase("idle");
      }
    };
    try {
      const finish = await startVoiceNote(signal, (note) => void transcribe(note));
      if (signal.aborted) return;
      activeNote.current = { lifetime, finish };
      setNotePhase("recording");
      setMicNote("Recording voice note for Gemini…");
    } catch {
      activeNote.current = null;
      if (signal.aborted) return;
      setNotePhase("idle");
      setMicNote("Microphone access unavailable");
    }
  };

  const isRecordingAudio = notePhase === "recording";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggleMic}
        aria-pressed={isListening}
        disabled={!speechSupported && !isListening}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-45 ${
          isListening
            ? "border-rose-300 bg-rose-50 text-rose-700"
            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
        }`}
      >
        {isListening ? (
          <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {isListening ? "Stop Mic" : "Voice Input"}
      </button>

      <button
        type="button"
        onClick={() => void toggleGeminiAudioNote()}
        aria-pressed={isRecordingAudio}
        disabled={(!mediaRecorderSupported && !isRecordingAudio) || notePhase === "transcribing" || notePhase === "opening"}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-45 ${
          isRecordingAudio
            ? "border-rose-300 bg-rose-50 text-rose-700"
            : "border-sky-200 bg-sky-50/70 text-sky-900 hover:bg-sky-100/80"
        }`}
      >
        <Radio className="h-3.5 w-3.5" aria-hidden="true" />
        {notePhase === "opening" ? "Opening microphone…" : isRecordingAudio
          ? "Stop & Transcribe"
          : notePhase === "transcribing"
            ? "Gemini Transcribing..."
            : "Gemini Audio"}
      </button>

      <span role="status" className="text-xs font-medium text-slate-600">{micNote}</span>
    </div>
  );
}
