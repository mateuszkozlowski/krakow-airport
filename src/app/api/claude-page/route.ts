import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { claudeRoute } from "@/lib/claude-routes";
import {
  decorateClaudeDocument,
  renderClaudePreview,
} from "@/lib/weather/claude-preview";
import { recentDays } from "@/lib/weather/days";
import { getPublicWeather } from "@/lib/weather/public-snapshot";
import { getQuality } from "@/lib/weather/history";
import { applyLiveQuality } from "@/lib/weather/claude-quality";
import { weatherShareSelection } from "@/lib/weather/share";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const path = request.headers.get("x-krk-design-path") ?? "";
  const route = claudeRoute(path);
  if (!route) {
    const locale = request.headers.get("x-krk-locale") === "en" ? "en" : "pl";
    const missing = await readFile(
      join(
        process.cwd(),
        "prototypes",
        "claude",
        locale === "pl" ? "404.html" : "404-en.html",
      ),
      "utf8",
    );
    return new Response(
      decorateClaudeDocument(missing, locale, {
        production: true,
        gaId: process.env.NEXT_PUBLIC_GA4_KEY,
      }),
      {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
        },
      },
    );
  }
  const template = await readFile(
    join(process.cwd(), "prototypes", "claude", route.filename),
    "utf8",
  );
  const gaId = process.env.NEXT_PUBLIC_GA4_KEY;
  const options = {
    production: true,
    path: route.path,
    search: new URL(request.url).search,
    alternate: route.alternate,
    kind: route.kind,
    gaId,
  };
  let html;
  if (route.kind === "home") {
    const url = new URL(request.url);
    const selection = weatherShareSelection({
      at: url.searchParams.get("at") ?? undefined,
      operation: url.searchParams.get("operation") ?? undefined,
    });
    const [snapshot, days] = await Promise.all([getPublicWeather(), recentDays()]);
    html = renderClaudePreview(
      snapshot,
      Date.now(),
      route.locale,
      template,
      {
        ...options,
        days,
        requested: selection.requested,
        initialAt: selection.at,
        operation: selection.operation,
      },
    );
  } else {
    const page =
      route.kind === "quality"
        ? applyLiveQuality(template, route.locale, await getQuality())
        : template;
    html = decorateClaudeDocument(page, route.locale, options);
  }
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
