import type { SosIntake, TriageReport, WeatherSnapshot } from "../types";

const neighborhoods = [
  ["Bellandur", /\bbellandur\b|ಬೆಳ್ಳಂದೂರು|ಬೆಲ್ಲಂದೂರು/iu],
  ["Kengeri", /\bkengeri\b|ಕೆಂಗೇರಿ/iu],
  ["Mysore Road", /\bmysore\s*r(?:oa)?d\b|\bnayandahalli\b|ಮೈಸೂರು\s*ರಸ್ತೆ/iu],
  ["Koramangala", /\bkoramangala\b|ಕೋರಮಂಗಲ/iu],
  ["Silk Board", /\bsilk\s*board\b|ಸಿಲ್ಕ್\s*ಬೋರ್ಡ್/iu],
  ["Whitefield", /\bwhitefield\b|ವೈಟ್\s*ಫೀಲ್ಡ್/iu],
  ["Yelahanka", /\byelahanka\b|ಯಲಹಂಕ/iu],
  ["Hebbal", /\bhebbal\b|ಹೆಬ್ಬಾಳ/iu],
  ["Indiranagar", /\bindiranagar\b|ಇಂದಿರಾನಗರ/iu],
] as const;

function requestedQuantity(text: string, item: RegExp): number {
  const match = item.exec(text);
  if (!match) return 0;
  const quantity = text.slice(0, match.index).match(/(?:^|\s)([0-9೦-೯]{1,3})\s*$/u)?.[1];
  return quantity === undefined ? 1 : Number(quantity.replace(/[೦-೯]/gu, (digit) => (
    String(digit.charCodeAt(0) - "೦".charCodeAt(0))
  )));
}

export function ruleBasedTriage({ sosText }: SosIntake): TriageReport {
  // shortcut: exact supply keywords and five localities only, expand when offline coverage is measured.
  const requiredSupplies = {
    insulinPacks: requestedQuantity(sosText, /\binsulin\b|ಇನ್ಸುಲಿನ್/iu),
    rescueBoats: requestedQuantity(sosText, /\b(?:rescue\s+)?boats?\b|\bnaav\b|ದೋಣಿ/iu),
    foodCrates: requestedQuantity(sosText, /\bfood\b|\bkhana\b|ಆಹಾರ/iu),
  };
  const incidentType = requiredSupplies.insulinPacks > 0 ? "MEDICAL"
    : requiredSupplies.rescueBoats > 0 ? "FLOOD_RESCUE"
      : requiredSupplies.foodCrates > 0 ? "SUPPLIES" : "UNKNOWN";
  return {
    locality: neighborhoods.find(([, expression]) => expression.test(sosText))?.[0] ?? null,
    priority: incidentType === "MEDICAL" || /\b(trapped|phans(?:e|a)|f[e]?ns[ea]|asap|emergency)\b|ಸಿಲುಕ|ತುರ್ತು/iu.test(sosText)
      ? "P1" : incidentType === "UNKNOWN" ? "P3" : "P2",
    incidentType,
    affectedCount: null,
    requiredSupplies,
  };
}

export const demoIntake: SosIntake = {
  sosText: "Bellandur mein family phanse! Need 2 insulin packs, 1 rescue boat and 2 food crates ASAP.",
  languageHint: "hinglish",
  routes: [
    { id: "underpass", directions: "Bellandur via underpass", condition: "FLOODED" },
    { id: "overpass", directions: "Bellandur via outer ring road", condition: "CLEAR" },
  ],
};

export const demoWeather: WeatherSnapshot = {
  source: "DEMO",
  time: "2026-12-10T06:30:00.000Z",
  interval: 900,
  temperature_2m: 23.4,
  relative_humidity_2m: 88,
  precipitation: 2,
  rain: 2,
  weather_code: 61,
  wind_speed_10m: 15,
};
