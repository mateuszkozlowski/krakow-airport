import type { Conditions } from "./model";

export type RunwayAppearance = {
  v: number;
  rain: number;
  snow: number;
  blow: number;
  hail: number;
  storm: number;
  dust: number;
  shallow: number;
  patch: number;
  squall: number;
  funnel: number;
  cloud: number;
  ceil: number | null;
  wind: number;
};

type Weather = {
  intensity: string;
  descriptor: string;
  phenomena: string[];
};

const phenomena = new Set(
  "DZ RA SN SG PL IC GR GS UP BR FG FU VA DU SA HZ PO SQ FC SS DS".split(" "),
);

function weatherCode(code: string): Weather | null {
  const match = /^(\+|-|VC|RE)?(MI|BC|PR|DR|BL|SH|TS|FZ)?((?:[A-Z]{2})*)$/.exec(
    code,
  );
  if (!match) return null;
  const parts = match[3].match(/../g) ?? [];
  if (
    (!match[2] && !parts.length) ||
    parts.some((part) => !phenomena.has(part))
  )
    return null;
  return {
    intensity: match[1] ?? "",
    descriptor: match[2] ?? "",
    phenomena: parts,
  };
}

/**
 * Display parameters for an illustrative runway, never an RVR measurement or a
 * flight-risk assessment. Missing visibility stays unknown; weather codes must
 * not invent a visibility value or change the model's assessment.
 */
export function runwayAppearance(
  conditions: Conditions | null,
): RunwayAppearance | null {
  const visibility = conditions?.visibility;
  if (
    conditions === null ||
    visibility === null ||
    visibility === undefined ||
    !Number.isFinite(visibility) ||
    visibility < 0
  )
    return null;

  const local = conditions.weather
    .map(weatherCode)
    .filter(
      (code): code is Weather =>
        code !== null && !["VC", "RE"].includes(code.intensity),
    );
  const has = (part: string) =>
    local.some((code) => code.phenomena.includes(part));
  const intensity = (code: Weather) =>
    code.intensity === "-" ? 0.35 : code.intensity === "+" ? 1 : 0.65;
  const precipitation = (parts: string[]) =>
    Math.max(
      0,
      ...local
        .filter(
          (code) =>
            !["DR", "BL"].includes(code.descriptor) &&
            code.phenomena.some((part) => parts.includes(part)),
        )
        .map(intensity),
    );
  const hasSnowDrift = (descriptor: string) =>
    local.some(
      (code) => code.descriptor === descriptor && code.phenomena.includes("SN"),
    );
  const partialFog = local.find(
    (code) =>
      code.phenomena.includes("FG") &&
      ["MI", "BC", "PR"].includes(code.descriptor),
  );
  const fullFog = local.some(
    (code) =>
      code.phenomena.includes("FG") &&
      !["MI", "BC", "PR"].includes(code.descriptor),
  );
  const rain = Math.max(
    precipitation(["RA", "UP", "PL"]),
    precipitation(["DZ"]) * 0.35,
  );
  const snow = Math.max(
    precipitation(["SN", "SG", "GS"]),
    precipitation(["IC"]) * 0.2,
  );
  const storm = local.some((code) => code.descriptor === "TS") ? 1 : 0;
  const ceiling =
    conditions.ceiling !== null &&
    Number.isFinite(conditions.ceiling) &&
    conditions.ceiling >= 0
      ? conditions.ceiling
      : null;
  const wind = conditions.wind;
  const gust = wind?.gust ?? 0;
  const speed = Math.max(
    0,
    wind && Number.isFinite(wind.speed) ? wind.speed : 0,
    Number.isFinite(gust) ? gust : 0,
  );

  return {
    // Zero is valid dense fog. The shader's near plane is 50 m.
    v: Math.min(50000, Math.max(50, visibility)),
    rain,
    snow,
    blow: hasSnowDrift("BL") ? 1 : hasSnowDrift("DR") ? 0.5 : 0,
    hail: precipitation(["GR", "GS", "PL"]),
    storm,
    dust: ["DU", "SA", "SS", "DS", "PO", "VA"].some(has)
      ? 1
      : has("FU")
        ? 0.55
        : has("HZ")
          ? 0.25
          : 0,
    shallow: partialFog ? (partialFog.descriptor === "MI" ? 1 : 0.6) : 0,
    patch: partialFog && partialFog.descriptor !== "MI" ? 1 : 0,
    squall: has("SQ") || has("FC") ? 1 : 0,
    funnel: has("FC") ? 1 : 0,
    cloud: storm
      ? 1
      : ceiling !== null
        ? ceiling < 2000
          ? 1
          : ceiling < 3000
            ? 0.8
            : 0.5
        : rain || snow
          ? 0.9
          : fullFog
            ? 0.6
            : 0.5,
    ceil: ceiling,
    wind: Math.min(1, speed / 50),
  };
}
