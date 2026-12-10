import { exercise } from "../chennai";
import type { SosIntake, TriageReport, WeatherSnapshot } from "../types";

const neighborhoods = [
  // Chennai flood zones
  ["Velachery", /\bvelachery\b|வேளச்சேரி/iu],
  ["Adyar", /\badyar\b|அடையாறு/iu],
  ["T Nagar", /\bt\.?\s*nagar\b|தி\.?\s*நகர்/iu],
  ["Saidapet", /\bsaidapet\b|சைதாப்பೇட்டை|சைதாப்பேட்டை/iu],
  ["Madipakkam", /\bmadipakkam\b|மடிப்பாக்கம்/iu],
  ["Tambaram", /\btambaram\b|தாம்பரம்/iu],
  ["Guindy", /\bguindy\b|கிண்டி/iu],
  ["Anna Nagar", /\banna\s*nagar\b|அண்ணா\s*நகர்/iu],
  ["Chromepet", /\bchromepet\b|குரோம்பேட்டை/iu],
  // Bengaluru flood zones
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

const wordNumbers: Record<string, number> = {
  one: 1,
  ek: 1,
  onnu: 1,
  oru: 1,
  ಒಂದು: 1,
  ஒரு: 1,
  two: 2,
  do: 2,
  rendu: 2,
  ಎರಡು: 2,
  இரண்டு: 2,
  three: 3,
  teen: 3,
  moonu: 3,
  ಮೂರು: 3,
  மூன்று: 3,
  four: 4,
  char: 4,
  naalu: 4,
  ನಾಲ್ಕು: 4,
  நான்கு: 4,
};

function parseNativeDigits(raw: string): number {
  const normalized = raw
    .replace(/[೦-೯]/gu, (d) => String(d.charCodeAt(0) - "೦".charCodeAt(0)))
    .replace(/[௦-௯]/gu, (d) => String(d.charCodeAt(0) - 0x0be6));
  return Number(normalized);
}

function requestedQuantity(text: string, item: RegExp): number {
  const match = item.exec(text);
  if (!match) return 0;
  const prefix = text.slice(0, match.index).trimEnd();
  const digitMatch = prefix.match(/(?:^|\s)([0-9೦-೯௦-௯]{1,3})$/u)?.[1];
  if (digitMatch !== undefined) {
    return parseNativeDigits(digitMatch);
  }
  const wordMatch = prefix.split(/\s+/).pop()?.toLowerCase();
  if (wordMatch && Object.hasOwn(wordNumbers, wordMatch)) {
    return wordNumbers[wordMatch]!;
  }
  return 1;
}

export function ruleBasedTriage({ sosText }: SosIntake): TriageReport {
  const insulinCount = requestedQuantity(
    sosText,
    /\binsulin(?:\s+packs?)?\b|ಇನ್ಸುಲಿನ್|இன்சுலின்(?:\s*பேக்)?/iu,
  );
  const boatCount = requestedQuantity(
    sosText,
    /\b(?:rescue\s+)?boats?\b|\bnaav\b|\bpadagu\b|ದೋಣಿ|மீட்புப்?\s*படகு|படகு/iu,
  );
  const foodCount = requestedQuantity(
    sosText,
    /\bfood(?:\s+crates?)?\b|\bkhana\b|\bunavu\b|\bsapadu\b|ಆಹಾರ|உணவு(?:\s*ப்?\s*பெட்டி)?/iu,
  );

  const requiredSupplies = {
    insulinPacks: insulinCount,
    rescueBoats: boatCount,
    foodCrates: foodCount,
  };
  const incidentType =
    requiredSupplies.insulinPacks > 0 || /\b(diabetic|dialysis|oxygen)\b/iu.test(sosText)
      ? "MEDICAL"
      : requiredSupplies.rescueBoats > 0
        ? "FLOOD_RESCUE"
        : requiredSupplies.foodCrates > 0
          ? "SUPPLIES"
          : "UNKNOWN";
  const locality =
    neighborhoods.find(([, expression]) => expression.test(sosText))?.[0] ?? null;
  const isUrgentP1 =
    incidentType === "MEDICAL" ||
    /\b(trapped|phans(?:e|a)|f[e]?ns[ea]|asap|emergency|pregnant|stranded|critical|maatikitom|avasaram)\b|ಸಿಲುಕ|ತುರ್ತು|சிக்கியிருக்கோம்|அவசரம்/iu.test(
      sosText,
    );
  const priority = isUrgentP1 ? "P1" : incidentType === "UNKNOWN" ? "P3" : "P2";

  return {
    locality,
    priority,
    incidentType,
    affectedCount: null,
    requiredSupplies,
    triageReasoning: locality
      ? `Rule-based fallback matched ${locality} (${priority} ${incidentType}).`
      : `Rule-based fallback could not match a locality (${priority} ${incidentType}).`,
  };
}

export const demoIntake: SosIntake = {
  sosText: exercise.sosText,
  languageHint: exercise.languageHint,
  routes: exercise.roads,
};

export const demoWeather: WeatherSnapshot = {
  source: "DEMO",
  time: "2026-12-10T06:30:00.000Z",
  interval: 900,
  temperature_2m: 24.8,
  relative_humidity_2m: 91,
  precipitation: 3.5,
  rain: 3.5,
  weather_code: 63,
  wind_speed_10m: 22,
};
