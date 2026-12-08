import "server-only";

export type PasswordCheck = { ok: boolean; error?: string };

/** Owner decision: passwords only need to be 6 to 256 characters. */
export function checkPassword(password: string, _username?: string): PasswordCheck {
  const value = String(password ?? "");
  if (value.length < 6) return { ok: false, error: "Use at least 6 characters." };
  if (value.length > 256) return { ok: false, error: "Use 256 characters or fewer." };
  return { ok: true };
}
