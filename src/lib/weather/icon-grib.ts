import { createHash } from "node:crypto";
import decode from "grib2class/ccsdsDecoder";

// Nearest ICON-EU native cell to EPKK, derived from DWD CLAT/CLON for this
// exact grid. Grid changes fail closed rather than silently moving the point.
export const iconGrid = {
  section3Sha256: "5c6e89ba9b7ff63a803bde46433fe1872dc60cabf3ef22a9f3163da768f3ff70",
  index: 561473,
  points: 768608,
  latitude: 50.08327293395996,
  longitude: 19.769636154174805,
} as const;
export type IconVariable = "T_2M" | "TD_2M" | "WW";
const parameters: Record<IconVariable, [number, number]> = { T_2M: [0, 0], TD_2M: [0, 6], WW: [19, 25] };
const signMagnitude = (n: number) => n & 0x8000 ? -(n & 0x7fff) : n;

/** Decode one validated DWD GRIB2 message; never infer coordinates by index on an unknown grid. */
export function iconPoint(bytes: Uint8Array, variable: IconVariable, issuedAt: string, leadHours: number): number {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.length < 200 || b.length > 4_000_000 || b.toString("ascii", 0, 4) !== "GRIB" || b[7] !== 2 || b[6] !== 0 || b.readBigUInt64BE(8) !== BigInt(b.length) || b.toString("ascii", b.length - 4) !== "7777") throw new Error("Invalid ICON GRIB envelope");
  const sections = new Map<number, Buffer>();
  for (let offset = 16; offset < b.length - 4;) {
    if (offset + 5 > b.length - 4) throw new Error("Truncated ICON GRIB");
    const len = b.readUInt32BE(offset), id = b[offset + 4];
    if (len < 5 || offset + len > b.length - 4 || sections.has(id)) throw new Error("Invalid ICON GRIB section");
    sections.set(id, b.subarray(offset, offset + len)); offset += len;
    if (offset === b.length - 4) break;
  }
  const one = sections.get(1), grid = sections.get(3), product = sections.get(4), packing = sections.get(5), bitmap = sections.get(6), data = sections.get(7);
  if (!one || one.length < 21 || !grid || !product || product.length < 34 || !packing || packing.length < 25 || !bitmap || bitmap.length !== 6 || bitmap[5] !== 255 || !data || data.length < 6) throw new Error("Incomplete ICON GRIB");
  const issued = Date.UTC(one.readUInt16BE(12), one[14] - 1, one[15], one[16], one[17], one[18]);
  const [category, parameter] = parameters[variable];
  if (one.readUInt16BE(5) !== 78 || issued !== Date.parse(issuedAt) || createHash("sha256").update(grid).digest("hex") !== iconGrid.section3Sha256 || product.readUInt16BE(7) !== 0 || product[9] !== category || product[10] !== parameter || product[17] !== 0 || product.readUInt32BE(18) !== leadHours * 60) throw new Error("ICON GRIB metadata mismatch");
  const n = packing.readUInt32BE(5), bits = packing[19];
  if (packing.readUInt16BE(9) !== 42 || n !== iconGrid.points || bits < 1 || bits > 32 || packing[22] < 1 || packing.readUInt16BE(23) < 1) throw new Error("Unsupported ICON GRIB packing");
  const samples = decode(data.subarray(5), { numberOfDataPoints: n, bitsPerSample: bits, blockSize: packing[22], rsi: packing.readUInt16BE(23), flags: packing[21] });
  const raw = samples[iconGrid.index], ref = packing.readFloatBE(11), binary = signMagnitude(packing.readUInt16BE(15)), decimal = signMagnitude(packing.readUInt16BE(17));
  const value = (ref + raw * 2 ** binary) * 10 ** -decimal;
  if (samples.length !== n || !Number.isFinite(value)) throw new Error("Invalid ICON value");
  if ((variable === "WW" && (!Number.isInteger(value) || value < 0 || value > 99)) || (variable !== "WW" && (value < 190 || value > 340))) throw new Error("ICON value out of range");
  return value;
}
