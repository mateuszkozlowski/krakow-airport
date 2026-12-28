import { addPing, mayCount, readPing } from "@/lib/app/stats";
import { BodyTooLarge, limitedJson } from "@/lib/http-body";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const answer = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** Anonymous counters from the Android app, sent only after the user agreed. */
export async function POST(request: Request) {
  try {
    const ping = readPing(await limitedJson(request, 1000));
    if (!ping) return answer(400);
    if (!(await mayCount(request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown"))) return answer(429);
    await addPing(ping);
    return answer(204);
  } catch (error) {
    return answer(error instanceof BodyTooLarge ? 413 : error instanceof SyntaxError ? 400 : 503);
  }
}
