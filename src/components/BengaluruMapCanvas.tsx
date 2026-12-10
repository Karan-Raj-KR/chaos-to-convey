"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import {
  BENGALURU_CENTER,
  BENGALURU_HUBS,
  resolveLocalityGeo,
  type SwarmApiResponse,
} from "@/lib/bengaluru-data";
import { fetchRoadRoute, type RoadRouteResult } from "@/lib/routing";
import type { RouteReport } from "@/lib/types";

export interface MapRouteTelemetry {
  detour: RoadRouteResult | null;
  vetoed: RoadRouteResult | null;
}

interface BengaluruMapCanvasProps {
  activeLocality: string | null | undefined;
  routes: RouteReport[];
  result: SwarmApiResponse | null;
  onRouteTelemetry?: (telemetry: MapRouteTelemetry) => void;
}

function buildPopupElement(
  title: string,
  lines: string[],
  color?: string,
): HTMLElement {
  const container = document.createElement("div");
  container.style.fontSize = "11px";
  container.style.lineHeight = "1.45";
  if (color) {
    container.style.color = color;
  }

  const strong = document.createElement("strong");
  strong.textContent = title;
  container.appendChild(strong);

  for (const line of lines) {
    container.appendChild(document.createElement("br"));
    container.appendChild(document.createTextNode(line));
  }
  return container;
}

export default function BengaluruMapCanvas({
  activeLocality,
  routes,
  result,
  onRouteTelemetry,
}: BengaluruMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onRouteTelemetryRef = useRef(onRouteTelemetry);

  useEffect(() => {
    onRouteTelemetryRef.current = onRouteTelemetry;
  }, [onRouteTelemetry]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: BENGALURU_CENTER,
      zoom: 12,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const layers = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layers;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layers = layerGroupRef.current;
    if (!map || !layers) return;

    let cancelled = false;

    const renderMapOverlays = async () => {
      const localityName = result?.triage.locality ?? activeLocality;
      const geo = resolveLocalityGeo(localityName);

      const hasVetoOrFlood =
        (result?.vetoes.length ?? 0) > 0 ||
        routes.some((route) => route.condition !== "CLEAR");

      const [detourRoute, vetoedRoute] = await Promise.all([
        localityName
          ? fetchRoadRoute(geo.safeWaypoints, geo.safeWaypoints)
          : Promise.resolve(null),
        localityName && hasVetoOrFlood
          ? fetchRoadRoute(geo.vetoedWaypoints, geo.vetoedWaypoints)
          : Promise.resolve(null),
      ]);

      if (cancelled) return;
      onRouteTelemetryRef.current?.({ detour: detourRoute, vetoed: vetoedRoute });

      layers.clearLayers();

      // 1. Bengaluru Relief Hub Pins
      for (const hub of BENGALURU_HUBS) {
        const isPrimary = hub.role === "PRIMARY";
        const hubMarker = L.circleMarker(hub.coords, {
          radius: isPrimary ? 8 : 5,
          color: isPrimary ? "#FAFAFA" : "#A1A1AA",
          weight: isPrimary ? 2.5 : 1.5,
          fillColor: "#09090B",
          fillOpacity: 1,
        });
        hubMarker.bindPopup(
          buildPopupElement(`${hub.hubId} // ${hub.name}`, [
            `${hub.sector} (${hub.role})`,
            `${hub.coords[0].toFixed(4)}°N, ${hub.coords[1].toFixed(4)}°E`,
          ]),
        );
        hubMarker.addTo(layers);
      }

      // 2. Crimson Hazard Polygon & OSRM Vetoed Flooded Road Route
      const vetoReason =
        result?.vetoes.map((v) => `${v.routeId}: ${v.reason}`).join(" | ") ||
        routes
          .filter((r) => r.condition !== "CLEAR")
          .map((r) => `${r.id}: ${r.condition}`)
          .join(" | ") ||
        "Flood risk sector";

      if (hasVetoOrFlood) {
        const polygon = L.polygon(geo.hazardPolygon, {
          color: "#EF4444",
          weight: 1.5,
          fillColor: "#EF4444",
          fillOpacity: 0.18,
          dashArray: "4 4",
        });
        polygon.bindPopup(
          buildPopupElement(
            "VETO // HAZARD ZONE",
            [geo.hazardLabel, vetoReason],
            "#FCA5A5",
          ),
        );
        polygon.addTo(layers);

        if (vetoedRoute) {
          const vetoedLine = L.polyline(vetoedRoute.coordinates, {
            color: "#EF4444",
            weight: 3,
            opacity: 0.85,
            dashArray: "8 6",
          });
          vetoedLine.bindPopup(
            buildPopupElement(
              `VETOED CORRIDOR (${vetoedRoute.source})`,
              [
                `${vetoedRoute.distanceKm} km · ~${vetoedRoute.durationMin} min`,
                vetoReason,
              ],
              "#FCA5A5",
            ),
          );
          vetoedLine.addTo(layers);
        }
      }

      // 3. Operator-Cleared OSRM Road Detour Polyline (Glowing Emerald Solid on DISPATCH)
      const dispatchDecision =
        result?.decision.status === "DISPATCH" ? result.decision : null;
      const isHold = result?.decision.status === "HOLD";

      if (detourRoute) {
        if (dispatchDecision) {
          L.polyline(detourRoute.coordinates, {
            color: "#10B981",
            weight: 9,
            opacity: 0.24,
          }).addTo(layers);

          const convoyLine = L.polyline(detourRoute.coordinates, {
            color: "#10B981",
            weight: 3.5,
            opacity: 0.98,
          });
          convoyLine.bindPopup(
            buildPopupElement(
              `OPERATOR-CLEARED DETOUR (${detourRoute.source})`,
              [
                dispatchDecision.manifest.route,
                `${detourRoute.distanceKm} km · ~${detourRoute.durationMin} min · ${dispatchDecision.manifest.priority}`,
              ],
              "#6EE7B7",
            ),
          );
          convoyLine.addTo(layers);
        } else if (!isHold && localityName) {
          const previewLine = L.polyline(detourRoute.coordinates, {
            color: "#A1A1AA",
            weight: 2.5,
            opacity: 0.65,
          });
          previewLine.bindPopup(
            buildPopupElement(`CANDIDATE BYPASS (${detourRoute.source})`, [
              `${detourRoute.distanceKm} km · ~${detourRoute.durationMin} min`,
            ]),
          );
          previewLine.addTo(layers);
        }
      }

      // 4. Incident Target Pin
      if (localityName) {
        const targetColor = dispatchDecision
          ? "#10B981"
          : isHold
            ? "#EF4444"
            : "#F59E0B";
        const targetMarker = L.circleMarker(geo.target, {
          radius: 8,
          color: targetColor,
          weight: 2.5,
          fillColor: targetColor,
          fillOpacity: 0.3,
        });
        targetMarker.bindPopup(
          buildPopupElement(`TARGET // ${geo.name.toUpperCase()}`, [
            `${geo.target[0].toFixed(4)}°N, ${geo.target[1].toFixed(4)}°E`,
            `STATUS: ${result?.decision.status ?? "STANDBY TRIAGE"}`,
          ]),
        );
        targetMarker.addTo(layers);

        const allPoints = [
          geo.target,
          BENGALURU_HUBS[0]!.coords,
          ...(detourRoute?.coordinates ?? geo.safeWaypoints),
          ...(vetoedRoute?.coordinates ?? []),
        ];
        const bounds = L.latLngBounds(allPoints);
        const isDesktop = window.innerWidth >= 1024;
        map.fitBounds(bounds, {
          paddingTopLeft: isDesktop ? [376, 76] : [28, 28],
          paddingBottomRight: isDesktop ? [416, 40] : [28, 28],
          maxZoom: 13,
          animate: true,
        });
      } else {
        map.setView(BENGALURU_CENTER, 12, { animate: true });
      }
    };

    void renderMapOverlays();

    return () => {
      cancelled = true;
    };
  }, [activeLocality, routes, result]);

  return (
    <div
      ref={containerRef}
      aria-label="Live Bengaluru OpenStreetMap tactical flood and road routing map"
      className="h-full w-full bg-[#09090B]"
    />
  );
}
