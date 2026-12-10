import type { RouteReport, Supplies } from "./types";

export const cityCenter: [number, number] = [13.0827, 80.2707];
export const reliefHub = {
  name: "Guindy relief hub",
  id: "MAA-RELIEF",
  point: [13.008, 80.215] as [number, number],
};
export const initialStock: Supplies = {
  insulinPacks: 1,
  rescueBoats: 2,
  foodCrates: 3,
};
export const supplyLabels = {
  insulinPacks: "Insulin packs",
  rescueBoats: "Rescue boats",
  foodCrates: "Food crates",
} satisfies Record<keyof Supplies, string>;

export const exercise = {
  sosText:
    "வேளச்சேரி MRTS பக்கம் வீட்டுக்குள் தண்ணீர்! நாங்கள் சிக்கியிருக்கோம். அவசரம். 2 இன்சுலின் பேக், 1 மீட்புப் படகு, 2 உணவுப் பெட்டி வேண்டும்.",
  landmark: "Velachery MRTS station",
  pin: { lat: 12.9783, lng: 80.2188 },
  languageHint: "ta" as const,
  roads: [
    {
      id: "underpass",
      directions: "Velachery via the MRTS underpass",
      condition: "FLOODED",
    },
    {
      id: "alternate",
      directions: "Guindy to Velachery MRTS via Velachery Main Road",
      condition: "CLEAR",
    },
  ] satisfies RouteReport[],
};

export interface ChennaiLocality {
  name: string;
  point: [number, number];
  defaultRoads: RouteReport[];
}

export const CHENNAI_LOCALITIES: Record<string, ChennaiLocality> = {
  Velachery: {
    name: "Velachery",
    point: [12.9783, 80.2188],
    defaultRoads: exercise.roads,
  },
  Adyar: {
    name: "Adyar",
    point: [13.0012, 80.2565],
    defaultRoads: [
      {
        id: "kotturpuram",
        directions: "Guindy to Adyar via Kotturpuram Bridge",
        condition: "FLOODED",
        note: "Adyar river bank overflow reported.",
      },
      {
        id: "sardar-patel",
        directions: "Guindy to Adyar via Sardar Patel Road",
        condition: "CLEAR",
      },
    ],
  },
  "T Nagar": {
    name: "T Nagar",
    point: [13.0418, 80.2341],
    defaultRoads: [
      {
        id: "mambalam",
        directions: "Guindy to T Nagar via Mambalam Subway",
        condition: "FLOODED",
      },
      {
        id: "anna-salai",
        directions: "Guindy to T Nagar via Anna Salai",
        condition: "CLEAR",
      },
    ],
  },
  Saidapet: {
    name: "Saidapet",
    point: [13.0213, 80.2231],
    defaultRoads: [
      {
        id: "maraimalai",
        directions: "Guindy to Saidapet via Maraimalai Bridge",
        condition: "CLEAR",
      },
    ],
  },
  Madipakkam: {
    name: "Madipakkam",
    point: [12.9647, 80.1961],
    defaultRoads: [
      {
        id: "keelkattalai",
        directions: "Guindy to Madipakkam via Inner Ring Road",
        condition: "CLEAR",
      },
    ],
  },
  Tambaram: {
    name: "Tambaram",
    point: [12.9249, 80.1],
    defaultRoads: [
      {
        id: "gst-road",
        directions: "Guindy to Tambaram via GST Road",
        condition: "CLEAR",
      },
    ],
  },
};
