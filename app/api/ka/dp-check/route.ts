import type { NextRequest } from "next/server";
import { isKaDpCode } from "@/lib/ka/dp-code";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store", Vary: "Cookie" };

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== "object") return Response.json({ ok: false }, { status: 400, headers });
  return Response.json({ ok: isKaDpCode((payload as { code?: unknown }).code) }, { headers });
}
