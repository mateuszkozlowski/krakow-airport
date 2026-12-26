import { collectScheduledHistory } from "@/lib/weather/history-collector";

export const runtime = "nodejs";
export const maxDuration = 60;

// Scoped to the exact GitHub scheduled workflow. No push or social publishing.
export async function POST(request: Request) {
  return collectScheduledHistory(request);
}
