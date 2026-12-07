import "server-only";

import { CASES, type CaseStudy } from "@/lib/cases";
import type { Session } from "@/lib/auth";
import { getUser } from "@/lib/users";
import { sectionLocksFor, type SectionLocks, type ViewPolicy } from "@/lib/view-policy";

/** Every named case study is visible to owners and clients. */
export async function caseAllowed(_session: Session, slug: string): Promise<boolean> {
  return CASES.some((record) => record.slug === slug);
}

export async function visibleCases(_session: Session): Promise<CaseStudy[]> {
  return CASES;
}

export async function denyCase(session: Session, slug: string): Promise<Response | null> {
  if (await caseAllowed(session, slug)) return null;
  return forbidden("Forbidden");
}

/**
 * Resolve the view policy from the live user record, never from the client or
 * the signed session. Owners and missing or legacy records use the full view.
 */
export async function viewPolicyFor(session: Session): Promise<ViewPolicy> {
  if (session.role !== "client" || !session.userId) return "full";
  const user = await getUser(session.userId);
  return user?.viewPolicy === "ka-client" ? "ka-client" : "full";
}

export async function locksForSession(session: Session, slug: string, view: string): Promise<{ policy: ViewPolicy; locks: SectionLocks }> {
  const policy = await viewPolicyFor(session);
  return { policy, locks: sectionLocksFor(slug, view, policy) };
}

export function forbidden(error = "Forbidden"): Response {
  return Response.json(
    { ok: false, error },
    { status: 403, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } },
  );
}
