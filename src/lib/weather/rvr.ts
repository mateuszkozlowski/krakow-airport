import type { Rvr } from "./model";

// EPKK has one runway, designated 07/25. Treat an invalid or unrelated
// group as missing instead of using it for an airport assessment or marker.
export function validRvrReadings(readings: Rvr[]): Rvr[] {
  return readings.filter((r) =>
    /^(?:07|25)$/.test(r.runway) &&
    Number.isFinite(r.min) && r.min >= 0 &&
    (r.max === null || Number.isFinite(r.max) && r.max >= r.min) &&
    (r.minQualifier === null || r.minQualifier === "M" || r.minQualifier === "P") &&
    (r.maxQualifier === null || r.max !== null && (r.maxQualifier === "M" || r.maxQualifier === "P")),
  );
}
