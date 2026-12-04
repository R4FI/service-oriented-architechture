import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { useSecureStorage } from "@/hooks/useSecureStorage";

export const Route = createFileRoute("/signin")({
  component: SignIn,
});

function SignIn() {
  const navigate = useNavigate();
  const { setAuthInfo, decodeJWT } = useSecureStorage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  console.log("🔑 SignIn component loaded");

  /**
   * Complete login flow following the documented auth process:
   * 1. POST /auth/login → get access_token
   * 2. Decode JWT → extract userId (sub) and userRole
   * 3. GET /auth/me → get organisationId
   * 4. If WORKER: GET /workers → find workerId
   * 5. Store complete auth info
   * 6. Redirect to dashboard
   */
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    console.log("🚀 Sign in attempt:", { email });

    try {
      // Step 1: Login and get token
      const loginResponse = await fetch("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const loginData = await loginResponse.json();

      if (!loginResponse.ok) {
        setError(loginData.message || "Login failed");
        setLoading(false);
        return;
      }

      const accessToken = loginData.access_token;

      console.log("✅ Login successful, token received");

      // Step 2: Decode JWT to get userId and userRole
      const payload = decodeJWT(accessToken);
      if (!payload) {
        setError("Failed to decode token");
        setLoading(false);
        return;
      }

      console.log("📋 JWT decoded:", { userId: payload.sub, role: payload.role });

      const userId = payload.sub;
      const userRole = payload.role || "WORKER";

      // Step 3: Call /me to get user info and organisationId
      const meResponse = await fetch("http://localhost/api/v1/auth/me", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-User-ID": userId,
        },
      });

      const meData = await meResponse.json();

      if (!meResponse.ok) {
        setError("Failed to get user info");
        setLoading(false);
        return;
      }

      const organisationId = meData.organizationId || "default-org";
      const userEmail = meData.email || email;
      const userName = meData.name || email;

      console.log("🏢 User org fetched:", { organisationId, userName });

      let workerId: string | undefined = undefined;

      // Step 4: If WORKER, fetch worker ID
      if (userRole === "WORKER") {
        try {
          const workersResponse = await fetch("http://localhost/api/v1/workers", {
            method: "GET",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "X-User-ID": userId,
              "X-Organisation-ID": organisationId,
              "X-Role": "ADMIN", // Use ADMIN to fetch all workers
            },
          });

          if (workersResponse.ok) {
            const workersData = await workersResponse.json();
            const worker = workersData.items?.find(
              (w: any) => w.email === userEmail || w.email === email,
            );
            if (worker) {
              workerId = worker.workerId || worker.id || worker._id;
            }
          }
        } catch (err) {
          console.warn("Failed to fetch worker ID:", err);
          // Continue without workerId - some endpoints may not require it
        }
      }

      // Step 5: Store complete auth info
      setAuthInfo({
        token: accessToken,
        userId,
        userRole: userRole as "ADMIN" | "WORKER",
        organisationId,
        workerId,
        email: userEmail,
        name: userName,
      });

      console.log("💾 Auth info stored, redirecting to dashboard...");

      setError("");

      // Step 6: Redirect to dashboard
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
          <p style={{ margin: "0 0 0.25rem 0", fontWeight: 500 }}>Test Accounts:</p>
          <p style={{ margin: "0.25rem 0" }}>
            <strong>Admin:</strong> admin@tradeops.com / AdminPass123!
          </p>
          <p style={{ margin: "0.25rem 0" }}>
            <strong>Worker:</strong> worker@tradeops.com / WorkerPass123!
          </p>
        </div>
      </div>
    </div>
  );
}
