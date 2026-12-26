import "server-only";
import { hasStorage, storage } from "@/lib/cache";
import { collect } from "./history";
import { getWeather } from "./service";
import { verifyHistoryWorkflow } from "./history-auth";

export const historyDependencies = {
  verify: verifyHistoryWorkflow as (
    authorization: string | null,
  ) => Promise<{ runId: string } | null>,
  hasStorage,
  storage,
  getWeather,
  collect,
  now: Date.now,
};

// Explicit dependencies allow real token verification and storage to be tested
// without any request to the live airport providers or subscriber systems.
export async function collectScheduledHistory(
  request: Request,
  deps = historyDependencies,
) {
  const principal = await deps.verify(request.headers.get("authorization"));
  if (!principal) return new Response(null, { status: 401 });
  if (!deps.hasStorage()) return Response.json({ error: "History storage unavailable" }, { status: 503 });
  const slot = Math.floor(deps.now() / 1800000);
  const lock = `krk:v2:history-schedule:${slot}`;
  try {
    const reserved = await deps.storage<string | null>("SET", lock, principal.runId, "NX", "EX", 7200);
    if (reserved !== "OK") return Response.json({ collected: false, reason: "already collected" }, { headers: { "Cache-Control": "no-store" } });
    try {
      const snapshot = await deps.getWeather({ aviationOnly: true });
      if (snapshot.sources.metar.state !== "fresh" && snapshot.sources.taf.state !== "fresh")
        throw new Error("Fresh aviation data unavailable");
      await deps.collect(snapshot);
      return Response.json({ collected: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      await deps.storage("EVAL", "if redis.call('GET',KEYS[1]) == ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0", 1, lock, principal.runId).catch(() => undefined);
      throw error;
    }
  } catch {
    return Response.json({ error: "History collection failed" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
