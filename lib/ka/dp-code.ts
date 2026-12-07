import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Server-only check code for the Karnataka Dissemination Plan presentation lock. */
const KA_DP_CODE = "262828";

export function isKaDpCode(value: unknown): boolean {
  if (typeof value !== "string" || value.length !== KA_DP_CODE.length) return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(KA_DP_CODE));
}
