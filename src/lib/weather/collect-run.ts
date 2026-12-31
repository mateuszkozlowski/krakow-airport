import "server-only";
import { getWeather } from "./service";
import { collect } from "./history";
import { collectMosmix } from "./mosmix-archive";
import { archiveAviation } from "./aviation-archive";
import { sendNotifications } from "./notifications";
import { publishWeather } from "@/lib/twitter";

const dependencies = {
  getWeather,
  collect,
  collectMosmix,
  archiveAviation,
  sendNotifications,
  publishWeather,
};
export async function runCollection(deps: typeof dependencies = dependencies) {
  try {
    const deadline = Date.now() + 45000;
    const snapshot = await deps.getWeather();
    if (
      snapshot.sources.metar.state !== "fresh" &&
      snapshot.sources.taf.state !== "fresh"
    )
      return Response.json(
        { error: "No fresh aviation data" },
        { status: 503 },
      );
    // MOSMIX runs independently: an unavailable archive must not prevent
    // observations, TAF, push notifications, or publication from proceeding.
    await deps.collect(snapshot);
    const mosmix = deps.collectMosmix().catch(() => undefined);
    const aviation = deps.archiveAviation(snapshot).catch(() => undefined);
    const notifications = await deps.sendNotifications(snapshot, deadline);
    const publication = await deps.publishWeather(snapshot);
    await Promise.all([mosmix, aviation]);
    return Response.json(
      { collected: true, notifications, publication },
      {
        status: notifications.failed ? 503 : 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return Response.json(
      { error: "Collection failed; retry later" },
      { status: 503 },
    );
  }
}
