"use client";

import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { OTP_LENGTH, deleteOtp, emptyOtp, fillOtp, otpComplete, otpFocus, otpValue } from "@/lib/otp-input";

const BOXES = Array.from({ length: OTP_LENGTH }, (_value, index) => index);

export function OtpInput({
  value,
  onChange,
  onComplete,
  disabled = false,
  busy = false,
  error = "",
  resetKey = 0,
  success = false,
  autoFocus = false,
  masked = false,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  disabled?: boolean;
  busy?: boolean;
  error?: string;
  resetKey?: number;
  success?: boolean;
  autoFocus?: boolean;
  masked?: boolean;
  className?: string;
}) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const group = useRef<HTMLDivElement | null>(null);
  const complete = useRef(onComplete);
  const lastSubmitted = useRef("");
  const [slots, setSlots] = useState<string[]>(() => {
    if (value.length === OTP_LENGTH) return value.split("");
    return emptyOtp();
  });

  useEffect(() => { complete.current = onComplete; }, [onComplete]);

  useEffect(() => {
    if (value === "" && slots.some(Boolean)) setSlots(emptyOtp());
    else if (value.length === OTP_LENGTH && value !== slots.join("")) setSlots(value.split(""));
  }, [slots, value]);

  useEffect(() => {
    if (disabled || busy || !otpComplete(slots)) return;
    const joined = otpValue(slots);
    if (lastSubmitted.current === joined) return;
    lastSubmitted.current = joined;
    complete.current(joined);
  }, [busy, disabled, slots]);

  useEffect(() => {
    if (!otpComplete(slots)) lastSubmitted.current = "";
  }, [slots]);

  useEffect(() => {
    if (!error) return;
    if (group.current && typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      group.current.animate(
        [
          { transform: "translateX(0)" },
          { transform: "translateX(-5px)" },
          { transform: "translateX(5px)" },
          { transform: "translateX(-3px)" },
          { transform: "translateX(0)" },
        ],
        { duration: 200, easing: "ease-in-out" },
      );
    }
    inputs.current[0]?.focus();
  }, [error, resetKey]);

  useEffect(() => {
    if (!autoFocus) return;
    inputs.current[0]?.focus();
  }, [autoFocus]);

  const filled = useMemo(() => slots.filter(Boolean).length, [slots]);

  function focus(index: number) {
    inputs.current[Math.max(0, Math.min(OTP_LENGTH - 1, index))]?.focus();
  }

  function commit(next: string[], focusIndex: number) {
    setSlots(next);
    onChange(otpValue(next));
    focus(focusIndex);
  }

  function handleChange(index: number, raw: string) {
    if (raw === "") {
      const result = deleteOtp(slots, index);
      commit(result.slots, result.focus);
      return;
    }
    const result = fillOtp(slots, index, raw);
    if (result.slots === slots) return;
    commit(result.slots, result.focus);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      const result = deleteOtp(slots, index);
      commit(result.slots, result.focus);
      return;
    }
    const next = otpFocus(index, event.key);
    if (next != null) {
      event.preventDefault();
      focus(next);
      return;
    }
    if (event.key === " " || event.key === "Enter") event.preventDefault();
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const result = fillOtp(slots, 0, event.clipboardData.getData("text"));
    if (result.slots === slots) return;
    commit(result.slots, result.focus);
  }

  return (
    <div className={className}>
      <div className="flex items-start gap-2">
        <div ref={group} role="group" aria-label="6-digit code" className="grid min-w-0 flex-1 grid-cols-6 gap-1.5 sm:gap-2">
          {BOXES.map((index) => (
            <input
              key={index}
              ref={(node) => { inputs.current[index] = node; }}
              value={slots[index] ?? ""}
              onChange={(event) => handleChange(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onPaste={handlePaste}
              onFocus={(event) => event.currentTarget.select()}
              disabled={disabled || busy || success}
              type={masked ? "password" : "text"}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={OTP_LENGTH}
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${index + 1} of 6`}
              aria-invalid={Boolean(error)}
              data-success={success ? "true" : undefined}
              className={cn(
                "otp-input min-h-11 min-w-0 rounded-[var(--radius-control)] border bg-[var(--surface-canvas)] text-center font-mono text-[18px] outline-none sm:min-h-12",
                "border-[var(--border-hairline)]",
                (disabled || busy || success) && "opacity-70",
              )}
            />
          ))}
        </div>
        <span className="mt-2.5 grid size-6 shrink-0 place-items-center" aria-hidden>
          {busy ? <Loader2 className="size-4 animate-spin text-[var(--text-muted)]" /> : success ? <Check className="size-5 text-[var(--success)]" /> : filled ? <span className="text-[10px] tabular-nums text-[var(--text-muted)]">{filled}/6</span> : null}
        </span>
      </div>
      {error && (
        <p role="status" aria-live="polite" className="mt-1.5 text-[12px] leading-snug text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}

export default OtpInput;
