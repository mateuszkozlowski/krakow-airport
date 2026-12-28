import { createHash, timingSafeEqual } from "node:crypto";
import { readStats } from "@/lib/app/stats";
import { statsPage } from "@/lib/app/stats-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sha = (s: string) => createHash("sha256").update(s).digest();

/** Owner's view. The browser asks for the password; any user name will do. */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Content-Type": "text/html; charset=utf-8" };
  const secret = process.env.STATS_PASSWORD;
  if (!secret || secret.length < 16) return new Response("STATS_PASSWORD is not configured", { status: 503, headers });
  const auth = request.headers.get("authorization") ?? "";
  const given = auth.startsWith("Basic ") ? Buffer.from(auth.slice(6), "base64").toString().split(":").slice(1).join(":") : "";
  if (!timingSafeEqual(sha(given), sha(secret)))
    return new Response("Podaj hasło.", { status: 401, headers: { ...headers, "WWW-Authenticate": 'Basic realm="KRK.flights", charset="UTF-8"' } });
  try {
    return new Response(statsPage(await readStats()), { headers });
  } catch (error) {
    console.error("App statistics unavailable", error);
    return new Response("Baza statystyk chwilowo nie odpowiada.", { status: 503, headers });
  }
}
