"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { OtpInput } from "@/components/auth/otp-input";

type ReauthContextValue = { requestReauth: () => Promise<boolean> };

const ReauthContext = createContext<ReauthContextValue | null>(null);

export function ReauthProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpResetKey, setOtpResetKey] = useState(0);
  const [success, setSuccess] = useState(false);
  const submitting = useRef(false);
  const resolveRef = useRef<((ok: boolean) => void) | null>(null);

  const finish = useCallback((ok: boolean) => {
    resolveRef.current?.(ok);
    resolveRef.current = null;
    setOpen(false);
    setPassword("");
    setTotp("");
    setBusy(false);
    setError("");
    setOtpError("");
    setSuccess(false);
  }, []);

  const requestReauth = useCallback(() => {
    if (resolveRef.current) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
      setPassword("");
      setTotp("");
      setError("");
      setOtpError("");
      setSuccess(false);
      setOpen(true);
    });
  }, []);

  async function verify(nextCode: string) {
    if (!password || nextCode.length !== 6 || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setOtpError("");
    try {
      const response = await fetch("/api/auth/reauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, totp: nextCode }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) {
          setOtpError("That code didn't work. Check your authenticator and try again.");
          setTotp("");
          setOtpResetKey((value) => value + 1);
        } else {
          setError(typeof data.error === "string" ? data.error : "Could not re-authenticate");
          setTotp("");
          setOtpResetKey((value) => value + 1);
        }
        return;
      }
      setSuccess(true);
      window.setTimeout(() => finish(true), 300);
    } catch {
      setError("Could not re-authenticate");
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("reauth") !== "1") return;
    url.searchParams.delete("reauth");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    void requestReauth();
  }, [requestReauth]);

  return (
    <ReauthContext.Provider value={{ requestReauth }}>
      {children}
      <Dialog
        open={open}
        onClose={() => finish(false)}
        title="Confirm it is you"
        description="Enter your password and authenticator code to continue."
        footer={(
          <>
            <button type="button" onClick={() => finish(false)} className="min-h-10 rounded-[var(--radius-control)] border border-[var(--border-hairline)] px-4 text-[12.5px] font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)]">
              Cancel
            </button>
            <button type="submit" form="reauth-form" disabled={busy || success || !password || totp.length !== 6} className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-brass)] px-4 text-[12.5px] font-semibold text-[var(--text-on-brass)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)]">
              {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden />} Continue
            </button>
          </>
        )}
      >
        <form id="reauth-form" onSubmit={(event) => { event.preventDefault(); void verify(totp); }} className="space-y-2">
          <label htmlFor="reauth-password" className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Password</label>
          <input
            id="reauth-password"
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 text-[13px] text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)]"
          />
          <span className="block pt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Authenticator code</span>
          <OtpInput
            value={totp}
            onChange={(next) => { setTotp(next); setOtpError(""); }}
            onComplete={(next) => void verify(next)}
            disabled={busy || success}
            busy={busy}
            error={otpError}
            resetKey={otpResetKey}
            success={success}
          />
          {error && <p role="alert" className="text-[12px] text-[var(--danger)]">{error}</p>}
        </form>
      </Dialog>
    </ReauthContext.Provider>
  );
}

export function useReauth() {
  const value = useContext(ReauthContext);
  if (!value) throw new Error("useReauth must be used inside ReauthProvider");
  return value;
}
