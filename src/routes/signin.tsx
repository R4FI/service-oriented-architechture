import { useState } from "react";
import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { getAuthState, login, safeRedirect } from "@/lib/auth";

type SignInSearch = {
  redirect?: string;
  reason?: "expired" | "password-changed";
};

export const Route = createFileRoute("/signin")({
  validateSearch: (search: Record<string, unknown>): SignInSearch => {
    const out: SignInSearch = {};
    if (typeof search["redirect"] === "string") out.redirect = safeRedirect(search["redirect"]);
    if (search["reason"] === "expired" || search["reason"] === "password-changed") {
      out.reason = search["reason"];
    }
    return out;
  },
  // Already signed in: skip the form and go where they were headed.
  beforeLoad: ({ search }) => {
    if (getAuthState().status === "authenticated") {
      throw redirect({ href: safeRedirect(search.redirect) });
    }
  },
  component: SignIn,
});

const NOTICES: Record<NonNullable<SignInSearch["reason"]>, string> = {
  expired: "Your session expired. Please sign in again.",
  "password-changed": "Password changed. Sign in with your new password.",
};

function SignIn() {
  const navigate = useNavigate();
  const search: SignInSearch = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // login() stores state and tells us the next step: /verify-otp, /change-password,
      // or the page the user originally asked for.
      const next = await login(email.trim(), password, search.redirect ?? "/");
      await navigate({ href: next, replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
      setLoading(false);
    }
  };

  const notice = search.reason ? NOTICES[search.reason] : null;

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "hsl(var(--background))",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "400px",
          padding: "2rem",
          backgroundColor: "hsl(var(--card))",
          border: "1px solid hsl(var(--border))",
          borderRadius: "0.75rem",
        }}
      >
        {/* Logo / Title */}
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <h1
            style={{
              fontSize: "1.75rem",
              fontWeight: 700,
              color: "hsl(var(--foreground))",
              margin: 0,
              marginBottom: "0.5rem",
            }}
          >
            Structura
          </h1>
          <p
            style={{
              fontSize: "0.875rem",
              color: "hsl(var(--muted-foreground))",
              margin: 0,
            }}
          >
            Construction Management Platform
          </p>
        </div>

        {/* Sign In Form */}
        <form
          onSubmit={handleSignIn}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          {/* Email Input */}
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.375rem",
                color: "hsl(var(--foreground))",
              }}
            >
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@tradeops.com"
              style={{
                width: "100%",
                padding: "0.75rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.5rem",
                fontSize: "0.875rem",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          {/* Password Input */}
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.375rem",
                color: "hsl(var(--foreground))",
              }}
            >
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                width: "100%",
                padding: "0.75rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.5rem",
                fontSize: "0.875rem",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          {notice && !error && (
            <div
              role="status"
              style={{
                padding: "0.75rem",
                backgroundColor: "hsl(var(--muted) / 0.5)",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.5rem",
                fontSize: "0.875rem",
              }}
            >
              {notice}
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div
              style={{
                padding: "0.75rem",
                backgroundColor: "hsl(var(--danger) / 0.1)",
                border: "1px solid hsl(var(--danger))",
                borderRadius: "0.5rem",
                color: "hsl(var(--danger))",
                fontSize: "0.875rem",
              }}
            >
              {error}
            </div>
          )}

          {/* Sign In Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "0.75rem",
              backgroundColor: loading ? "hsl(var(--muted))" : "hsl(var(--primary))",
              color: "hsl(var(--primary-foreground))",
              border: "none",
              borderRadius: "0.5rem",
              fontSize: "0.875rem",
              fontWeight: 600,
              cursor: loading ? "not-allowed" : "pointer",
              transition: "background-color 0.15s ease",
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p
          style={{
            marginTop: "1.5rem",
            fontSize: "0.75rem",
            color: "hsl(var(--muted-foreground))",
            textAlign: "center",
          }}
        >
          Accounts are created by your administrator. New workers sign in with the temporary
          password they were given.
        </p>
        <p
          style={{
            marginTop: "0.75rem",
            fontSize: "0.75rem",
            color: "hsl(var(--muted-foreground))",
            textAlign: "center",
          }}
        >
          New company?{" "}
          <Link
            to="/register-organisation"
            style={{ color: "hsl(var(--primary))", textDecoration: "none", fontWeight: 500 }}
          >
            Register your organisation
          </Link>
        </p>
      </div>
    </div>
  );
}
