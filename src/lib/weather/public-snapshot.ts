import "server-only";
import { unstable_cache } from "next/cache";
import { getWeather } from "./service";

// Public presentation only. Collectors must keep calling getWeather directly.
// Cache the original snapshot, including every source and generation timestamp.
export const getPublicWeather = unstable_cache(
  getWeather,
  ["krk-public-weather-snapshot-v2"],
  { revalidate: 60 },
);
