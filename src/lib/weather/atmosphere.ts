import type { Conditions } from "./model";
import { weatherSymbol } from "./presentation";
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
    return "/weather/fog.png";
  if (atmosphere.weather === "snow") return "/weather/snow.png";
  if (
    atmosphere.light !== "night" &&
    atmosphere.weather !== "rain" &&
    atmosphere.weather !== "storm"
  )
    return "/weather/day.png";
  return "/weather-sky.png";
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
  if (!conditions) return { ...neutral, light, season };
  const key = weatherSymbol(conditions).key;
  const weather: Atmosphere["weather"] =
    key === "storm"
      ? "storm"
      : key === "snow"
        ? "snow"
        : key === "rain" || key === "ice"
          ? "rain"
          : key === "fog"
            ? "fog"
            : key === "mist" || key === "limited"
              ? "mist"
              : key === "cloudy" || key === "lowCloud"
                ? "cloudy"
                : key === "clear" || key === "goodVisibility" || key === "wind"
                  ? "fair"
                  : "neutral";
  return { light, season, weather };
}
