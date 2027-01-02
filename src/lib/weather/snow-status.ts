/** Observed or forecast falling snow; blowing/drifting alone and unknown precipitation are not a known answer. */
export function snowStatus(codes: string[]): boolean | null {
  const local = codes.filter((code) => !/^(?:RE|VC)/.test(code));
  if (local.some((code) => /SN|SG/.test(code) && !/(?:BL|DR)SN/.test(code))) return true;
  if (local.some((code) => /(?:BL|DR)SN|UP/.test(code))) return null;
  return false;
}
/** WMO significant-weather code: snow or rain mixed with snow. */
export function wmoSnow(code: unknown): boolean | null {
  if (typeof code !== "number" || !Number.isInteger(code) || code < 0 || code > 99) return null;
  // A thunderstorm or hail code does not establish whether snow also falls.
  if (code === 17 || code >= 87) return null;
  return [68, 69, 70, 71, 72, 73, 74, 75, 77, 78, 83, 84, 85, 86].includes(code);
}
