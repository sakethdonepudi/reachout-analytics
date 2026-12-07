import type { NextRequest } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { getSurveyCached, getSurveyTracker } from "@/lib/survey/store";
import { trackerTabData, type TrackerTab } from "@/lib/survey/ka-tracker-view";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const headers = { "Cache-Control": "private, max-age=300", Vary: "Cookie" };

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session) {
    const response = Response.json({ ok: false, error: "Sign in required" }, { status: 401, headers });
    clearSessionCookie(response);
    return response;
  }
  const tabParam = new URL(req.url).searchParams.get("tab") ?? "summary";
  const tab: TrackerTab = tabParam === "live" || tabParam === "strat" ? tabParam : "summary";
  const record = await getSurveyCached("karnataka");
  if (!record) return Response.json({ ok: false, error: "Survey dashboard not uploaded." }, { status: 404, headers });
  const tracker = record.data.tracker ?? await getSurveyTracker("karnataka", record.version);
  const data = tracker === record.data.tracker ? record.data : { ...record.data, tracker: tracker ?? undefined };
  const payload = trackerTabData(data, tab, session.role === "owner");
  if (!payload) return Response.json({ ok: false, error: "This Karnataka upload does not include the Live Tracker data." }, { status: 404, headers });
  return Response.json({ ok: true, tab, tracker: payload }, { headers });
}
