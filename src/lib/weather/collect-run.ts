import "server-only";
import { getWeather } from "./service";
import { collect } from "./history";
import { collectMosmix } from "./mosmix-archive";
import { archiveAviation } from "./aviation-archive";
import { collectFogV2 } from "./fog-v2";
import { sendNotifications } from "./notifications";
import { publishWeather } from "@/lib/twitter";
import { collectIconEu } from "./icon-archive";

const dependencies = {
  getWeather,
  collect,
  collectMosmix,
  archiveAviation,
  collectFogV2,
  sendNotifications,
  publishWeather,
  collectIconEu,
};
export async function runCollection(deps: Omit<typeof dependencies, "collectIconEu"> & { collectIconEu?: typeof collectIconEu } = dependencies) {
  try {
    const deadline = Date.now() + 45000;
    const snapshot = await deps.getWeather({ refreshMetar: true });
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
    const research = deps.collectFogV2(snapshot).catch((error) => {
      console.error("Fog v2 research collection failed", error);
      return { predictions: 0, missing: [], failed: ["fog-v2"] };
    });
    const notifications = await deps.sendNotifications(snapshot, deadline);
    const publication = await deps.publishWeather(snapshot);
    // Slow experimental grid decoding begins only after notifications and
    // publication. A provider failure must not block either existing task.
    const icon = Date.now() < deadline - 20000 ? deps.collectIconEu?.().catch((error) => {
      console.error("ICON-EU research collection failed", error);
      return null;
    }) : undefined;
    const [, , fogV2] = await Promise.all([mosmix, aviation, research, icon]);
    return Response.json(
      { collected: true, notifications, publication, fogV2 },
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
