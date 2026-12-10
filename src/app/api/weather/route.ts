import { fetchBengaluruWeather } from "@/lib/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const weather = await fetchBengaluruWeather();
  return Response.json(weather, {
    headers: { "Cache-Control": "no-store" },
  });
}
