import type { Conditions, Snapshot } from "./model";
import { localInput } from "./time";

export type Atmosphere = {
  light: "day" | "twilight" | "night";
  season: "winter" | "spring" | "summer" | "autumn";
  weather:
    "neutral" | "fair" | "cloudy" | "mist" | "fog" | "rain" | "snow" | "storm";
};

export function atmosphereImage(atmosphere: Atmosphere): string | null {
  if (atmosphere.weather === "neutral") return null;
  if (atmosphere.weather === "fog" || atmosphere.weather === "mist")
    return "/weather/sky-fog.png";
  if (atmosphere.weather === "snow") return "/weather/sky-snow.png";
  if (
    atmosphere.light !== "night" &&
    atmosphere.weather !== "rain" &&
    atmosphere.weather !== "storm"
  )
    return "/weather/sky-day.png";
  return "/weather/sky-night.png";
}

// Approximate solar elevation at EPKK. Decorative styling only: no forecast input.
function daylight(at: Date): Atmosphere["light"] {
  const year = at.getUTCFullYear();
  const yearStart = Date.UTC(year, 0, 1);
  const days = (Date.UTC(year + 1, 0, 1) - yearStart) / 86400000;
  const day = Math.floor((at.getTime() - yearStart) / 86400000);
  const hour = at.getUTCHours() + at.getUTCMinutes() / 60;
  const gamma = ((2 * Math.PI) / days) * (day + (hour - 12) / 24);
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const declination =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const latitude = (50.078 * Math.PI) / 180;
  const solarMinute = (hour * 60 + equation + 4 * 19.785) % 1440;
  const angle = ((solarMinute / 4 - 180) * Math.PI) / 180;
  const sine =
    Math.sin(latitude) * Math.sin(declination) +
    Math.cos(latitude) * Math.cos(declination) * Math.cos(angle);
  const elevation =
    (Math.asin(Math.max(-1, Math.min(1, sine))) * 180) / Math.PI;
  return elevation < -6 ? "night" : elevation < 3 ? "twilight" : "day";
}

function reportedWeather(conditions: Conditions): Atmosphere["weather"] {
  const codes = conditions.weather;
  if (codes.some((code) => code.includes("TS"))) return "storm";
  if (codes.some((code) => /FZ(RA|DZ)/.test(code))) return "rain";
  if (codes.some((code) => /SN|SG|PL/.test(code))) return "snow";
  if (codes.some((code) => code.includes("FG"))) return "fog";
  if (codes.some((code) => code.includes("BR"))) return "mist";
  if (codes.some((code) => /RA|DZ/.test(code))) return "rain";
  if (
    conditions.ceiling !== null &&
    Number.isFinite(conditions.ceiling) &&
    conditions.ceiling >= 0
  )
    return "cloudy";
  // Visibility, wind and CAVOK do not establish a sunlit or cloudless sky.
  return "neutral";
}

export function forecastAtmosphere(
  at: string | null,
  conditions: Conditions | null,
): Atmosphere {
  const neutral: Atmosphere = {
    light: "night",
    season: "winter",
    weather: "neutral",
  };
  if (!at || !Number.isFinite(Date.parse(at))) return neutral;
  const month = Number(localInput(at).slice(5, 7));
  const season =
    month < 3 || month === 12
      ? "winter"
      : month < 6
        ? "spring"
        : month < 9
          ? "summer"
          : "autumn";
  const light = daylight(new Date(at));
  return {
    light,
    season,
    weather: conditions ? reportedWeather(conditions) : "neutral",
  };
}

export function currentAtmosphere(
  snapshot: Pick<Snapshot, "observed" | "sources">,
  now: number,
): Atmosphere {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) return forecastAtmosphere(null, null);

  const at = date.toISOString();
  const source = snapshot.sources.metar;
  const observed = snapshot.observed;
  if (source.state !== "fresh" || !observed || !source.fetchedAt)
    return forecastAtmosphere(at, null);

  const observedAge = now - Date.parse(observed.at);
  const fetchedAge = now - Date.parse(source.fetchedAt);
  if (
    !Number.isFinite(observedAge) ||
    observedAge < 0 ||
    observedAge > 90 * 60000 ||
    !Number.isFinite(fetchedAge) ||
    fetchedAge < 0 ||
    fetchedAge > 10 * 60000
  )
    return forecastAtmosphere(at, null);

  return forecastAtmosphere(at, observed.conditions);
}
