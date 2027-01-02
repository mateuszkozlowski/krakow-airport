declare module "grib2class/ccsdsDecoder" {
  export default function decode(payload: Uint8Array, parameters: {
    numberOfDataPoints: number; bitsPerSample: number; blockSize: number; rsi: number; flags: number;
  }): ArrayLike<number>;
}
