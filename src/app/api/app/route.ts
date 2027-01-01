import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cached } from "@/lib/cache";
import { claudeRoute } from "@/lib/claude-routes";
import { appPage, fetchAppDays, type AppForecast } from "@/lib/weather/app-forecast";
import { getPublicWeather } from "@/lib/weather/public-snapshot";
import { airportReports } from "@/lib/weather/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public data for the Android app: only the language comes from the request.
export async function GET(request: Request) {
  const locale = new URL(request.url).searchParams.get("locale") === "en" ? "en" : "pl";
  const route = claudeRoute(`/${locale}`);
  if (!route) return Response.json({ error: "unavailable" }, { status: 503 });
  try {
    const [snapshot, template, graphics, days] = await Promise.all([
      getPublicWeather(),
      readFile(join(process.cwd(), "prototypes", "claude", route.filename), "utf8"),
      readFile(join(process.cwd(), "public", "claude-preview", "grafika.js"), "utf8"),
      cached("mosmix-days", fetchAppDays, 12 * 3600, 1800).catch((error) => {
        console.error("Ten-day forecast unavailable", error);
        return null;
      }),
    ]);
    const now = Date.now();
    // Four runs a day. An old run must not be shown as a forecast.
    const recent = days && now - Date.parse(days.data.issued) < 18 * 3600000 ? days.data : null;
    const body: AppForecast = {
      version: 1,
      generatedAt: new Date(now).toISOString(),
      observedAt: snapshot.observed?.at ?? null,
      ...appPage(snapshot, now, locale, template, graphics),
      days: recent && { from: recent.from, hours: recent.hours },
      reports: airportReports(snapshot, locale, now),
    };
    return Response.json(body, {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=120",
        "Vercel-CDN-Cache-Control": "public, s-maxage=120, stale-while-revalidate=120",
      },
    });
  } catch (error) {
    console.error("App forecast failed", error);
    return Response.json(
      { error: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
