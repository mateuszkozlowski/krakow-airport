import { cached } from "../cache";
import { fetchAppDays, type AppDays } from "./app-forecast";

/** Hourly chances for ten days, shared by the page and the app. */
export async function recentDays(now = Date.now()): Promise<AppDays | null> {
  try {
    const { data } = await cached("mosmix-days", fetchAppDays, 12 * 3600, 1800);
    // Four runs a day. An old run must not be shown as a forecast.
    return now - Date.parse(data.issued) < 18 * 3600000 ? { from: data.from, hours: data.hours } : null;
  } catch (error) {
    console.error("Ten-day forecast unavailable", error);
    return null;
  }
}
