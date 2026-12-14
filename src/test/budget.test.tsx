import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests } from "@/lib/auth";
import {
  addContractEntry,
  buildEntry,
  decideApproval,
  EMPTY_ENTRY,
  getBudgetDashboard,
} from "@/lib/budget";
import { routeTree } from "@/routeTree.gen";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const ok = (data: unknown, message?: string) => json(200, { success: true, message, data });

type Call = { url: string; method: string; body: unknown; headers: Record<string, string> };

function mockFetch(handler: (url: string, method: string) => Response) {
  const calls: Call[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({
      url,
      method,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      headers: (init?.headers ?? {}) as Record<string, string>,
    });
    return handler(url, method);
  });
  vi.stubGlobal("fetch", fn);
  return calls;
}

function seed(userRole: "ADMIN" | "WORKER") {
  sessionStorage.setItem(
    "structura.auth",
    JSON.stringify({
      status: "authenticated",
      session: {
        token: "tok",
        userId: "u-1",
        userRole,
        organisationId: "org-1",
        workerId: "wrk-1",
        email: "a@x.com",
        name: "Ann",
        expiresAt: null,
      },
    }),
  );
  __resetAuthForTests();
}

const DASHBOARD = {
  contracts: [
    {
      id: "PRJ-SK-401",
      name: "Skyline Tower",
      budget: 340000,
      cost: 89500,
      billed: 120000,
      margin: 25.4,
      completion: 70,
      type: "Direct",
    },
    {
      id: "CTR-2026-001",
      name: "Metro Plaza",
      budget: 185000,
      cost: 0,
      billed: 0,
      margin: -3.2,
      completion: 45,
      type: "Partner",
    },
  ],
  cashFlowData: [
    { month: "Oct", revenue: 0, cost: 0 },
    { month: "Nov", revenue: 0, cost: 0 },
    { month: "Dec", revenue: 120000, cost: 0 },
  ],
  approvalsQueue: [
    {
      itemType: "change_order",
      itemId: "CO #01",
      contractId: "PRJ-SK-401",
      title: "CO #01 Skyline Tower",
      amount: "+$4,850.00",
      description: "480V Arc Flash Study",
      status: "pending",
    },
  ],
  stats: {
    totalContractWip: "$525,000",
    grossMargin: "25.4%",
    pendingReceivables: "$0",
    partnerShare: "$0",
    mtdDirectCosts: "$0",
  },
  pagination: { page: 1, limit: 20, total: 2, pages: 1, hasMore: false },
};

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("budget API", () => {
  beforeEach(() => seed("ADMIN"));

  it("unwraps the envelope and sends only token + organisation headers", async () => {
    const calls = mockFetch(() => ok(DASHBOARD));
    const data = await getBudgetDashboard({ filter: "Direct", dateRange: "This Month", page: 2 });
    expect(data.contracts).toHaveLength(2);
    expect(calls[0]!.url).toBe(
      "http://localhost/api/v1/budget?filter=Direct&dateRange=This+Month&page=2",
    );
    expect(calls[0]!.headers).toEqual({
      Authorization: "Bearer tok",
      "X-Organisation-ID": "org-1",
    });
  });

  it("surfaces backend error messages, joining validation arrays", async () => {
    mockFetch(() =>
      json(400, { message: ["amount must be a number", "amount required"], statusCode: 400 }),
    );
    await expect(
      addContractEntry("PRJ-SK-401", { entryType: "expense", amount: 1 }),
    ).rejects.toThrow("amount must be a number\namount required");
  });

  it("posts approvals with the documented body", async () => {
    const calls = mockFetch(() =>
      ok({
        itemId: "CO #01",
        contractId: "PRJ-SK-401",
        previousStatus: "Pending Approval",
        newStatus: "Approved",
      }),
    );
    const res = await decideApproval({
      itemType: "change_order",
      itemId: "CO #01",
      action: "approve",
      approverComments: "safety",
    });
    expect(res.newStatus).toBe("Approved");
    expect(calls[0]!.url).toBe("http://localhost/api/v1/budget/approval");
    expect(calls[0]!.method).toBe("POST");
    expect(calls[0]!.body).toEqual({
      itemType: "change_order",
      itemId: "CO #01",
      action: "approve",
      approverComments: "safety",
    });
  });

  it("encodes contract ids in entry URLs", async () => {
    const calls = mockFetch(() => ok({ id: "li-001", entryType: "line_item" }));
    await addContractEntry("PRJ SK#1", { entryType: "line_item", description: "x" });
    expect(calls[0]!.url).toBe("http://localhost/api/v1/budget/PRJ%20SK%231/entries");
  });
});

describe("buildEntry", () => {
  it("builds a line item with only the numbers given", () => {
    expect(
      buildEntry({
        ...EMPTY_ENTRY,
        entryType: "line_item",
        description: " Panel ",
        budgeted: "120000",
        spent: "89500",
      }),
    ).toEqual({
      errors: {},
      entry: { entryType: "line_item", description: "Panel", budgeted: 120000, spent: 89500 },
    });
  });

  it("requires an amount for invoices, change orders and expenses", () => {
    for (const entryType of ["invoice", "change_order", "expense"] as const) {
      const { entry, errors } = buildEntry({ ...EMPTY_ENTRY, entryType });
      expect(entry).toBeUndefined();
      expect(errors["amount"]).toBeTruthy();
    }
  });

  it("builds an invoice with status and an ISO date", () => {
    const { entry } = buildEntry({
      ...EMPTY_ENTRY,
      entryType: "invoice",
      amount: "65000",
      status: "Pending",
      date: "2026-12-12",
    });
    expect(entry).toMatchObject({ entryType: "invoice", amount: 65000, status: "Pending" });
    expect((entry as { date: string }).date).toMatch(/^2026-12-1[12]T/);
  });

  it("builds change orders without date or status", () => {
    expect(
      buildEntry({
        ...EMPTY_ENTRY,
        entryType: "change_order",
        amount: "4850",
        description: "Arc flash",
        date: "2026-01-01",
      }).entry,
    ).toEqual({ entryType: "change_order", amount: 4850, description: "Arc flash" });
  });

  it("rejects negative numbers", () => {
    expect(
      buildEntry({ ...EMPTY_ENTRY, entryType: "expense", amount: "-5" }).errors["amount"],
    ).toBeTruthy();
  });
});

async function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  return router;
}

describe("Budget page", () => {
  it("renders stats, contracts and approvals, and approving posts then reloads", async () => {
    seed("ADMIN");
    let approved = false;
    const calls = mockFetch((url, method) => {
      if (url.endsWith("/budget/approval") && method === "POST") {
        approved = true;
        return ok(
          {
            itemId: "CO #01",
            contractId: "PRJ-SK-401",
            previousStatus: "Pending Approval",
            newStatus: "Approved",
          },
          "Item approved successfully",
        );
      }
      if (url.includes("/budget")) {
        return ok(approved ? { ...DASHBOARD, approvalsQueue: [] } : DASHBOARD);
      }
      return json(404, { message: "nope" });
    });

    await renderAt("/budget");

    expect(await screen.findByText("Skyline Tower")).toBeInTheDocument();
    expect(screen.getByText("Metro Plaza")).toBeInTheDocument();
    expect(screen.getByText("$525,000")).toBeInTheDocument();
    expect(screen.getByText("$340,000.00")).toBeInTheDocument();
    expect(screen.getByText("-3.2%")).toBeInTheDocument();
    expect(screen.getByText("CO #01 Skyline Tower")).toBeInTheDocument();
    expect(screen.getByText("+$4,850.00")).toBeInTheDocument();

    const dashboardLoads = () =>
      calls.filter((c) => c.method === "GET" && c.url.includes("/budget?")).length;
    const before = dashboardLoads();

    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => expect(screen.getByText("Nothing to approve")).toBeInTheDocument());
    const post = calls.find((c) => c.method === "POST")!;
    expect(post.url).toBe("http://localhost/api/v1/budget/approval");
    expect(post.body).toEqual({
      itemType: "change_order",
      itemId: "CO #01",
      action: "approve",
      contractId: "PRJ-SK-401",
    });
    expect(dashboardLoads()).toBeGreaterThan(before);
    expect(screen.getByText(/CO #01 approved/)).toBeInTheDocument();
  });

  it("opens the contract drawer and approves a draft invoice", async () => {
    seed("ADMIN");
    const calls = mockFetch((url, method) => {
      if (url.endsWith("/budget/PRJ-SK-401")) {
        return ok({
          id: "PRJ-SK-401",
          name: "Skyline Tower",
          client: "Skyline Property Group",
          type: "Direct",
          budget: 344850,
          spent: 89500,
          billed: 185000,
          margin: 51.6,
          completion: 70,
          lineItems: [
            {
              id: "li-001",
              description: "3-Phase Panel Upgrade",
              budgeted: 120000,
              spent: 89500,
              billed: 0,
              margin: 0,
            },
          ],
          invoices: [{ id: "INV-2026-0002", amount: 65000, date: "2026-12-12", status: "Draft" }],
          changeOrders: [],
          expenses: [],
        });
      }
      if (url.endsWith("/budget/approval") && method === "POST") {
        return ok({
          itemId: "INV-2026-0002",
          contractId: "PRJ-SK-401",
          previousStatus: "Draft",
          newStatus: "Pending",
        });
      }
      return ok(DASHBOARD);
    });

    await renderAt("/budget");
    fireEvent.click(await screen.findByText("Skyline Tower"));

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("3-Phase Panel Upgrade")).toBeInTheDocument();
    expect(within(dialog).getByText("Client: Skyline Property Group")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "POST")?.body).toEqual({
        itemType: "invoice",
        itemId: "INV-2026-0002",
        action: "approve",
        contractId: "PRJ-SK-401",
      }),
    );
    expect(
      await within(dialog).findByText(/INV-2026-0002 approved \(now Pending\)/),
    ).toBeInTheDocument();
  });

  it("redirects workers away", async () => {
    seed("WORKER");
    mockFetch(() => json(200, { items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 0 }));
    const router = await renderAt("/budget");
    await waitFor(() => expect(router.state.location.pathname).toBe("/assignments"));
  });
});
