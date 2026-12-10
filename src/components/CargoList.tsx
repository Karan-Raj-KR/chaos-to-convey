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
    return <p className="font-mono text-xs text-zinc-400">None</p>;
  }

  const badgeTone =
    tone === "assigned"
      ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300"
      : tone === "pending"
        ? "border-amber-500/60 bg-amber-500/10 text-amber-300"
        : "border-zinc-700 bg-zinc-950 text-zinc-200";

  return (
    <ul className="flex flex-wrap gap-2">
      {entries.map((key) => (
        <li
          key={key}
          className={`border px-2.5 py-1 font-mono text-xs ${badgeTone}`}
        >
          <span className="font-bold">{supplies[key]}</span> {supplyLabels[key]}
        </li>
      ))}
    </ul>
  );
}
