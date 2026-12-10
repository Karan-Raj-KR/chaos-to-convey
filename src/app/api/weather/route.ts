import { isDemoOnly } from "@/lib/deployment";
import { demoWeather } from "@/lib/fallbacks/swarm";
import { fetchBengaluruWeather, fetchChennaiWeather } from "@/lib/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  if (isDemoOnly()) return Response.json(demoWeather, { headers: { "Cache-Control": "no-store" } });
  const city = new URL(request.url).searchParams.get("city")?.toLowerCase();
  const weather =
    city === "bengaluru" ? await fetchBengaluruWeather() : await fetchChennaiWeather();
  return Response.json(weather, {
    headers: { "Cache-Control": "no-store" },
  });
}
