import { getPublicWeather } from "@/lib/weather/public-snapshot";
export const runtime = "nodejs";
export async function GET() {
  return Response.json(await getPublicWeather(), {
    headers: { "Cache-Control": "no-store" },
  });
}
