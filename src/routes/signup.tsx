import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/signup")({
  component: SignUp,
});

function SignUp() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
    organizationId: "tenant-1",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validate passwords match
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    // Validate password strength
    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://localhost/api/v1/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          password: formData.password,
          organizationId: formData.organizationId,
        }),
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Sign up failed");
        setLoading(false);
        return;
      }

      // Store token in cookie
      const token = data.access_token || data.token;
      if (token) {
        document.cookie = `token=${token}; path=/; max-age=900; Secure; SameSite=Strict`;
      }

      // Store user info
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        localStorage.setItem("organizationId", data.user.organizationId);
      }

      // Clear any error
      setError("");

      // Wait a moment for cookie to be set, then redirect
      setTimeout(() => {
        navigate({ to: "/" });
      }, 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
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
          maxWidth: "450px",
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
            Create Your Account
          </p>
        </div>

        {/* Sign Up Form */}
        <form
          onSubmit={handleSignUp}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          {/* First Name & Last Name */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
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
                First Name
              </label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                placeholder="John"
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
                Last Name
              </label>
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                placeholder="Smith"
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
          </div>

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
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="john@example.com"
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
              name="password"
              value={formData.password}
              onChange={handleChange}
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
            <p
              style={{
                fontSize: "0.75rem",
                color: "hsl(var(--muted-foreground))",
                margin: "0.25rem 0 0 0",
              }}
            >
              At least 8 characters
            </p>
          </div>

          {/* Confirm Password Input */}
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
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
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

          {/* Sign Up Button */}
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
            {loading ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        {/* Sign In Link */}
        <div
          style={{
            marginTop: "1.5rem",
            textAlign: "center",
            paddingTop: "1.5rem",
            borderTop: "1px solid hsl(var(--border))",
          }}
        >
          <p style={{ margin: 0, fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" }}>
            Already have an account?{" "}
            <button
              onClick={() => navigate({ to: "/signin" })}
              style={{
                background: "none",
                border: "none",
                color: "hsl(var(--primary))",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "0.875rem",
                textDecoration: "underline",
              }}
            >
              Sign In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
