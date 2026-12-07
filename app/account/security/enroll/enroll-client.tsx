"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Logo } from "@/components/site/brand";
import { useNavigate } from "@/lib/use-navigate";
import { useDelayedFlag } from "@/lib/use-delayed-flag";
import { OtpInput } from "@/components/auth/otp-input";

type Enroll = { secret: string; qr: string; account: string };

export default function EnrollClient() {
  const navigate = useNavigate();
  const [enroll, setEnroll] = useState<Enroll | null>(null);
  const [code, setCode] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpResetKey, setOtpResetKey] = useState(0);
  const [success, setSuccess] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [redirect, setRedirect] = useState("");
  const submitting = useRef(false);
  const showSpinner = useDelayedFlag(busy);

  useEffect(() => {
    void fetch("/api/account/totp", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || data.enabled) throw new Error(data.error ?? "Could not start enrollment");
        setEnroll({ secret: data.secret, qr: data.qr, account: data.account });
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Could not start enrollment"));
  }, []);

  async function confirm(nextCode = code) {
    if (busy || nextCode.length !== 6 || submitting.current) return;
    submitting.current = true;
    setBusy(true); setError(""); setOtpError("");
    try {
      const response = await fetch("/api/account/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: nextCode, mode: "confirm" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = typeof data.error === "string" ? data.error : "That code is not valid.";
        if (/code/i.test(message)) {
          setOtpError("That code didn't work. Check your authenticator and try again.");
          setCode("");
          setOtpResetKey((value) => value + 1);
        } else {
          setError(message);
          setCode("");
          setOtpResetKey((value) => value + 1);
        }
        return;
      }
      setSuccess(true);
      window.setTimeout(() => {
        setCodes(data.recoveryCodes ?? []);
        setRedirect(data.redirect ?? "");
      }, 300);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That code is not valid.");
      setCode("");
      setOtpResetKey((value) => value + 1);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  return (
    <main className="auth-shell grid min-h-[100svh] place-items-center px-5 py-14 text-[var(--p-ink)]">
      <div className="auth-card max-w-[520px]">
        <div className="flex justify-center"><Logo /></div>
        {!codes ? (
          <>
            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--p-muted)]">Two-factor authentication</p>
            <h1 className="type-h1 mt-2">Set up your authenticator</h1>
            <p className="type-small mt-2 text-[var(--text-muted)]">Install Google Authenticator or Microsoft Authenticator, then scan the QR code and enter the 6-digit code.</p>
            {error && <p role="alert" className="mt-4 rounded-[var(--radius-control)] border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{error}</p>}
            {enroll ? (
              <div className="mt-5 grid gap-5 sm:grid-cols-[200px_1fr] sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={enroll.qr} alt="Authenticator QR code" width={200} height={200} className="rounded-xl border border-[var(--border-hairline)] bg-white p-2" />
                <div>
                  <p className="text-[12px] text-[var(--text-muted)]">Manual key</p>
                  <p className="mt-1 break-all rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2 py-1.5 font-mono text-[12px]">{enroll.secret}</p>
                  <div className="mt-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">6-digit code</span>
                    <OtpInput
                      className="mt-1"
                      value={code}
                      onChange={(next) => { setCode(next); setOtpError(""); }}
                      onComplete={(next) => void confirm(next)}
                      disabled={busy || success}
                      busy={busy}
                      error={otpError}
                      resetKey={otpResetKey}
                      success={success}
                      autoFocus
                    />
                  </div>
                  <button type="button" onClick={() => void confirm()} disabled={busy || success || code.length !== 6} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-brass)] text-[14px] font-semibold text-[var(--text-on-brass)] disabled:opacity-60">
                    {showSpinner && <Loader2 className="size-4 animate-spin" />} Confirm
                  </button>
                </div>
              </div>
            ) : !error ? <p className="mt-6 flex items-center gap-2 text-[12px] text-[var(--text-muted)]"><Loader2 className="size-4 animate-spin" /> Loading…</p> : null}
          </>
        ) : (
          <>
            <p className="type-micro mt-6 text-[var(--accent-brass)]">Recovery codes</p>
            <h1 className="type-h1 mt-2">Save these codes now</h1>
            <p className="type-small mt-2 text-[var(--text-muted)]">Each code works once. They are shown only this once.</p>
            <ul className="mt-5 grid grid-cols-2 gap-2 font-mono text-[13px]">
              {codes.map((value) => <li key={value} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2">{value}</li>)}
            </ul>
            <label className="mt-5 flex items-start gap-2 text-[12.5px]">
              <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} className="mt-0.5 size-4 accent-[var(--accent-brass)]" />
              I have saved these recovery codes somewhere safe.
            </label>
            <button type="button" disabled={!saved} onClick={() => navigate.replace(redirect || "/dashboard")} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-brass)] text-[14px] font-semibold text-[var(--text-on-brass)] disabled:opacity-60">
              <Check className="size-4" /> Continue
            </button>
          </>
        )}
      </div>
    </main>
  );
}
