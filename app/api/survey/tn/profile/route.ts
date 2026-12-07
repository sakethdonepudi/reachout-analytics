import type { NextRequest } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { getSurveyCached } from "@/lib/survey/store";
import { locksForSession, forbidden } from "@/lib/session-scope";
import { resolveSurveySlot } from "@/lib/tamil-nadu/survey-map";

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
  const params = new URL(req.url).searchParams;
  const state = params.get("state") ?? "tamil-nadu";
  if (state !== "tamil-nadu") return Response.json({ ok: false, error: "Only Tamil Nadu is available." }, { status: 400, headers });
  const period = params.get("period") === "ex" ? "ex" : "op";
  const slot = params.get("slot") ?? "all";
  const profileKey = params.get("profile") ?? "ac";
  const { locks } = await locksForSession(session, "tamil-nadu", period);
  if (locks.profile) return forbidden("Voter profiles are not available for this account.");
  const record = await getSurveyCached("tamil-nadu");
  if (!record) return Response.json({ ok: false, error: "Survey dashboard not uploaded." }, { status: 404, headers });
  const resolved = resolveSurveySlot(record.data, period, slot);
  if (!resolved) return Response.json({ ok: false, error: "That survey slot does not exist." }, { status: 404, headers });
  const demo = resolved.demo[profileKey];
  if (!demo) return Response.json({ ok: false, error: "That profile does not exist in this slot." }, { status: 404, headers });
  return Response.json({
    ok: true,
    demo,
    catalog: Object.fromEntries(Object.entries(resolved.demo).map(([key, value]) => [key, { label: value.label, cov: value.cov }])),
  }, { headers });
}
