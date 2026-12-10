"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { CHENNAI_LOCALITIES, cityCenter, reliefHub } from "@/lib/chennai";
import type { Incident } from "@/lib/incidents";
import { fetchRoadRoute, type LatLngTuple } from "@/lib/routing";

function buildPopupElement(title: string, lines: string[], color?: string): HTMLElement {
  const el = document.createElement("div");
  el.style.fontSize = "11px";
  el.style.lineHeight = "1.45";
  if (color) el.style.color = color;
  const strong = document.createElement("strong");
  strong.textContent = title;
  el.appendChild(strong);
  for (const line of lines) {
    el.appendChild(document.createElement("br"));
    el.appendChild(document.createTextNode(line));
  }
  return el;
}

function resolveIncidentPoint(incident: Incident): LatLngTuple {
  if (incident.report.pin) {
    return [incident.report.pin.lat, incident.report.pin.lng];
  }
  const locality =
    incident.assessment?.triage.locality || incident.report.landmark || "";
  for (const [key, item] of Object.entries(CHENNAI_LOCALITIES)) {
    if (locality.toLowerCase().includes(key.toLowerCase())) {
      return item.point;
    }
  }
  return [12.9783, 80.2188];
}

export default function ReliefMap({ incident }: { incident: Incident }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const incidentRef = useRef(incident);

  useEffect(() => {
    incidentRef.current = incident;
  }, [incident]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: cityCenter,
      zoom: 12,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const layers = L.layerGroup().addTo(map);
    mapRef.current = map;
    layersRef.current = layers;

    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  const roadsSignature = incident.roads
    .map((r) => `${r.id}:${r.condition}`)
    .join("|");
  const vetoesCount = incident.assessment?.vetoes.length ?? 0;
  const decisionStatus = incident.assessment?.decision.status ?? null;
  const triageLocality = incident.assessment?.triage.locality ?? null;

  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;

    let cancelled = false;

    const draw = async () => {
      const current = incidentRef.current;
      const target = resolveIncidentPoint(current);
      const hubPoint = reliefHub.point;
      const midVeto: LatLngTuple = [
        (hubPoint[0] + target[0]) / 2 - 0.004,
        (hubPoint[1] + target[1]) / 2 - 0.004,
      ];
      const midClear: LatLngTuple = [
        (hubPoint[0] + target[0]) / 2 + 0.005,
        (hubPoint[1] + target[1]) / 2 + 0.006,
      ];

      const hasVeto =
        vetoesCount > 0 ||
        current.roads.some((r) => r.condition !== "CLEAR");
      const hasCleared =
        decisionStatus === "DISPATCH" ||
        current.roads.some((r) => r.condition === "CLEAR");

      const [clearRoute, vetoRoute] = await Promise.all([
        hasCleared && !current.demo
          ? fetchRoadRoute([hubPoint, midClear, target], [hubPoint, midClear, target])
          : Promise.resolve(
              hasCleared
                ? {
                    coordinates: [hubPoint, midClear, target],
                    distanceKm: 5.4,
                    durationMin: 16,
                    source: "FALLBACK" as const,
                  }
                : null,
            ),
        hasVeto && !current.demo
          ? fetchRoadRoute([hubPoint, midVeto, target], [hubPoint, midVeto, target])
          : Promise.resolve(
              hasVeto
                ? {
                    coordinates: [hubPoint, midVeto, target],
                    distanceKm: 4.8,
                    durationMin: 14,
                    source: "FALLBACK" as const,
                  }
                : null,
            ),
      ]);

      if (cancelled) return;
      layers.clearLayers();

      const hubMarker = L.circleMarker(hubPoint, {
        radius: 8,
        color: "#FAFAFA",
        weight: 2.5,
        fillColor: "#09090B",
        fillOpacity: 1,
      });
      hubMarker.bindPopup(
        buildPopupElement(`${reliefHub.id} // ${reliefHub.name}`, [
          `${hubPoint[0].toFixed(4)}°N, ${hubPoint[1].toFixed(4)}°E`,
        ]),
      );
      hubMarker.addTo(layers);

      if (vetoRoute) {
        const vetoReasons =
          current.assessment?.vetoes.map((v) => `${v.routeId}: ${v.reason}`).join(" | ") ||
          "Flooded or unverified corridor";
        const vetoLine = L.polyline(vetoRoute.coordinates, {
          color: "#EF4444",
          weight: 3,
          opacity: 0.85,
          dashArray: "7 6",
        });
        vetoLine.bindPopup(
          buildPopupElement(
            current.demo ? "SIMULATED DEMO VETOED ROAD" : "VETOED CORRIDOR",
            [vetoReasons],
            "#FCA5A5",
          ),
        );
        vetoLine.addTo(layers);
      }

      if (clearRoute) {
        const isDispatched = current.assessment?.decision.status === "DISPATCH";
        const clearLine = L.polyline(clearRoute.coordinates, {
          color: isDispatched ? "#10B981" : "#A1A1AA",
          weight: isDispatched ? 3.5 : 2.5,
          opacity: 0.95,
        });
        clearLine.bindPopup(
          buildPopupElement(
            current.demo
              ? "SIMULATED DEMO ALTERNATE (SCHEMATIC)"
              : `CLEARED ROUTE (${clearRoute.source})`,
            [`${clearRoute.distanceKm} km · ~${clearRoute.durationMin} min`],
            isDispatched ? "#6EE7B7" : undefined,
          ),
        );
        clearLine.addTo(layers);
      }

      const targetMarker = L.circleMarker(target, {
        radius: 8,
        color: current.status === "ASSIGNED" || current.status === "EN_ROUTE" || current.status === "DELIVERED" ? "#10B981" : "#F59E0B",
        weight: 2.5,
        fillColor: "#09090B",
        fillOpacity: 0.9,
      });
      targetMarker.bindPopup(
        buildPopupElement(
          `TARGET // ${current.report.landmark || "Reported Pin"}`,
          [
            `${target[0].toFixed(4)}°N, ${target[1].toFixed(4)}°E`,
            `Status: ${current.status}`,
          ],
        ),
      );
      targetMarker.addTo(layers);

      const bounds = L.latLngBounds([hubPoint, target]);
      map.fitBounds(bounds.pad(0.28), { maxZoom: 13, animate: false });
    };

    void draw();
    return () => {
      cancelled = true;
    };
  }, [incident.id, incident.revision, incident.status, roadsSignature, vetoesCount, decisionStatus, triageLocality]);

  return (
    <div className="relative h-[300px] w-full border border-zinc-800 bg-[#09090B]">
      {/* Subtle tactical grid fallback visible if offline tiles do not load */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#18181b_1px,transparent_1px),linear-gradient(to_bottom,#18181b_1px,transparent_1px)] bg-[size:28px_28px]"
      />
      <div
        ref={containerRef}
        aria-label="Chennai relief hub and incident route map"
        className="relative z-10 h-full w-full"
      />
      {incident.demo ? (
        <span className="pointer-events-none absolute left-2.5 top-2.5 z-[400] border border-amber-500/70 bg-zinc-950/95 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-amber-300">
          SIMULATED DEMO ROAD DATA (SCHEMATIC)
        </span>
      ) : null}
    </div>
  );
}
