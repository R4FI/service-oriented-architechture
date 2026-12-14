import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  __resetAuthForTests,
  authFetch,
  authHeaders,
  changePassword,
  getAuthState,
  login,
  logout,
  safeRedirect,
  setUnauthorizedHandler,
  verifyOtp,
} from "@/lib/auth";
import { routeTree } from "@/routeTree.gen";

const b64url = (obj: unknown) =>
  btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function jwt(claims: Record<string, unknown>) {
  const exp = Math.floor(Date.now() / 1000) + 900;
  return `${b64url({ alg: "none" })}.${b64url({ exp, ...claims })}.sig`;
}

const ADMIN_TOKEN = jwt({ sub: "admin-1", role: "ADMIN" });
const WORKER_TOKEN = jwt({ sub: "user-2", role: "WORKER" });

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

type Handler = (url: string, init?: RequestInit) => Response;

function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const key = Object.keys(routes).find((path) => url.endsWith(path));
    if (!key) throw new Error(`Unexpected fetch ${url}`);
    return routes[key]!(url, init);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const me =
  (orgKey = "organization_id") =>
  () =>
    json(200, { email: "a@x.com", name: "Ann Admin", [orgKey]: "org-1" });

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  __resetAuthForTests();
  setUnauthorizedHandler(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("safeRedirect", () => {
  it.each([
    ["/projects?page=2", "/projects?page=2"],
    ["//evil.com", "/"],
    ["/\\evil.com", "/"],
    ["https://evil.com", "/"],
    ["javascript:alert(1)", "/"],
    ["/signin", "/"],
    ["/\t/evil.com", "/"],
    [undefined, "/"],
  ])("%s -> %s", (input, expected) => {
    expect(safeRedirect(input)).toBe(expected);
  });
});

describe("login flow", () => {
  it("signs straight in when no extra steps are required", async () => {
    mockApi({
      "/auth/login": () => json(200, { access_token: ADMIN_TOKEN }),
      "/auth/me": me(),
    });

    const next = await login("a@x.com", "pw", "/projects");

    expect(next).toBe("/projects");
    const state = getAuthState();
    expect(state.status).toBe("authenticated");
    expect(authHeaders(null)).toEqual({
      Authorization: `Bearer ${ADMIN_TOKEN}`,
      "X-User-ID": "admin-1",
      "X-Role": "ADMIN",
      "X-Organisation-ID": "org-1",
    });
  });

  it("accepts camelCase organizationId from /auth/me", async () => {
    mockApi({
      "/auth/login": () => json(200, { access_token: ADMIN_TOKEN }),
      "/auth/me": me("organizationId"),
    });
    await login("a@x.com", "pw");
    expect(authHeaders(null)["X-Organisation-ID"]).toBe("org-1");
  });

  it("walks a new worker through OTP and forced password change, then back to sign-in", async () => {
    mockApi({
      "/auth/login": () => json(200, { access_token: "temp-1", requires_otp_verification: true }),
      "/auth/verify-otp": (_url, init) => {
        expect(JSON.parse(String(init?.body))).toEqual({ email: "w@x.com", otp: "123456" });
        return json(200, { access_token: "temp-2", requires_password_change: true });
      },
      "/auth/change-password": (_url, init) => {
        expect((init?.headers as Record<string, string>)["Authorization"]).toBe("Bearer temp-2");
        return json(200, { success: true, access_token: null });
      },
    });

    expect(await login("w@x.com", "Temp#123", "/assignments")).toBe("/verify-otp");
    expect(getAuthState().status).toBe("otp");
    // A pending login is not a session: no auth headers are sent to the API.
    expect(authHeaders(null)).toEqual({});

    expect(await verifyOtp("123456")).toBe("/change-password");
    expect(getAuthState().status).toBe("password");

    expect(await changePassword("Temp#123", "NewPass#1", "NewPass#1")).toBe("/assignments");
    expect(getAuthState().status).toBe("anonymous");
  });

  it("looks up the workerId for WORKER sessions", async () => {
    mockApi({
      "/auth/login": () => json(200, { access_token: WORKER_TOKEN }),
      "/auth/me": me(),
      "/workers/me": () => json(200, { workerId: "wrk-9" }),
    });
    await login("w@x.com", "pw");
    expect(authHeaders(null)["X-Worker-ID"]).toBe("wrk-9");
  });

  it("resets the login when OTP is blocked", async () => {
    mockApi({
      "/auth/login": () => json(200, { access_token: "temp-1", requires_otp_verification: true }),
      "/auth/verify-otp": () => json(403, { message: "Blocked", errorCode: "OTP_BLOCKED" }),
    });
    await login("w@x.com", "pw");
    await expect(verifyOtp("000000")).rejects.toMatchObject({ code: "OTP_BLOCKED" });
    expect(getAuthState().status).toBe("anonymous");
  });

  it.each(["12345", "1234567", "12a456", "ABCDEF", ""])(
    "rejects malformed OTP %j without calling the API",
    async (bad) => {
      const fetchMock = mockApi({
        "/auth/login": () => json(200, { access_token: "temp-1", requires_otp_verification: true }),
      });
      await login("w@x.com", "pw");
      fetchMock.mockClear();
      await expect(verifyOtp(bad)).rejects.toMatchObject({ code: "OTP_FORMAT" });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(getAuthState().status).toBe("otp");
    },
  );

  it("sends OTPs with leading zeros as a string", async () => {
    let sent: unknown;
    mockApi({
      "/auth/login": () => json(200, { access_token: "temp-1", requires_otp_verification: true }),
      "/auth/verify-otp": (_url, init) => {
        sent = JSON.parse(String(init?.body)).otp;
        return json(200, { access_token: "temp-2", requires_password_change: true });
      },
    });
    await login("w@x.com", "pw");
    await verifyOtp("012345");
    expect(sent).toBe("012345");
  });

  it("surfaces the backend message on bad credentials", async () => {
    mockApi({ "/auth/login": () => json(401, { message: "Invalid credentials" }) });
    await expect(login("a@x.com", "nope")).rejects.toThrow("Invalid credentials");
    expect(getAuthState().status).toBe("anonymous");
  });
});

describe("session lifecycle", () => {
  async function signIn() {
    mockApi({
      "/auth/login": () => json(200, { access_token: ADMIN_TOKEN }),
      "/auth/me": me(),
      "/auth/signout": () => json(200, {}),
      "/projects": () => json(401, {}),
    });
    await login("a@x.com", "pw");
  }

  it("survives a reload via sessionStorage", async () => {
    await signIn();
    __resetAuthForTests();
    expect(getAuthState().status).toBe("authenticated");
  });

  it("drops an expired session", () => {
    const expired = `${b64url({})}.${b64url({ sub: "x", role: "ADMIN", exp: 1 })}.s`;
    sessionStorage.setItem(
      "structura.auth",
      JSON.stringify({
        status: "authenticated",
        session: {
          token: expired,
          userId: "x",
          userRole: "ADMIN",
          organisationId: "o",
          email: "",
          name: "",
          expiresAt: 1000,
        },
      }),
    );
    expect(getAuthState().status).toBe("anonymous");
  });

  it("logout clears the session and every legacy key", async () => {
    await signIn();
    localStorage.setItem("access_token", "old");
    localStorage.setItem("user_email", "old");
    logout();
    expect(getAuthState().status).toBe("anonymous");
    expect(sessionStorage.getItem("structura.auth")).toBeNull();
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("user_email")).toBeNull();
  });

  it("a 401 from the API signs the user out and notifies the router", async () => {
    await signIn();
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    await authFetch("http://localhost/api/v1/projects");
    expect(getAuthState().status).toBe("anonymous");
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});

describe("route guards", () => {
  async function landOn(path: string) {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory({ initialEntries: [path] }),
    });
    await router.load();
    return router.state.location;
  }

  function seed(state: unknown) {
    sessionStorage.setItem("structura.auth", JSON.stringify(state));
    __resetAuthForTests();
  }

  const session = (userRole: "ADMIN" | "WORKER") => ({
    status: "authenticated",
    session: {
      token: "t",
      userId: "u",
      userRole,
      organisationId: "o",
      workerId: "w",
      email: "",
      name: "",
      expiresAt: null,
    },
  });
  const pending = (status: "otp" | "password") => ({
    status,
    email: "w@x.com",
    token: "t",
    expiresAt: null,
    redirectTo: "/",
  });

  it("sends anonymous users to /signin and remembers where they were going", async () => {
    const loc = await landOn("/projects?page=2");
    expect(loc.pathname).toBe("/signin");
    expect(loc.search).toEqual({ redirect: "/projects?page=2" });
  });

  it("does not let a half-finished login skip OTP", async () => {
    seed(pending("otp"));
    expect((await landOn("/")).pathname).toBe("/verify-otp");
  });

  it("does not let a half-finished login skip the password change", async () => {
    seed(pending("password"));
    expect((await landOn("/projects")).pathname).toBe("/change-password");
  });

  it("keeps anonymous users off the OTP and change-password pages", async () => {
    expect((await landOn("/verify-otp")).pathname).toBe("/signin");
    expect((await landOn("/change-password")).pathname).toBe("/signin");
  });

  it("bounces signed-in users away from /signin", async () => {
    seed(session("ADMIN"));
    expect((await landOn("/signin?redirect=%2Fworkers")).pathname).toBe("/workers");
  });

  it("ignores off-site redirect targets", async () => {
    seed(session("ADMIN"));
    expect((await landOn("/signin?redirect=%2F%2Fevil.com")).pathname).toBe("/");
  });

  it("routes each role to its own assignments page", async () => {
    seed(session("WORKER"));
    expect((await landOn("/assignments-admin")).pathname).toBe("/assignments");
    seed(session("ADMIN"));
    expect((await landOn("/assignments")).pathname).toBe("/assignments-admin");
    expect((await landOn("/assignments-admin")).pathname).toBe("/assignments-admin");
  });

  it("keeps workers off the admin-only Workers page", async () => {
    seed(session("WORKER"));
    expect((await landOn("/workers")).pathname).toBe("/assignments");
    seed(session("ADMIN"));
    expect((await landOn("/workers")).pathname).toBe("/workers");
  });

  it("no longer has a public /signup page", async () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/signup").some((m) => m.routeId === "/signup")).toBe(false);
  });
});
