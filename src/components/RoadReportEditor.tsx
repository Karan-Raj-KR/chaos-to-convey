"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Camera, Plus, Trash2 } from "lucide-react";
import type { RouteReport } from "@/lib/types";

const CONDITIONS: RouteReport["condition"][] = ["CLEAR", "FLOODED", "CLOSED", "UNKNOWN"];

export function RoadReportEditor({
  roads,
  assigned,
  busy,
  photoDataUrl,
  photoName,
  photoRouteId,
  onToggleCondition,
  onAddRoad,
  onPhotoChange,
  onPhotoRouteIdChange,
}: {
  roads: RouteReport[];
  assigned: boolean;
  busy: boolean;
  photoDataUrl: string | undefined;
  photoName: string | undefined;
  photoRouteId: string | undefined;
  onToggleCondition: (id: string) => void;
  onAddRoad: (road: RouteReport) => void;
  onPhotoChange: (dataUrl: string | undefined, name: string | undefined) => void;
  onPhotoRouteIdChange: (routeId: string) => void;
}) {
  const [newRoadId, setNewRoadId] = useState("");
  const [newRoadDir, setNewRoadDir] = useState("");
  const [newRoadCond, setNewRoadCond] = useState<RouteReport["condition"]>("CLEAR");
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handleAdd = () => {
    const cleanId = newRoadId.trim().replace(/[^A-Za-z0-9-]/g, "");
    const cleanDir = newRoadDir.trim();
    if (!cleanId || !cleanDir) return;
    onAddRoad({ id: cleanId, directions: cleanDir, condition: newRoadCond });
    setNewRoadId("");
    setNewRoadDir("");
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Only JPEG, PNG, or WebP images are supported.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Photo exceeds 2 MiB limit.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onPhotoChange(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
        Candidate Road Reports (Click to Toggle)
      </h3>
      <div className="mt-2 flex flex-col gap-1.5">
        {roads.length === 0 ? (
          <p className="font-mono text-xs text-zinc-400">
            No candidate roads yet. Add a clear alternate route below before assessing.
          </p>
        ) : (
          roads.map((road) => (
            <button
              key={road.id}
              type="button"
              disabled={assigned || busy}
              onClick={() => onToggleCondition(road.id)}
              className="flex items-center justify-between border border-zinc-800 bg-[#09090B] px-2.5 py-1.5 text-left font-mono text-[11px] hover:border-zinc-600 disabled:opacity-50"
            >
              <span className="truncate text-zinc-200">
                <span className="text-zinc-400">{road.id} {"//"} </span>
                {road.directions}
              </span>
              <span
                className={`ml-2 shrink-0 border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                  road.condition === "CLEAR"
                    ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300"
                    : "border-red-500/60 bg-red-500/10 text-red-300"
                }`}
              >
                {road.condition}
              </span>
            </button>
          ))
        )}
      </div>

      {!assigned ? (
        <>
          <div className="mt-2.5 grid grid-cols-1 gap-1.5 font-mono text-[11px] sm:grid-cols-[85px_1fr_95px_auto]">
            <input
              type="text"
              placeholder="route-id"
              aria-label="New road ID"
              value={newRoadId}
              onChange={(e) => setNewRoadId(e.target.value)}
              className="border border-zinc-800 bg-[#09090B] px-2 py-1 text-zinc-100"
            />
            <input
              type="text"
              placeholder="Directions (<=80 chars)"
              aria-label="New road directions"
              value={newRoadDir}
              onChange={(e) => setNewRoadDir(e.target.value)}
              className="border border-zinc-800 bg-[#09090B] px-2 py-1 text-zinc-100"
            />
            <select
              aria-label="New road condition"
              value={newRoadCond}
              onChange={(e) => setNewRoadCond(e.target.value as RouteReport["condition"])}
              className="border border-zinc-800 bg-[#09090B] px-1.5 py-1 text-zinc-100"
            >
              {CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAdd}
              aria-label="Add candidate road"
              className="inline-flex items-center justify-center gap-1 border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200 hover:border-zinc-500"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              ADD
            </button>
          </div>

          <div className="mt-2.5 border-t border-zinc-800 pt-2.5 font-mono text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase text-zinc-400">
                Hazard Photo for Gemini Vision (Optional)
              </span>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                aria-label="Upload optional road hazard photo for Gemini Vision"
                className="sr-only"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] uppercase text-zinc-200 hover:border-zinc-500"
                >
                  <Camera className="h-3 w-3" aria-hidden="true" />
                  {photoDataUrl ? "CHANGE PHOTO" : "ATTACH PHOTO"}
                </button>
                {photoDataUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      onPhotoChange(undefined, undefined);
                      if (photoInputRef.current) photoInputRef.current.value = "";
                    }}
                    aria-label="Remove road hazard photo"
                    className="border border-zinc-800 p-1 text-zinc-400 hover:border-red-500/70 hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
            {photoError ? (
              <p role="alert" className="mt-1 text-[10px] text-red-400">
                {photoError}
              </p>
            ) : null}
            {photoDataUrl ? (
              <div className="mt-2 flex items-center gap-2 border border-zinc-800 bg-[#09090B] p-1.5">
                <Image
                  src={photoDataUrl}
                  alt="Road hazard preview"
                  width={48}
                  height={36}
                  unoptimized
                  className="h-9 w-12 border border-zinc-800 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] text-zinc-200">{photoName}</p>
                  {roads.length > 0 ? (
                    <select
                      aria-label="Route depicted in hazard photo"
                      value={photoRouteId ?? roads[0]?.id ?? ""}
                      onChange={(e) => onPhotoRouteIdChange(e.target.value)}
                      className="mt-1 border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-200"
                    >
                      {roads.map((r) => (
                        <option key={r.id} value={r.id}>
                          Route: {r.id}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
