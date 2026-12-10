"use client";

import { supplyLabels } from "@/lib/chennai";
import type { Supplies } from "@/lib/types";

export function CargoList({
  supplies,
  tone = "neutral",
}: {
  supplies: Partial<Supplies>;
  tone?: "neutral" | "assigned" | "pending";
}) {
  const entries = (Object.keys(supplyLabels) as Array<keyof Supplies>).filter(
    (key) => typeof supplies[key] === "number" && (supplies[key] ?? 0) > 0,
  );

  if (entries.length === 0) {
    return <p className="text-xs font-medium text-slate-500">None</p>;
  }

  const badgeTone =
    tone === "assigned"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : tone === "pending"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-slate-200 bg-slate-50 text-slate-800";

  return (
    <ul className="flex flex-wrap gap-2">
      {entries.map((key) => (
        <li
          key={key}
          className={`rounded-full border px-3 py-1 text-xs font-medium ${badgeTone}`}
        >
          <span className="font-mono font-bold tabular-nums">{supplies[key]}</span>{" "}
          {supplyLabels[key]}
        </li>
      ))}
    </ul>
  );
}
