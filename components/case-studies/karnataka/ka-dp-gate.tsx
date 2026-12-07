"use client";

import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { OtpInput } from "@/components/auth/otp-input";
import { usePrefersReducedMotion } from "@/components/case-studies/telangana/chart-motion";
import { cn } from "@/lib/utils";

export const KA_DP_STORAGE_KEY = "ka-dp-ok";

export default function KaDpGate({ onUnlock }: { onUnlock: () => void }) {
  const reduced = usePrefersReducedMotion();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [unlocking, setUnlocking] = useState(false);
  const [splash, setSplash] = useState(false);

  async function verify(nextCode = code) {
    if (unlocking) return;
    if (nextCode.length < 6) {
      setError("Enter all 6 digits");
      setResetKey((value) => value + 1);
      return;
    }
    setUnlocking(true);
    setError("");
    try {
      const response = await fetch("/api/ka/dp-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: nextCode }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error("check failed");
      if (!payload.ok) {
        setError("Incorrect password");
        setCode("");
        setResetKey((value) => value + 1);
        return;
      }
      setSplash(true);
      try { window.sessionStorage.setItem(KA_DP_STORAGE_KEY, "1"); } catch { /* storage can be blocked */ }
      window.setTimeout(() => {
        setSplash(false);
        onUnlock();
      }, reduced ? 150 : 950);
    } catch {
      setError("That code could not be checked. Try again.");
      setCode("");
      setResetKey((value) => value + 1);
    } finally {
      setUnlocking(false);
    }
  }

  return (
    <>
      <div
        role="dialog"
        aria-labelledby="ka-dp-title"
        aria-describedby="ka-dp-desc"
        className="ka-dp-gate relative z-10 w-full max-w-[360px] rounded-[20px] border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)]/88 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.18)] backdrop-blur-[18px]"
      >
        <div className="ka-dp-lock-tile mx-auto grid size-[52px] place-items-center rounded-[16px] text-white">
          <LockKeyhole className="size-6" aria-hidden />
        </div>
        <h2 id="ka-dp-title" className="mt-3 text-center font-display text-[24px] font-semibold tracking-[-0.02em] text-[color:var(--theme-text)]">Dissemination Plan</h2>
        <p id="ka-dp-desc" className="mt-1 text-center text-[13px] text-[color:var(--theme-text-3)]">Enter password to access</p>
        <OtpInput
          className="mt-4"
          value={code}
          onChange={(next) => { setCode(next); setError(""); }}
          onComplete={(next) => { void verify(next); }}
          disabled={unlocking}
          busy={unlocking}
          masked
          error={error}
          resetKey={resetKey}
          autoFocus
        />
        <button
          type="button"
          onClick={() => { void verify(); }}
          disabled={unlocking}
          className="ka-dp-go mt-3 flex min-h-11 w-full items-center justify-center rounded-xl text-[14px] font-semibold text-white disabled:opacity-70"
        >
          Go
        </button>
      </div>
      {splash && (
        <div className="ka-dp-splash fixed inset-0 z-[var(--z-loader)] grid place-items-center bg-[color:var(--theme-bg)]/78 backdrop-blur-[6px]" aria-hidden>
          <span className="ka-dp-sweep absolute size-[220px] rounded-full border-[3px] border-[#3b82f6]" />
          <span className="ka-dp-mark relative grid place-items-center">
            <span className="logo-light contents">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/reachout-logo-light.svg" alt="" width={1290} height={285} className="h-[52px] w-auto" />
            </span>
            <span className="logo-dark contents">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/reachout-logo-dark.svg" alt="" width={1290} height={285} className="h-[52px] w-auto" />
            </span>
          </span>
        </div>
      )}
    </>
  );
}
