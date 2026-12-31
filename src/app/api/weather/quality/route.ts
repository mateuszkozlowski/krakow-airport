import { getQuality } from "@/lib/weather/history";
import { getMosmixQuality } from "@/lib/weather/mosmix-quality";
export async function GET() {
  const [quality, extra] = await Promise.all([getQuality(), getMosmixQuality()]);
  return Response.json({ ...quality, ...extra }, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
