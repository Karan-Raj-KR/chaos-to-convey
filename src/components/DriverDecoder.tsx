"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, TerminalSquare, WifiOff } from "lucide-react";
import { buildGoogleMapsDirectionsUrl } from "@/lib/google-maps";
import { decodeDispatchSms, inspectDispatchSms } from "@/lib/sms-codec";

const SAMPLE_PACKET =
  "C1:DEMO-1:P1:3:1,1,2:Guindy to Velachery MRTS via Velachery Main Road:B04A";

export function DriverDecoder({ initialPacket = "" }: { initialPacket?: string }) {
  const [packet, setPacket] = useState(initialPacket);

  const decoded = useMemo(() => {
    const trimmed = packet.trim();
    if (!trimmed) return null;
    try {
      const parsed = decodeDispatchSms(trimmed);
      return {
        ok: true as const,
        brief: parsed.brief,
        route: parsed.route,
        anatomy: inspectDispatchSms(trimmed),
      };
    } catch (error) {
      return {
        ok: false as const,
        error: error instanceof Error ? error.message : "Invalid SMS packet",
      };
    }
  }, [packet]);

  return (
    <section
      aria-labelledby="driver-decoder-heading"
      className="mx-auto flex max-w-2xl flex-col gap-4 border border-zinc-800 bg-zinc-950 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <TerminalSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h1 id="driver-decoder-heading" className="font-mono text-lg font-bold uppercase text-white">
              Driver Offline SMS Decoder
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-300">
            Zero-internet GSM-7 packet decoder with CRC-16/CCITT-FALSE verification.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 border border-emerald-500/60 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] font-semibold uppercase text-emerald-300">
          <WifiOff className="h-3 w-3" aria-hidden="true" />
          OFFLINE READY
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="driver-sms-textarea"
            className="font-mono text-xs uppercase tracking-wider text-zinc-300"
          >
            Paste Dispatch SMS (Max 160 GSM-7 Chars)
          </label>
          <button
            type="button"
            onClick={() => setPacket(SAMPLE_PACKET)}
            className="border border-zinc-700 bg-[#09090B] px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-200 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-white"
          >
            LOAD SAMPLE SMS
          </button>
        </div>

        <textarea
          id="driver-sms-textarea"
          rows={3}
          value={packet}
          onChange={(e) => setPacket(e.target.value)}
          placeholder="C1:..."
          className="w-full resize-none border border-zinc-800 bg-[#09090B] p-3 font-mono text-xs text-emerald-300 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
        />

        <div className="flex items-center justify-between font-mono text-[11px]">
          <span
            className={
              packet.trim().length > 160 ? "text-red-400" : "text-zinc-400"
            }
          >
            LENGTH: {packet.trim().length}/160 CHARS
          </span>
          {decoded?.ok ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              CRC-16 VERIFIED
            </span>
          ) : null}
        </div>
      </div>

      {decoded ? (
        decoded.ok ? (
          <div className="flex flex-col gap-3">
            <div className="border border-emerald-500/60 bg-emerald-500/10 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Readable Driver Brief
                </h2>
                <a
                  href={buildGoogleMapsDirectionsUrl({
                    destinationQuery: decoded.route,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 border border-emerald-400/70 bg-[#09090B] px-2 py-0.5 font-mono text-[10px] uppercase text-emerald-300 hover:border-emerald-300"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  GOOGLE MAPS (WHEN ONLINE)
                </a>
              </div>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-100">
                {decoded.brief}
              </pre>
            </div>

            <div className="border border-zinc-800 bg-[#09090B] p-3">
              <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                7-Field GSM-7 Packet Anatomy
              </h2>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px] sm:grid-cols-4">
                {decoded.anatomy.segments.map((seg) => (
                  <div
                    key={seg.label}
                    className="border border-zinc-800 bg-zinc-950 px-2 py-1"
                  >
                    <span className="block text-[9px] text-zinc-400">{seg.label}</span>
                    <span className="block truncate font-semibold text-zinc-100">
                      {seg.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div
            role="alert"
            className="border border-red-500/70 bg-red-500/10 p-3 font-mono text-xs text-red-300"
          >
            DECODE ERROR: {decoded.error}
          </div>
        )
      ) : (
        <div className="border border-dashed border-zinc-800 bg-[#09090B] p-4 font-mono text-xs text-zinc-400">
          Paste the 160-character SMS copied from the coordinator console above to verify
          route, priority, cargo, and road hazard warnings offline.
        </div>
      )}
    </section>
  );
}
