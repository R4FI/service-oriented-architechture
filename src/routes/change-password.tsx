import { useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { changePassword, getAuthState } from "@/lib/auth";

export const Route = createFileRoute("/change-password")({
  // Forced first-login step: only reachable after login/OTP said a change is required.
  beforeLoad: () => {
    const state = getAuthState();
    if (state.status === "authenticated") throw redirect({ to: "/" });
    if (state.status === "otp") throw redirect({ to: "/verify-otp" });
    if (state.status !== "password") throw redirect({ to: "/signin" });
  },
  component: ChangePassword,
});

function ChangePassword() {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState<"weak" | "medium" | "strong" | null>(
    null,
  );

  const validatePasswordStrength = (password: string) => {
    if (password.length < 8) return "weak";
    if (/[A-Z]/.test(password) && /[0-9]/.test(password) && /[!@#$%^&*]/.test(password)) {
      return "strong";
    }
    return "medium";
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pwd = e.target.value;
    setNewPassword(pwd);
    setPasswordStrength(validatePasswordStrength(pwd));
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from the temporary password");
      return;
    }

    setLoading(true);
    try {
      // The backend revokes the temporary token, so the user signs in again with the new
      // password. The original destination is carried over.
      const redirectTo = await changePassword(currentPassword, newPassword, confirmPassword);
      await navigate({
        to: "/signin",
        search: {
          reason: "password-changed",
          ...(redirectTo !== "/" ? { redirect: redirectTo } : {}),
        },
        replace: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to change password");
      setLoading(false);
    }
  };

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
            Change Password
          </h1>
          <p
            style={{
              fontSize: "0.875rem",
              color: "hsl(var(--muted-foreground))",
              margin: 0,
            }}
          >
            You must change your password on first login
          </p>
        </div>

        {/* Change Password Form */}
        <form
          onSubmit={handleChangePassword}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          {/* Current Password */}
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
              Temporary Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="The password you just signed in with"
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

          {/* New Password */}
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
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={handlePasswordChange}
              placeholder="Enter new password (min 8 characters)"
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

            {/* Password Strength Indicator */}
            {newPassword && (
              <div
                style={{
                  marginTop: "0.5rem",
                  display: "flex",
                  gap: "0.25rem",
                }}
              >
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: "4px",
                      borderRadius: "2px",
                      backgroundColor:
                        (passwordStrength === "weak" && i <= 1) ||
                        (passwordStrength === "medium" && i <= 2) ||
                        (passwordStrength === "strong" && i <= 3)
                          ? passwordStrength === "strong"
                            ? "hsl(var(--success))"
                            : passwordStrength === "medium"
                              ? "hsl(var(--warning))"
                              : "hsl(var(--danger))"
                          : "hsl(var(--border))",
                    }}
                  />
                ))}
              </div>
            )}
            {passwordStrength && (
              <p
                style={{
                  margin: "0.5rem 0 0 0",
                  fontSize: "0.75rem",
                  color:
                    passwordStrength === "strong"
                      ? "hsl(var(--success))"
                      : passwordStrength === "medium"
                        ? "hsl(var(--warning))"
                        : "hsl(var(--danger))",
                }}
              >
                Strength: {passwordStrength.charAt(0).toUpperCase() + passwordStrength.slice(1)}
              </p>
            )}
          </div>

          {/* Confirm Password */}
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
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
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

          {/* Change Password Button */}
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
            {loading ? "Changing..." : "Change Password"}
          </button>
        </form>

        {/* Info Box */}
        <div
          style={{
            marginTop: "1.5rem",
            padding: "0.75rem",
            backgroundColor: "hsl(var(--muted) / 0.5)",
            borderRadius: "0.375rem",
            fontSize: "0.75rem",
            color: "hsl(var(--muted-foreground))",
          }}
        >
          <p style={{ margin: "0 0 0.25rem 0", fontWeight: 500 }}>Password Requirements:</p>
          <ul style={{ margin: "0.5rem 0", paddingLeft: "1.25rem" }}>
            <li>At least 8 characters</li>
            <li>Mix of uppercase, lowercase, numbers, and symbols for strong password</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
