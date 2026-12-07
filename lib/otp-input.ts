export const OTP_LENGTH = 6;

export function emptyOtp(): string[] {
  return Array.from({ length: OTP_LENGTH }, () => "");
}

export function cleanOtp(text: string): string {
  return text.replace(/\D/g, "").slice(0, OTP_LENGTH);
}

/** Fill boxes from an index, cleaning spaces, dashes and other separators. */
export function fillOtp(slots: string[], index: number, text: string): { slots: string[]; focus: number } {
  const clean = cleanOtp(text);
  if (!clean) return { slots, focus: index };
  const next = [...slots];
  for (let offset = 0; offset < clean.length && index + offset < OTP_LENGTH; offset += 1) next[index + offset] = clean[offset];
  return { slots: next, focus: Math.min(index + clean.length, OTP_LENGTH - 1) };
}

/** Backspace on a filled box clears it, otherwise it clears the box before. */
export function deleteOtp(slots: string[], index: number): { slots: string[]; focus: number } {
  const next = [...slots];
  if (next[index]) {
    next[index] = "";
    return { slots: next, focus: index };
  }
  if (index > 0) {
    next[index - 1] = "";
    return { slots: next, focus: index - 1 };
  }
  return { slots: next, focus: 0 };
}

export function otpValue(slots: string[]): string {
  return slots.join("");
}

export function otpComplete(slots: string[]): boolean {
  return slots.length === OTP_LENGTH && slots.every(Boolean);
}

export function otpFocus(index: number, key: string): number | null {
  if (key === "ArrowLeft") return Math.max(0, index - 1);
  if (key === "ArrowRight") return Math.min(OTP_LENGTH - 1, index + 1);
  if (key === "Home") return 0;
  if (key === "End") return OTP_LENGTH - 1;
  return null;
}
