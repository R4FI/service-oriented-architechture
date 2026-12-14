import { useRef, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { OTPInput, REGEXP_ONLY_DIGITS, type SlotProps } from "input-otp";
import {
  AuthError,
  OTP_LENGTH,
  cancelLogin,
  getAuthState,
  resendOtp,
  useAuthState,
  verifyOtp,
} from "@/lib/auth";

export const Route = createFileRoute("/verify-otp")({
  // Only reachable mid-login, right after a password login that requires OTP.
  beforeLoad: () => {
    const state = getAuthState();
    if (state.status === "authenticated") throw redirect({ to: "/" });
    if (state.status === "password") throw redirect({ to: "/change-password" });
    if (state.status !== "otp") throw redirect({ to: "/signin" });
  },
  component: VerifyOTP,
});

/** Keep only digits from pasted text, so "123 456" or "123-456" from an email still works. */
const digitsOnly = (text: string) => text.replace(/\D/g, "").slice(0, OTP_LENGTH);

function OtpBox({ slot, invalid }: { slot: SlotProps; invalid: boolean }) {
  const borderColor = invalid
    ? "hsl(var(--danger))"
    : slot.isActive
      ? "hsl(var(--ring))"
      : "hsl(var(--border))";
  return (
    <div
      style={{
        position: "relative",
        width: "3rem",
        height: "3.5rem",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: `1px solid ${borderColor}`,
        borderRadius: "0.5rem",
        backgroundColor: "hsl(var(--background))",
        color: "hsl(var(--foreground))",
        fontSize: "1.5rem",
        fontWeight: 600,
        fontVariantNumeric: "tabular-nums",
        boxShadow: slot.isActive ? `0 0 0 3px hsl(var(--ring) / 0.2)` : "none",
        transition: "border-color 0.15s ease, box-shadow 0.15s ease",
      }}
    >
      {slot.char}
      {slot.hasFakeCaret && (
        <div
          aria-hidden
          style={{
            width: "1px",
            height: "1.5rem",
            backgroundColor: "hsl(var(--foreground))",
          }}
        />
      )}
    </div>
  );
}

function VerifyOTP() {
  const navigate = useNavigate();
  const auth = useAuthState();
  const userEmail = auth.status === "otp" ? auth.email : "";
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [attemptsRemaining, setAttemptsRemaining] = useState(3);
  const [resendLoading, setResendLoading] = useState(false);

  const isComplete = otp.length === OTP_LENGTH;
  // Auto-submit (onComplete) and Enter can fire in the same tick, before `loading` re-renders.
  const inFlight = useRef(false);

  const submit = async (code: string) => {
    if (inFlight.current || code.length !== OTP_LENGTH) return;
    inFlight.current = true;
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const next = await verifyOtp(code);
      await navigate({ href: next, replace: true });
    } catch (err) {
      if (err instanceof AuthError && err.code === "OTP_BLOCKED") {
        // verifyOtp() already reset the login; the user has to start over.
        setError("Too many attempts. Sign in again to get a new code.");
      } else {
        const message = err instanceof Error ? err.message : "Invalid code";
        const match = message.match(/(\d+) attempts? remaining/);
        if (match?.[1]) setAttemptsRemaining(parseInt(match[1], 10));
        setError(message);
        setOtp(""); // clear the boxes so the next code can be typed straight away
      }
      setLoading(false);
      inFlight.current = false;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submit(otp);
  };

  const handleResendOTP = async () => {
    setResendLoading(true);
    setError("");
    setInfo("");
    try {
      await resendOtp();
      setInfo("A new code has been sent to your email.");
      setAttemptsRemaining(3);
      setOtp("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send a new code.");
    } finally {
      setResendLoading(false);
    }
  };

  const backToSignIn = () => {
    cancelLogin();
    void navigate({ to: "/signin", replace: true });
  };

  const blocked = attemptsRemaining <= 0;

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "hsl(var(--background))",
        padding: "1rem",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "420px",
          padding: "2rem",
          backgroundColor: "hsl(var(--card))",
          border: "1px solid hsl(var(--border))",
          borderRadius: "0.75rem",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "1.75rem" }}>
          <h1
            style={{
              fontSize: "1.75rem",
              fontWeight: 700,
              color: "hsl(var(--foreground))",
              margin: "0 0 0.5rem",
            }}
          >
            Check your email
          </h1>
          <p
            style={{
              fontSize: "0.875rem",
              color: "hsl(var(--muted-foreground))",
              margin: 0,
              lineHeight: 1.5,
            }}
          >
            We sent a {OTP_LENGTH}-digit code to
            <br />
            <strong style={{ color: "hsl(var(--foreground))" }}>{userEmail}</strong>
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}
        >
          <div style={{ display: "flex", justifyContent: "center" }}>
            <OTPInput
              aria-label={`${OTP_LENGTH}-digit verification code`}
              maxLength={OTP_LENGTH}
              value={otp}
              onChange={(value) => {
                setOtp(value);
                if (error) setError("");
              }}
              // Submits as soon as the last digit is typed or a full code is pasted.
              onComplete={(value: string) => void submit(value)}
              pattern={REGEXP_ONLY_DIGITS}
              pasteTransformer={digitsOnly}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              disabled={loading || blocked}
              render={({ slots }) => (
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  {slots.map((slot, i) => (
                    <OtpBox key={i} slot={slot} invalid={!!error && !otp} />
                  ))}
                </div>
              )}
            />
          </div>

          {error && (
            <div
              role="alert"
              style={{
                padding: "0.75rem",
                backgroundColor: "hsl(var(--danger) / 0.1)",
                border: "1px solid hsl(var(--danger))",
                borderRadius: "0.5rem",
                color: "hsl(var(--danger))",
                fontSize: "0.875rem",
                textAlign: "center",
              }}
            >
              {error}
            </div>
          )}

          {info && !error && (
            <div
              role="status"
              style={{
                padding: "0.75rem",
                backgroundColor: "hsl(var(--muted) / 0.5)",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.5rem",
                fontSize: "0.875rem",
                textAlign: "center",
              }}
            >
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !isComplete || blocked}
            style={{
              padding: "0.75rem",
              backgroundColor:
                loading || !isComplete || blocked ? "hsl(var(--muted))" : "hsl(var(--primary))",
              color: "hsl(var(--primary-foreground))",
              border: "none",
              borderRadius: "0.5rem",
              fontSize: "0.875rem",
              fontWeight: 600,
              cursor: loading || !isComplete || blocked ? "not-allowed" : "pointer",
              transition: "background-color 0.15s ease",
              opacity: loading || !isComplete || blocked ? 0.6 : 1,
            }}
          >
            {loading ? "Verifying..." : "Verify"}
          </button>

          <p
            style={{
              margin: 0,
              fontSize: "0.75rem",
              color: "hsl(var(--muted-foreground))",
              textAlign: "center",
            }}
          >
            {attemptsRemaining} {attemptsRemaining === 1 ? "attempt" : "attempts"} remaining
          </p>
        </form>

        <div
          style={{
            marginTop: "1.5rem",
            paddingTop: "1.25rem",
            borderTop: "1px solid hsl(var(--border))",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "0.5rem",
            fontSize: "0.875rem",
          }}
        >
          <p style={{ margin: 0, color: "hsl(var(--muted-foreground))" }}>
            Didn&apos;t get a code?{" "}
            <button
              type="button"
              onClick={handleResendOTP}
              disabled={resendLoading}
              style={{
                padding: 0,
                background: "none",
                border: "none",
                color: "hsl(var(--primary))",
                fontSize: "inherit",
                fontWeight: 600,
                cursor: resendLoading ? "not-allowed" : "pointer",
                opacity: resendLoading ? 0.6 : 1,
              }}
            >
              {resendLoading ? "Sending..." : "Resend code"}
            </button>
          </p>
          <button
            type="button"
            onClick={backToSignIn}
            style={{
              padding: 0,
              background: "none",
              border: "none",
              color: "hsl(var(--muted-foreground))",
              fontSize: "inherit",
              cursor: "pointer",
              textDecoration: "underline",
            }}
          >
            Back to sign in
          </button>
        </div>
      </div>
    </div>
  );
}
