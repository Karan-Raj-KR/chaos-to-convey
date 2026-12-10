import { fetchBengaluruWeather, fetchChennaiWeather } from "@/lib/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const city = new URL(request.url).searchParams.get("city")?.toLowerCase();
  const weather =
    city === "bengaluru" ? await fetchBengaluruWeather() : await fetchChennaiWeather();
  return Response.json(weather, {
    headers: { "Cache-Control": "no-store" },
  });
}
