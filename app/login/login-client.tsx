"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { ThemeLogo } from "@/components/site/theme-logo";
import Turnstile from "@/components/site/turnstile";
import { cn } from "@/lib/utils";
import { useNavigate } from "@/lib/use-navigate";
import { useDelayedFlag } from "@/lib/use-delayed-flag";
import { shakeElement } from "@/lib/shake";
import ThemeToggle from "@/components/site/theme-toggle";
import { OtpInput } from "@/components/auth/otp-input";
import { useTheme } from "@/components/site/theme";

function LoginClient({ turnstileEnabled, nonce, expired = false }: { turnstileEnabled: boolean; nonce?: string; expired?: boolean }) {
  const { theme } = useTheme();
  const search = useSearchParams();
  const navigate = useNavigate();
  const [step, setStep] = useState<"password" | "totp">("password");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(0);
  const [success, setSuccess] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);
  const [code, setCode] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpResetKey, setOtpResetKey] = useState(0);
  const [recovery, setRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const showSpinner = useDelayedFlag(loading);
  const onVerify = useCallback((value: string) => setToken(value), []);
  const next = search.get("next") ?? "";
  const idle = search.get("reason") === "idle";

  function startOpening(redirect: string) {
    setSuccess(true);
    window.setTimeout(() => navigate.replace(redirect), 280);
  }

  function updateCapsLock(event: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState("CapsLock"));
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (turnstileEnabled && !token) { setError("Complete the CAPTCHA to continue."); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim().toLowerCase(), password, next, turnstileToken: token }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.redirect === "string") { startOpening(data.redirect); return; }
      if (res.ok && data.step === "totp") { setStep("totp"); setToken(""); setCode(""); setOtpError(""); setSuccess(false); setResetNonce((value) => value + 1); return; }
      setError(res.status === 401 ? "Incorrect username or password" : typeof data.error === "string" ? data.error : "Sign-in failed. Please try again.");
      shakeElement(formRef.current);
      setShake((value) => value + 1); setPassword("");
      if (turnstileEnabled) setResetNonce((value) => value + 1);
    } catch { setError("Sign-in failed. Please try again."); shakeElement(formRef.current); setShake((value) => value + 1); }
    finally { setLoading(false); }
  }

  async function submitCode(nextCode = code) {
    if (loading) return;
    if (!recovery && nextCode.length !== 6) return;
    if (turnstileEnabled && !token) { setError("Complete the CAPTCHA to continue."); return; }
    setLoading(true); setError(""); setOtpError("");
    try {
      const res = await fetch("/api/auth/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: recovery ? "" : nextCode, recoveryCode: recovery ? recoveryCode : undefined, turnstileToken: token }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.redirect === "string") {
        setSuccess(true);
        window.setTimeout(() => navigate.replace(data.redirect), 300);
        return;
      }
      if (res.status === 401 && !recovery) {
        setOtpError("That code didn't work. Check your authenticator and try again.");
        setCode("");
        setOtpResetKey((value) => value + 1);
      } else {
        setError(typeof data.error === "string" ? data.error : res.status === 401 ? "That code is not valid" : "Verification failed.");
        setCode("");
        setOtpResetKey((value) => value + 1);
      }
      if (turnstileEnabled) setResetNonce((value) => value + 1);
    } catch {
      setError("Verification failed.");
      setCode("");
      setOtpResetKey((value) => value + 1);
    } finally {
      setLoading(false);
    }
  }


  return (
    <>
      <main className="auth-shell relative grid min-h-[100svh] place-items-center px-5 py-14 text-[var(--p-ink)]">
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <div className="relative w-full max-w-[420px]">
        <div className="mb-7 flex justify-center"><ThemeLogo /></div>
        <div className="auth-card">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6B6B6B]">Political Analysis</p>
          <h1 className="type-h1 mt-2">{step === "totp" ? "Enter your code" : "Sign in to continue"}</h1>
          <p className="type-small mt-2 text-[var(--text-muted)]">
            {step === "totp" ? `Open your authenticator app for ${username}.` : "Use your workspace username and password."}
          </p>

          {(expired || idle) && step === "password" && (
            <p role="status" className="mt-4 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3 py-2 text-[12.5px] text-[var(--text-muted)]">{expired ? "Your session ended. Please sign in again." : "Signed out after 25 minutes of inactivity."}</p>
          )}

          {error && (
            <p role="alert" className={cn("mt-5 rounded-[var(--radius-control)] border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-2 text-[12.5px] text-[var(--danger)]", shake > 0 && "login-shake")} key={shake}>
              {error}
            </p>
          )}

          {step === "password" ? (
            <form ref={formRef} onSubmit={signIn} className="mt-5 space-y-3">
              <label className="block">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Username</span>
                <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" autoFocus required className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3.5 text-[14px] outline-none focus:border-[var(--accent-brass)] focus:ring-2 focus:ring-[var(--accent-brass)]/25" />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Password</span>
                <div className="relative mt-1">
                  <input type={show ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={updateCapsLock} onKeyUp={updateCapsLock} className="min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3.5 pr-12 text-[14px] outline-none focus:border-[var(--accent-brass)] focus:ring-2 focus:ring-[var(--accent-brass)]/25" />
                  <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-0.5 top-0.5 grid size-10 place-items-center rounded-[var(--radius-control)] text-[var(--text-muted)] hover:bg-[var(--surface-raised)]">
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </label>
              {capsLock && <p className="text-[11.5px] text-[var(--warning)]">Caps Lock is on.</p>}
              {turnstileEnabled && <div className="flex justify-center"><Turnstile onVerify={onVerify} theme={theme} resetNonce={resetNonce} nonce={nonce} action="login" /></div>}
              <button type="submit" disabled={loading || success || (turnstileEnabled && !token)} className="report-btn w-full disabled:opacity-60">
                {success ? <Check className="success-pop size-4" /> : showSpinner ? <Loader2 className="size-4 animate-spin" /> : null} Continue
              </button>
            </form>
          ) : (
            <form ref={formRef} onSubmit={(event) => { event.preventDefault(); void submitCode(code); }} className="mt-5 space-y-3">
              {!recovery ? (
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">6-digit code</span>
                  <OtpInput
                    className="mt-1"
                    value={code}
                    onChange={(next) => { setCode(next); setOtpError(""); }}
                    onComplete={(next) => void submitCode(next)}
                    disabled={loading || success}
                    busy={loading}
                    error={otpError}
                    resetKey={otpResetKey}
                    success={success}
                    autoFocus
                  />
                </div>
              ) : (
                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Recovery code</span>
                  <input value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} autoComplete="off" className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 font-mono text-[14px] outline-none focus:border-[var(--accent-brass)]" />
                </label>
              )}
              {turnstileEnabled && <div className="flex justify-center"><Turnstile onVerify={onVerify} theme={theme} resetNonce={resetNonce} nonce={nonce} action="totp" /></div>}
              <button type="submit" disabled={loading || success || (turnstileEnabled && !token) || (!recovery && code.length !== 6)} className="report-btn w-full disabled:opacity-60">
                {success ? <Check className="success-pop size-4" /> : showSpinner ? <Loader2 className="size-4 animate-spin" /> : null} Verify
              </button>
              <button type="button" onClick={() => { setRecovery((value) => !value); setError(""); setOtpError(""); setCode(""); setSuccess(false); }} className="w-full text-center text-[12px] font-semibold text-[var(--p-ink)] underline decoration-dotted underline-offset-4">
                {recovery ? "Use an authenticator code" : "Use a recovery code"}
              </button>
              <button type="button" onClick={() => { setStep("password"); setError(""); setOtpError(""); setCode(""); setSuccess(false); setRecovery(false); }} className="w-full text-center text-[12px] text-[var(--text-muted)]">Back to password</button>
              {/timed out/i.test(error) && <a href="/login" className="block text-center text-[12px] font-semibold text-[var(--p-ink)] underline decoration-dotted underline-offset-4">Sign in again</a>}
            </form>
          )}


        </div>
        <p className="mt-6 text-center text-[11.5px] text-[#6B6B6B]">ReachOut Analytics · Since 2023</p>
        <Link href="/" className="mt-1 block text-center text-[11.5px] font-medium text-[#0B0B0C] underline decoration-dotted underline-offset-4">Back to home</Link>
      </div>
      </main>
    </>
  );
}

export default function LoginPageClient(props: { turnstileEnabled: boolean; nonce?: string; expired?: boolean }) {
  return (
    <Suspense fallback={<main className="grid min-h-[100svh] place-items-center bg-[var(--surface-canvas)] text-sm text-[var(--text-muted)]">Loading sign in…</main>}>
      <LoginClient {...props} />
    </Suspense>
  );
}