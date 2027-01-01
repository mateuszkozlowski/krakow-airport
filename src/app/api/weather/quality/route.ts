import { getQuality } from "@/lib/weather/history";
import { getDecisionAuditHealth } from "@/lib/weather/decision-audit";
import { getFogV2Quality } from "@/lib/weather/fog-v2";
import { getMosmixQuality } from "@/lib/weather/mosmix-quality";
export async function GET() {
  const [quality, extra, fogV2, decisionAudit] = await Promise.all([getQuality(), getMosmixQuality(), getFogV2Quality(), getDecisionAuditHealth()]);
  return Response.json({ ...quality, ...extra, fogV2, decisionAudit }, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
