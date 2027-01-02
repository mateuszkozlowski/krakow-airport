import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { recentDays } from "@/lib/weather/days";
import { getPublicWeather } from "@/lib/weather/public-snapshot";
import type { Locale } from "@/lib/weather/model";
import { renderClaudePreview } from "@/lib/weather/claude-preview";
import { weatherShareSelection } from "@/lib/weather/share";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const locale: Locale =
    new URL(request.url).searchParams.get("lang") === "en" ? "en" : "pl";
  const [snapshot, days] = await Promise.all([getPublicWeather(), recentDays()]);
  const now = Date.now();
  const filename = locale === "pl" ? "nowa.html" : "home.html";
  const template = await readFile(
    join(process.cwd(), "prototypes", "claude", filename),
    "utf8",
  );
  const url = new URL(request.url);
  const selection = weatherShareSelection({
    at: url.searchParams.get("at") ?? undefined,
    operation: url.searchParams.get("operation") ?? undefined,
  });
  const html = renderClaudePreview(snapshot, now, locale, template, {
    days,
    requested: selection.requested,
    initialAt: selection.at,
    operation: selection.operation,
  });
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
