"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, MicOff, Radio } from "lucide-react";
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
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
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
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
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
          onTranscript([sosRef.current.trim(), res.data.transcript].filter(Boolean).join(" "));
          onDetectedLanguage(res.data.detectedLanguage);
          if (res.data.landmarkHint) {
            onLandmarkHint(res.data.landmarkHint);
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

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggleMic}
        aria-pressed={isListening}
        disabled={!speechSupported && !isListening}
        aria-label={isListening ? "Stop voice dictation" : "Dictate SOS via microphone"}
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
        disabled={(!mediaRecorderSupported && !isRecordingAudio) || isTranscribingAudio}
        aria-label={
          isRecordingAudio
            ? "Stop audio note and transcribe with Gemini"
            : "Record audio note for Gemini multimodal transcription"
        }
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-45 ${
          isRecordingAudio
            ? "border-rose-300 bg-rose-50 text-rose-700"
            : "border-sky-200 bg-sky-50/70 text-sky-900 hover:bg-sky-100/80"
        }`}
      >
        <Radio className="h-3.5 w-3.5" aria-hidden="true" />
        {isRecordingAudio
          ? "Stop & Transcribe"
          : isTranscribingAudio
            ? "Gemini Transcribing..."
            : "Gemini Audio"}
      </button>

      {micNote ? (
        <span aria-live="polite" className="text-xs font-medium text-slate-600">
          {micNote}
        </span>
      ) : null}
    </div>
  );
}
