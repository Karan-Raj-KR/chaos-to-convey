import type { LatLngTuple } from "./routing";
import type {
  DispatchDecision,
  RouteReport,
  RouteVeto,
  SosIntake,
  StockAllocation,
  Supplies,
  TriageReport,
  WeatherSnapshot,
} from "./types";

export interface SwarmApiResponse {
  mode: "LIVE" | "DEGRADED" | "DEMO";
  triage: TriageReport;
  weather: WeatherSnapshot;
  vetoes: RouteVeto[];
  allocation: StockAllocation;
  decision: DispatchDecision;
}

export interface ConvoyHistoryEntry {
  id: string;
  timestamp: string;
  locality: string;
  priority: TriageReport["priority"];
  status: DispatchDecision["status"];
  routeId: string | null;
  cargoSummary: string;
}

export interface ReliefHubInfo {
  hubId: string;
  name: string;
  sector: string;
  coords: LatLngTuple;
  role: "PRIMARY" | "STAGING";
  status: "ONLINE" | "STANDBY";
}

export const BENGALURU_HUB = {
  hubId: "BLR-RELIEF",
  name: "Victoria Hospital EOC",
  coords: [12.9634, 77.5737] as LatLngTuple,
  stock: {
    insulinPacks: 1,
    rescueBoats: 2,
    foodCrates: 3,
  } satisfies Supplies,
} as const;

export const BENGALURU_HUBS: readonly ReliefHubInfo[] = [
  {
    hubId: "BLR-RELIEF",
    name: "Victoria Hospital EOC",
    sector: "Central City Market",
    coords: [12.9634, 77.5737],
    role: "PRIMARY",
    status: "ONLINE",
  },
  {
    hubId: "BLR-SOUTH",
    name: "St. John's Trauma Depot",
    sector: "Koramangala 2nd Block",
    coords: [12.9296, 77.6203],
    role: "STAGING",
    status: "STANDBY",
  },
  {
    hubId: "BLR-EAST",
    name: "HAL Command Staging",
    sector: "Old Airport Rd",
    coords: [12.9592, 77.648],
    role: "STAGING",
    status: "STANDBY",
  },
] as const;

export const BENGALURU_CENTER: LatLngTuple = [12.9516, 77.5846];

export interface FloodPreset {
  id: string;
  code: string;
  label: string;
  locality: string;
  summary: string;
  intake: SosIntake;
}

export const FLOOD_PRESETS: readonly FloodPreset[] = [
  {
    id: "kengeri-medical",
    code: "P-01",
    label: "Kengeri Underpass Medical",
    locality: "Kengeri",
    summary: "Diabetic emergency + underpass surge",
    intake: {
      sosText:
        "Kengeri underpass fully flooded! Elderly diabetic patient trapped near junction, need 2 insulin packs, 1 rescue boat and 2 food crates ASAP.",
      languageHint: "en",
      routes: [
        {
          id: "kengeri-up",
          directions: "Kengeri via Mysore Rd Underpass",
          condition: "FLOODED",
          note: "4ft storm surge reported inside Kengeri railway underpass",
        },
        {
          id: "nice-bypass",
          directions: "Kengeri via NICE Peripheral Link",
          condition: "CLEAR",
        },
      ],
    },
  },
  {
    id: "mysore-bridge",
    code: "P-02",
    label: "Mysore Rd Bridge Collapse",
    locality: "Mysore Road",
    summary: "Nayandahalli washout + rooftop rescue",
    intake: {
      sosText:
        "Mysore Road Nayandahalli bridge approach washed out! 6 people stranded on rooftop, send 2 rescue boats and 3 food crates immediately.",
      languageHint: "en",
      routes: [
        {
          id: "mysore-bridge",
          directions: "Mysore Rd via Nayandahalli Bridge",
          condition: "CLOSED",
          note: "Bridge expansion joint compromised by Vrishabhavathi overflow",
        },
        {
          id: "magadi-chord",
          directions: "Mysore Rd via Magadi-Chord Bypass",
          condition: "CLEAR",
        },
      ],
    },
  },
  {
    id: "bellandur-waterlog",
    code: "P-03",
    label: "Bellandur Waterlogging",
    locality: "Bellandur",
    summary: "Hinglish SOS + Ecospace flood",
    intake: {
      sosText:
        "Bellandur mein family phanse! Need 2 insulin packs, 1 rescue boat and 2 food crates ASAP.",
      languageHint: "hinglish",
      routes: [
        {
          id: "underpass",
          directions: "Bellandur via Ecospace Underpass",
          condition: "FLOODED",
          note: "Lake overflow blocking underpass ramp",
        },
        {
          id: "overpass",
          directions: "Bellandur via ORR Elevated Flyover",
          condition: "CLEAR",
        },
      ],
    },
  },
] as const;

export const DEFAULT_CUSTOM_ROUTES: RouteReport[] = [
  {
    id: "primary-up",
    directions: "Primary Corridor via Underpass",
    condition: "FLOODED",
    note: "Stormwater accumulation reported on low-lying stretch",
  },
  {
    id: "elevated-alt",
    directions: "Alternate Corridor via Elevated Flyover",
    condition: "CLEAR",
  },
];

export interface LocalityGeo {
  name: string;
  target: LatLngTuple;
  hazardPolygon: LatLngTuple[];
  hazardLabel: string;
  safeWaypoints: LatLngTuple[];
  vetoedWaypoints: LatLngTuple[];
}

export const LOCALITY_GEO_MAP: Record<string, LocalityGeo> = {
  Kengeri: {
    name: "Kengeri",
    target: [12.9141, 77.4856],
    hazardPolygon: [
      [12.928, 77.498],
      [12.925, 77.513],
      [12.912, 77.511],
      [12.915, 77.495],
    ],
    hazardLabel: "Kengeri Railway Underpass Surge",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [12.898, 77.548],
      [12.8855, 77.515],
      [12.9141, 77.4856],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [12.944, 77.535],
      [12.9245, 77.503],
      [12.9141, 77.4856],
    ],
  },
  "Mysore Road": {
    name: "Mysore Road",
    target: [12.9426, 77.5218],
    hazardPolygon: [
      [12.952, 77.528],
      [12.948, 77.542],
      [12.934, 77.539],
      [12.939, 77.523],
    ],
    hazardLabel: "Vrishabhavathi / Nayandahalli Washout",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [12.9742, 77.5428],
      [12.9615, 77.5215],
      [12.9426, 77.5218],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [12.9485, 77.544],
      [12.9426, 77.5218],
    ],
  },
  Bellandur: {
    name: "Bellandur",
    target: [12.9279, 77.6762],
    hazardPolygon: [
      [12.937, 77.668],
      [12.934, 77.684],
      [12.921, 77.682],
      [12.924, 77.666],
    ],
    hazardLabel: "Bellandur Ecospace Flood Basin",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [12.934, 77.619],
      [12.9165, 77.649],
      [12.9279, 77.6762],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [12.948, 77.638],
      [12.9265, 77.6725],
      [12.9279, 77.6762],
    ],
  },
  Koramangala: {
    name: "Koramangala",
    target: [12.9352, 77.6245],
    hazardPolygon: [
      [12.941, 77.621],
      [12.939, 77.634],
      [12.928, 77.632],
      [12.931, 77.619],
    ],
    hazardLabel: "ST Bed / Ejipura Waterlogging",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [12.952, 77.606],
      [12.9352, 77.6245],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [12.939, 77.618],
      [12.9352, 77.6245],
    ],
  },
  "Silk Board": {
    name: "Silk Board",
    target: [12.9177, 77.6238],
    hazardPolygon: [
      [12.924, 77.618],
      [12.922, 77.631],
      [12.912, 77.629],
      [12.914, 77.617],
    ],
    hazardLabel: "Silk Board Junction Flood Basin",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [12.927, 77.596],
      [12.9177, 77.6238],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [12.935, 77.615],
      [12.9177, 77.6238],
    ],
  },
  Whitefield: {
    name: "Whitefield",
    target: [12.9698, 77.7499],
    hazardPolygon: [
      [12.978, 77.735],
      [12.976, 77.752],
      [12.962, 77.749],
      [12.965, 77.734],
    ],
    hazardLabel: "Varthur / Kundalahalli Overflow",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [12.982, 77.656],
      [12.988, 77.721],
      [12.9698, 77.7499],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [12.958, 77.688],
      [12.9698, 77.7499],
    ],
  },
  Yelahanka: {
    name: "Yelahanka",
    target: [13.1007, 77.5963],
    hazardPolygon: [
      [13.098, 77.588],
      [13.095, 77.606],
      [13.081, 77.603],
      [13.084, 77.587],
    ],
    hazardLabel: "Yelahanka Lake Spillway Surge",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [13.025, 77.575],
      [13.1007, 77.5963],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [13.035, 77.598],
      [13.1007, 77.5963],
    ],
  },
  Hebbal: {
    name: "Hebbal",
    target: [13.0358, 77.597],
    hazardPolygon: [
      [13.043, 77.59],
      [13.041, 77.605],
      [13.029, 77.603],
      [13.031, 77.588],
    ],
    hazardLabel: "Hebbal Flyover Loop Waterlogging",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [13.005, 77.568],
      [13.0358, 77.597],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [13.008, 77.592],
      [13.0358, 77.597],
    ],
  },
  Indiranagar: {
    name: "Indiranagar",
    target: [12.9784, 77.6408],
    hazardPolygon: [
      [12.984, 77.634],
      [12.982, 77.648],
      [12.971, 77.646],
      [12.973, 77.632],
    ],
    hazardLabel: "Domlur / 100ft Rd Drain Overflow",
    safeWaypoints: [
      BENGALURU_HUB.coords,
      [12.979, 77.608],
      [12.9784, 77.6408],
    ],
    vetoedWaypoints: [
      BENGALURU_HUB.coords,
      [12.963, 77.628],
      [12.9784, 77.6408],
    ],
  },
};

export function resolveLocalityGeo(locality: string | null | undefined): LocalityGeo {
  if (locality && LOCALITY_GEO_MAP[locality]) {
    return LOCALITY_GEO_MAP[locality];
  }
  if (locality) {
    const normalized = locality.toLowerCase();
    for (const [key, geo] of Object.entries(LOCALITY_GEO_MAP)) {
      if (normalized.includes(key.toLowerCase())) {
        return geo;
      }
    }
  }
  return LOCALITY_GEO_MAP.Bellandur!;
}
