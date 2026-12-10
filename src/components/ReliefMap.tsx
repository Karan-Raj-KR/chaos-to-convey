"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { CHENNAI_LOCALITIES, cityCenter, reliefHub } from "@/lib/chennai";
import type { Incident } from "@/lib/incidents";
import type { LatLngTuple } from "@/lib/routing";

function resolveIncidentPoint(incident: Incident): LatLngTuple | null {
  if (incident.report.pin) return [incident.report.pin.lat, incident.report.pin.lng];
  const locality = (
    incident.assessment?.triage.locality ||
    incident.report.landmark ||
    ""
  ).toLowerCase();
  return (
    Object.entries(CHENNAI_LOCALITIES).find(([key]) =>
      locality.includes(key.toLowerCase()),
    )?.[1].point ?? null
  );
}

function label(text: string) {
  const title = document.createElement("strong");
  title.textContent = text;
  return title;
}

export default function ReliefMap({ incident }: { incident: Incident }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const { demo } = incident;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: cityCenter,
      zoom: 12,
      attributionControl: !demo,
    });
    if (!demo) {
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
        referrerPolicy: "origin",
      }).addTo(map);
    }

    mapRef.current = map;
    layersRef.current = L.layerGroup().addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, [demo]);

  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;
    layers.clearLayers();

    const hub = reliefHub.point;
    L.circleMarker(hub, {
      radius: 9,
      color: "#ffffff",
      weight: 3,
      fillOpacity: 1,
      fillColor: "#0f172a",
    })
      .addTo(layers)
      .bindPopup(label(`${reliefHub.name} (Primary Hub)`));

    const point = resolveIncidentPoint(incident);
    if (!point) {
      map.setView(hub, 12);
      return;
    }

    const hasHazard =
      incident.roads.some((r) => r.condition !== "CLEAR") ||
      (incident.assessment?.vetoes.length ?? 0) > 0;

    const name =
      incident.report.landmark ||
      incident.assessment?.triage.locality ||
      "Reported location";
    const precision = incident.report.pin ? "Reported pin" : "Approximate locality";
    L.circleMarker(point, {
      radius: 9,
      color: "#ffffff",
      weight: 3,
      fillOpacity: 1,
      fillColor: hasHazard ? "#ef4444" : "#d97706",
    })
      .addTo(layers)
      .bindPopup(label(`${precision} · ${name}`));

    if (incident.demo) {
      const middle = [(hub[0] + point[0]) / 2, (hub[1] + point[1]) / 2] as const;
      for (const road of incident.roads) {
        const vetoed =
          road.condition !== "CLEAR" ||
          Boolean(
            incident.assessment?.vetoes.some(
              ({ routeId }) => routeId === road.id,
            ),
          );
        const offset = vetoed ? -0.004 : 0.005;
        L.polyline([hub, [middle[0] + offset, middle[1] + offset], point], {
          color: vetoed ? "#ef4444" : "#059669",
          weight: vetoed ? 3 : 4,
          dashArray: vetoed ? "7 6" : undefined,
        })
          .addTo(layers)
          .bindPopup(label(`Simulated road · ${road.directions}`));
      }
    }

    map.fitBounds(L.latLngBounds([hub, point]).pad(0.28), {
      maxZoom: 13,
      animate: false,
    });
  }, [incident]);

  return (
    <figure className="overflow-hidden rounded-2xl border border-[#dce3ef] bg-white shadow-xs">
      <div
        ref={containerRef}
        role="region"
        aria-label="Chennai relief hub and incident location"
        className="relative z-10 h-[310px] w-full bg-[#e9eff5]"
      />
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dce3ef] bg-white px-4 py-2.5 text-xs text-slate-600">
        <span>
          {demo
            ? "Exercise map. Road lines are schematic."
            : "OpenStreetMap streets. Pins show the hub and reported or approximate location."}
        </span>
        <span className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-900" aria-hidden="true" />
            Hub
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
            Cleared
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />
            Vetoed
          </span>
        </span>
      </figcaption>
    </figure>
  );
}
