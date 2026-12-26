import { verifyCronSecret } from "@/lib/weather/history-auth";
import {
  collectScheduledHistory,
  historyDependencies,
} from "@/lib/weather/history-collector";

export const runtime = "nodejs";
export const maxDuration = 60;

// Scoped to the exact GitHub scheduled workflow. No push or social publishing.
export async function POST(request: Request) {
  return collectScheduledHistory(request);
}

// Vercel Cron or another scheduler, with "Authorization: Bearer CRON_SECRET".
// Both share one half-hour lock, so running them together never saves twice.
export async function GET(request: Request) {
  return collectScheduledHistory(request, {
    ...historyDependencies,
    verify: verifyCronSecret,
  });
}
