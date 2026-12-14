import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests } from "@/lib/auth";
import { approveInventoryRequest, qty, writeOffInventory } from "@/lib/inventoryRequests";
import { routeTree } from "@/routeTree.gen";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function seed(userRole: "ADMIN" | "WORKER") {
  sessionStorage.setItem(
    "structura.auth",
    JSON.stringify({
      status: "authenticated",
      session: {
        token: "tok",
        userId: "u1",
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

const line = (over: Record<string, string> = {}) => ({
  itemId: 1,
  name: "Copper Pipe 3m",
  sku: "PLM-CU-300",
  requested: "5 lengths",
  issued: "0 lengths",
  returned: "0 lengths",
  lost: "0 lengths",
  damaged: "0 lengths",
  outstanding: "0 lengths",
  ...over,
});

const request = (requestId: string, status: string, lineOver: Record<string, string> = {}) => ({
  requestId,
  workerId: "wrk-1",
  assignmentId: "asn_1",
  workOrderId: "wo_1",
  status,
  version: 0,
  note: "need pipe",
  createdAt: "2026-12-14T19:40:34.675Z",
  updatedAt: "2026-12-14T19:40:34.675Z",
  lines: [line(lineOver)],
});

const page = (requests: unknown[]) => ({
  success: true,
  data: { requests, pagination: { page: 1, limit: 25, total: requests.length, pages: 1 } },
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

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("inventory request client", () => {
  it("parses formatted quantities", () => {
    expect(qty("5 lengths")).toBe(5);
    expect(qty("1,200 units")).toBe(1200);
    expect(qty("")).toBe(0);
  });

  it("sends only overrides and the note on approve, and trims write-off notes", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (_u: string, _i?: RequestInit) =>
      json(200, { success: true, data: request("REQ-1", "ISSUED") }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await approveInventoryRequest("REQ-1", [{ itemId: 1, quantity: 3 }], " ok ");
    let [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://localhost/api/v1/inventory-requests/REQ-1/approve");
    expect(JSON.parse(String(init!.body))).toEqual({
      lines: [{ itemId: 1, quantity: 3 }],
      note: "ok",
    });

    await approveInventoryRequest("REQ-1", []);
    [, init] = fetchMock.mock.calls[1]!;
    expect(JSON.parse(String(init!.body))).toEqual({});

    await writeOffInventory("REQ-1", [{ itemId: 1, quantity: 2, outcome: "LOST", note: "  " }]);
    [url, init] = fetchMock.mock.calls[2]!;
    expect(url).toBe("http://localhost/api/v1/inventory-requests/REQ-1/write-off");
    expect(JSON.parse(String(init!.body))).toEqual({
      lines: [{ itemId: 1, quantity: 2, outcome: "LOST" }],
    });
  });
});

describe("worker pages", () => {
  it("hides the dashboard and organizations, and redirects / to My Assignments", async () => {
    seed("WORKER");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(200, { items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 0 }),
      ),
    );
    const router = await renderAt("/");
    await waitFor(() => expect(router.state.location.pathname).toBe("/assignments"));
    expect(screen.queryByRole("link", { name: /Dashboard/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Organizations/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /My Requests/ })).toBeInTheDocument();
  });

  it("lists my requests and only lets pending ones be cancelled", async () => {
    seed("WORKER");
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/me/checked-out")) {
        return json(200, {
          success: true,
          data: {
            items: [
              {
                itemId: 1,
                name: "Copper Pipe 3m",
                sku: "PLM-CU-300",
                quantity: "5 lengths",
                requests: [
                  {
                    requestId: "REQ-2",
                    assignmentId: "asn_1",
                    workOrderId: "wo_1",
                    quantity: "5 lengths",
                    since: "2026-12-14",
                  },
                ],
              },
            ],
          },
        });
      }
      if (url.includes("/cancel")) {
        expect(init?.method).toBe("POST");
        return json(200, { success: true, data: request("REQ-1", "CANCELLED") });
      }
      return json(
        200,
        page([
          request("REQ-1", "PENDING"),
          request("REQ-2", "ISSUED", { issued: "5 lengths", outstanding: "5 lengths" }),
        ]),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderAt("/my-requests");

    expect(await screen.findByText("REQ-1")).toBeInTheDocument();
    expect(screen.getByText(/You don't hold|5 lengths since/)).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole("button", { name: /^Cancel$/ });
    expect(cancelButtons[0]).toBeEnabled(); // PENDING
    expect(cancelButtons[1]).toBeDisabled(); // ISSUED

    fireEvent.click(cancelButtons[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
    expect(await screen.findByText("Request REQ-1 cancelled.")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => u.endsWith("/inventory-requests/REQ-1/cancel"))).toBe(
      true,
    );
  });

  it("explains a missing worker profile", async () => {
    seed("WORKER");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(403, { message: "No worker profile is linked to your account" })),
    );
    await renderAt("/my-requests");
    expect(await screen.findByText(/isn't linked to a worker profile/)).toBeInTheDocument();
  });

  it("keeps workers out of the admin requests page", async () => {
    seed("WORKER");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(200, { items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 0 }),
      ),
    );
    const router = await renderAt("/inventory-requests");
    await waitFor(() => expect(router.state.location.pathname).toBe("/assignments"));
  });
});

describe("admin inventory requests page", () => {
  it("approves a pending request with a reduced quantity", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.includes("/workers")) {
        return json(200, { items: [{ workerId: "wrk-1", name: "Sam Worker", skills: [] }] });
      }
      if (url.includes("/approve")) {
        return json(200, { success: true, data: request("REQ-1", "ISSUED") });
      }
      return json(200, page([request("REQ-1", "PENDING")]));
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderAt("/inventory-requests");
    expect(await screen.findByText("REQ-1")).toBeInTheDocument();
    // default filter is Pending
    const listCall = fetchMock.mock.calls.find(([u]) => u.includes("/inventory-requests?"));
    expect(new URL(listCall![0]).searchParams.get("status")).toBe("PENDING");

    fireEvent.click(screen.getByRole("button", { name: /Approve/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Quantity for Copper Pipe/), {
      target: { value: "3" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /Approve and issue/ }));

    expect(await screen.findByText(/REQ-1 approved/)).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([u]) => u.includes("/approve"));
    expect(JSON.parse(String(call![1]!.body))).toEqual({ lines: [{ itemId: 1, quantity: 3 }] });
  });

  it("offers return and write-off only when stock is outstanding", async () => {
    seed("ADMIN");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/workers")) return json(200, { items: [] });
        return json(
          200,
          page([
            request("REQ-2", "ISSUED", { issued: "5 lengths", outstanding: "5 lengths" }),
            request("REQ-3", "RETURNED", { issued: "5 lengths", returned: "5 lengths" }),
          ]),
        );
      }),
    );
    await renderAt("/inventory-requests");
    expect(await screen.findByText("REQ-2")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Return/ })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /Write off/ })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
    expect(screen.getByText("No actions")).toBeInTheDocument();
  });
});
