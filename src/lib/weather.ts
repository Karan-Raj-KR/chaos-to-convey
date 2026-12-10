import { z } from "zod";
import { cityCenter } from "./chennai";
import { currentWeatherSchema } from "./schemas";
import type { WeatherSnapshot } from "./types";
import { errorName } from "@/lib/errors";

const forecastSchema = z.object({
  current: currentWeatherSchema.extend({
    time: z.iso.datetime({ local: true }),
  }),
});

async function fetchWeather(
  [latitude, longitude]: [number, number],
  city: string,
): Promise<WeatherSnapshot> {
  const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
  forecastUrl.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current:
      "temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m",
    timezone: "GMT",
  }).toString();
  try {
    const response = await fetch(forecastUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const payload: unknown = await response.json();
    const { current } = forecastSchema.parse(payload);
    const time = new Date(
      current.time.endsWith("Z") ? current.time : `${current.time}Z`,
    ).toISOString();
    const age = Date.now() - Date.parse(time);
    if (age > 2 * current.interval * 1000 || age < -current.interval * 1000) {
      throw new Error("Stale or future weather reading");
    }
    return { ...current, time, source: "LIVE" };
  } catch (error) {
    console.warn(
      `${city} weather unavailable`,
      errorName(error),
    );
    return { source: "UNAVAILABLE" };
  }
}

export const fetchChennaiWeather = () => fetchWeather(cityCenter, "Chennai");
export const fetchBengaluruWeather = () =>
  fetchWeather([12.9716, 77.5946], "Bengaluru");
