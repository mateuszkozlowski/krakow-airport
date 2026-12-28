import { appRelease } from "@/lib/app/release";
import { addDownload, mayCount } from "@/lib/app/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Counts the click and hands over the file. A broken counter never blocks the download. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!/bot|crawl|spider|preview|facebookexternalhit/i.test(request.headers.get("user-agent") ?? "")) {
    try {
      if (await mayCount(request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown")) await addDownload(url.searchParams.get("z"));
    } catch (error) {
      console.error("Download not counted", error);
    }
  }
  return new Response(null, {
    status: 302,
    headers: { Location: appRelease.channel === "play" ? appRelease.play : appRelease.file, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
