import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests, safeRedirect } from "@/lib/auth";
import { RegisterOrganisationError, registerOrganisation } from "@/lib/organisations";
import { routeTree } from "@/routeTree.gen";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  sessionStorage.clear();
  __resetAuthForTests();
});

afterEach(() => vi.unstubAllGlobals());

const VALID = {
  name: "  TradeOps Inc ",
  companyType: " Construction ",
  contactEmail: " contact@tradeops.com ",
  firstName: " John ",
  lastName: " Doe ",
  email: " john@tradeops.com ",
  password: " SecurePassword123",
  confirmPassword: " SecurePassword123",
};

describe("registerOrganisation", () => {
  it("posts org + admin fields to the public endpoint without a token", async () => {
    const fetchMock = vi.fn(async () =>
      json(201, { organisationId: "org_1", name: "TradeOps Inc" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const org = await registerOrganisation(VALID);

    expect(org).toEqual({
      organisationId: "org_1",
      name: "TradeOps Inc",
      adminEmail: "john@tradeops.com",
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost/api/v1/organisations");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(String(init.body))).toEqual({
      name: "TradeOps Inc",
      companyType: "Construction",
      contactEmail: "contact@tradeops.com",
      firstName: "John",
      lastName: "Doe",
      email: "john@tradeops.com",
      // passwords are never trimmed
      password: " SecurePassword123",
      confirmPassword: " SecurePassword123",
    });
  });

  it.each([
    [{ organizationId: "org_2" }],
    [{ organization_id: "org_2" }],
    [{ organisation: { organisationId: "org_2" } }],
  ])("reads the organisation ID from %j", async (body) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(201, body)),
    );
    expect((await registerOrganisation(VALID)).organisationId).toBe("org_2");
  });

  it("still succeeds if the response has no recognisable ID", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(201, { success: true })),
    );
    const org = await registerOrganisation(VALID);
    expect(org.organisationId).toBeUndefined();
    expect(org.name).toBe("TradeOps Inc");
  });

  it("rejects mismatched or short passwords without calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const err = (await registerOrganisation({
      ...VALID,
      password: "short",
      confirmPassword: "different",
    }).catch((e: unknown) => e)) as RegisterOrganisationError;

    expect(err).toBeInstanceOf(RegisterOrganisationError);
    expect(Object.keys(err.fieldErrors).sort()).toEqual(["confirmPassword", "password"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps 400 validation details to field errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(400, {
          code: "VALIDATION_ERROR",
          message: "The request contains invalid fields.",
          details: [{ field: "email", message: "Email already registered" }],
        }),
      ),
    );

    const err = (await registerOrganisation(VALID).catch(
      (e: unknown) => e,
    )) as RegisterOrganisationError;

    expect(err.message).toBe("The request contains invalid fields.");
    expect(err.fieldErrors).toEqual({ email: "Email already registered" });
  });
});

describe("/register-organisation route", () => {
  async function landOn(path: string) {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory({ initialEntries: [path] }),
    });
    await router.load();
    return router.state.location.pathname;
  }

  it("is reachable without signing in", async () => {
    expect(await landOn("/register-organisation")).toBe("/register-organisation");
  });

  it("sends signed-in users to the dashboard", async () => {
    sessionStorage.setItem(
      "structura.auth",
      JSON.stringify({
        status: "authenticated",
        session: {
          token: "t",
          userId: "u",
          userRole: "ADMIN",
          organisationId: "o",
          email: "",
          name: "",
          expiresAt: null,
        },
      }),
    );
    __resetAuthForTests();
    expect(await landOn("/register-organisation")).toBe("/");
  });

  it("is never used as a post-login redirect target", () => {
    expect(safeRedirect("/register-organisation")).toBe("/");
  });
});
