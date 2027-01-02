import { getQuality } from "@/lib/weather/history";
import { getDecisionAuditHealth } from "@/lib/weather/decision-audit";
import { getFogV2Quality } from "@/lib/weather/fog-v2";
import { getMosmixQuality } from "@/lib/weather/mosmix-quality";
import { getWinterHealth } from "@/lib/weather/winter-archive";
export async function GET() {
  const [quality, extra, fogV2, decisionAudit, winterPrecip] = await Promise.all([getQuality(), getMosmixQuality(), getFogV2Quality(), getDecisionAuditHealth(), getWinterHealth()]);
  return Response.json({ ...quality, ...extra, fogV2, decisionAudit, winterPrecip }, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
