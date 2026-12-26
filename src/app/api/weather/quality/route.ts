import { getQuality } from "@/lib/weather/history";
import { getFogV2Quality } from "@/lib/weather/fog-v2";
export async function GET() {
  const [quality, fogV2] = await Promise.all([getQuality(), getFogV2Quality()]);
  return Response.json({ ...quality, fogV2 }, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
