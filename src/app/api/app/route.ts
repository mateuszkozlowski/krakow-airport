import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { claudeRoute } from "@/lib/claude-routes";
import { appPage, type AppForecast } from "@/lib/weather/app-forecast";
import { recentDays } from "@/lib/weather/days";
import { getPublicWeather } from "@/lib/weather/public-snapshot";
import { warningsFor } from "@/lib/weather/imgw";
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
      recentDays(),
    ]);
    const now = Date.now();
    const body: AppForecast = {
      version: 1,
      generatedAt: new Date(now).toISOString(),
      observedAt: snapshot.observed?.at ?? null,
      ...appPage(snapshot, now, locale, template, graphics, days),
      days,
      reports: airportReports(snapshot, locale, now),
      warnings: warningsFor(snapshot, locale, now),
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
