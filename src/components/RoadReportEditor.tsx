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
  const [newRoadCond, setNewRoadCond] = useState<RouteReport["condition"]>("UNKNOWN");
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handleAdd = () => {
    const cleanId = newRoadId.trim().replace(/[^A-Za-z0-9-]/g, "");
    const cleanDir = newRoadDir.trim();
    if (!cleanId || !cleanDir) return;
    onAddRoad({ id: cleanId, directions: cleanDir, condition: newRoadCond });
    setNewRoadId("");
    setNewRoadDir("");
    setNewRoadCond("UNKNOWN");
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
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Candidate Road Reports (Click to Toggle)
      </h3>
      <div className="mt-2.5 flex flex-col gap-2">
        {roads.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-500">
            No candidate roads yet. Add a clear alternate route below before assessing.
          </p>
        ) : (
          roads.map((road) => (
            <button
              key={road.id}
              type="button"
              disabled={assigned || busy}
              onClick={() => onToggleCondition(road.id)}
              aria-label={`Toggle condition for ${road.id} (${road.directions}), currently ${road.condition}`}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left font-mono text-xs transition-colors hover:border-slate-300 hover:bg-white disabled:opacity-50"
            >
              <span className="truncate text-slate-800">
                <span className="font-semibold text-slate-500">{road.id} · </span>
                {road.directions}
              </span>
              <span
                className={`ml-2 shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  road.condition === "CLEAR"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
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
          <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-xs sm:grid-cols-[90px_1fr_105px_auto]">
            <input
              type="text"
              placeholder="route-id"
              aria-label="New road ID"
              value={newRoadId}
              onChange={(e) => setNewRoadId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-slate-900 placeholder:text-slate-600 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              placeholder="Directions (<=80 chars)"
              aria-label="New road directions"
              value={newRoadDir}
              onChange={(e) => setNewRoadDir(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-slate-900 placeholder:text-slate-600 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
            <select
              aria-label="New road condition"
              value={newRoadCond}
              onChange={(e) => setNewRoadCond(e.target.value as RouteReport["condition"])}
              className="rounded-xl border border-slate-200 bg-slate-50/80 px-2 py-1.5 text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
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
              className="inline-flex items-center justify-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 font-sans text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </button>
          </div>

          <div className="mt-3 border-t border-slate-200/80 pt-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600">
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
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  {photoDataUrl ? "Change Photo" : "Attach Photo"}
                </button>
                {photoDataUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      onPhotoChange(undefined, undefined);
                      if (photoInputRef.current) photoInputRef.current.value = "";
                    }}
                    aria-label="Remove road hazard photo"
                    className="rounded-full border border-slate-200 p-1.5 text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
            {photoError ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700">
                {photoError}
              </p>
            ) : null}
            {photoDataUrl ? (
              <div className="mt-2.5 flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-2">
                <Image
                  src={photoDataUrl}
                  alt="Road hazard preview"
                  width={48}
                  height={36}
                  unoptimized
                  className="h-9 w-12 rounded-lg border border-slate-200 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[11px] text-slate-700">{photoName}</p>
                  {roads.length > 0 ? (
                    <select
                      aria-label="Route depicted in hazard photo"
                      value={photoRouteId ?? roads[0]?.id ?? ""}
                      onChange={(e) => onPhotoRouteIdChange(e.target.value)}
                      className="mt-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-800"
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
