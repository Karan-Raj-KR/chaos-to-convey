import { z } from "zod";

export type LatLngTuple = [number, number];

export interface RoadRouteResult {
  coordinates: LatLngTuple[];
  distanceKm: number;
  durationMin: number;
  source: "OSRM" | "FALLBACK";
}

const osrmResponseSchema = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        distance: z.number().nonnegative(),
        duration: z.number().nonnegative(),
        geometry: z.object({
          type: z.literal("LineString"),
          coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
        }),
      }),
    )
    .min(1),
});

const routeCache = new Map<string, RoadRouteResult>();

export function haversineKm(a: LatLngTuple, b: LatLngTuple): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

function polylineDistanceKm(points: LatLngTuple[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev && curr) total += haversineKm(prev, curr);
  }
  return total;
}

export async function fetchRoadRoute(
  waypoints: LatLngTuple[],
  fallbackWaypoints?: LatLngTuple[],
): Promise<RoadRouteResult> {
  const fallback = fallbackWaypoints ?? waypoints;
  if (waypoints.length < 2) {
    const dist = polylineDistanceKm(fallback);
    return {
      coordinates: fallback,
      distanceKm: dist,
      durationMin: Math.max(1, Math.round((dist / 22) * 60)),
      source: "FALLBACK",
    };
  }

  const cacheKey = waypoints.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join(";");
  const cached = routeCache.get(cacheKey);
  if (cached) return cached;

  const coordString = waypoints.map(([lat, lng]) => `${lng},${lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      throw new Error(`OSRM HTTP ${response.status}`);
    }
    const json: unknown = await response.json();
    const parsed = osrmResponseSchema.parse(json);
    const primary = parsed.routes[0]!;
    const coordinates: LatLngTuple[] = primary.geometry.coordinates.map(([lng, lat]) => [
      lat,
      lng,
    ]);
    const result: RoadRouteResult = {
      coordinates,
      distanceKm: Number((primary.distance / 1000).toFixed(1)),
      durationMin: Math.max(1, Math.round(primary.duration / 60)),
      source: "OSRM",
    };
    routeCache.set(cacheKey, result);
    return result;
  } catch (error) {
    console.warn(
      "OSRM driving route fallback triggered",
      error instanceof Error ? error.name : "UnknownError",
    );
    const dist = Number(polylineDistanceKm(fallback).toFixed(1));
    return {
      coordinates: fallback,
      distanceKm: dist,
      durationMin: Math.max(1, Math.round((dist / 22) * 60)),
      source: "FALLBACK",
    };
  }
}
