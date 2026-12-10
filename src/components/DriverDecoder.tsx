"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, TerminalSquare, WifiOff } from "lucide-react";
import { decodeDispatchSms, encodeDispatchSms, inspectDispatchSms } from "@/lib/sms-codec";

const SAMPLE_PACKET = encodeDispatchSms({
  convoyId: "DEMO-1",
  priority: "P1",
  cargo: { insulinPacks: 1, rescueBoats: 1, foodCrates: 2 },
  warningCodes: ["REROUTE", "WET_ROADS"],
  route: "Guindy to Velachery MRTS via Velachery Main Road",
});

export function DriverDecoder({ initialPacket = "" }: { initialPacket?: string }) {
  const [packet, setPacket] = useState(initialPacket);
  const [offlineCached, setOfflineCached] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => setOfflineCached(true))
      .catch(() => setOfflineCached(false));
  }, []);

  const decoded = useMemo(() => {
    const trimmed = packet.trim();
    if (!trimmed) return null;
    try {
      const parsed = decodeDispatchSms(trimmed);
      return {
        ok: true as const,
        brief: parsed.brief,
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
      className="mx-auto flex max-w-2xl flex-col gap-5 rounded-2xl border border-[#dce3ef] bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <TerminalSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <h1 id="driver-decoder-heading" className="text-lg font-bold tracking-tight text-slate-900">
              Driver Offline SMS Decoder
            </h1>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Load this page once before entering dead zones. Decodes the coordinator&apos;s
            checksummed dispatch SMS without mobile internet.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-800">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          {offlineCached ? "Offline Cache Ready" : "Offline Ready"}
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="driver-sms-textarea"
            className="text-xs font-semibold text-slate-800"
          >
            Paste Dispatch SMS (Max 160 GSM-7 Chars)
          </label>
          <button
            type="button"
            onClick={() => setPacket(SAMPLE_PACKET)}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            Load Sample SMS
          </button>
        </div>

        <textarea
          id="driver-sms-textarea"
          aria-invalid={decoded?.ok === false}
          aria-describedby={decoded?.ok === false ? "packet-length packet-error" : "packet-length"}
          rows={3}
          value={packet}
          onChange={(e) => setPacket(e.target.value)}
          placeholder="C1:..."
          className="w-full resize-y rounded-2xl border border-slate-800 bg-slate-900 p-4 font-mono text-xs text-emerald-300 placeholder:text-slate-300"
        />

        <div className="flex items-center justify-between font-mono text-[11px]">
          <span
            id="packet-length"
            className={
              packet.trim().length > 160 ? "font-semibold text-rose-600" : "text-slate-500"
            }
          >
            LENGTH: {packet.trim().length}/160 CHARS
          </span>
          <span role="status">
            {decoded?.ok && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                CRC-16 verified. Driver brief ready.
              </span>
            )}
          </span>
        </div>
      </div>

      {decoded ? (
        decoded.ok ? (
          <div className="flex flex-col gap-3.5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                Readable Driver Brief
              </h2>
              <pre className="mt-2 whitespace-pre-wrap wrap-anywhere font-mono text-xs leading-relaxed text-slate-900">
                {decoded.brief}
              </pre>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                7-Field GSM-7 Packet Anatomy
              </h2>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
                {decoded.anatomy.segments.map((seg) => (
                  <div
                    key={seg.label}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <span className="block text-[10px] text-slate-500">{seg.label}</span>
                    <span className="block wrap-anywhere font-semibold text-slate-900">
                      {seg.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div
            id="packet-error"
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-4 font-mono text-xs text-rose-800"
          >
            DECODE ERROR: {decoded.error}
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-4 text-xs leading-relaxed text-slate-600">
          Paste the 160-character SMS copied from the coordinator console above to verify
          route, priority, cargo, and road hazard warnings offline.
        </div>
      )}
    </section>
  );
}
