import { getQuality } from "@/lib/weather/history";
import { getFogV2Quality } from "@/lib/weather/fog-v2";
import { getMosmixQuality } from "@/lib/weather/mosmix-quality";
export async function GET() {
  const [quality, extra, fogV2] = await Promise.all([getQuality(), getMosmixQuality(), getFogV2Quality()]);
  return Response.json({ ...quality, ...extra, fogV2 }, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
