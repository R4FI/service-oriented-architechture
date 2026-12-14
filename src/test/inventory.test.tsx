import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests } from "@/lib/auth";
import { listMaterial, transferMaterial } from "@/lib/material";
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

const LIST = {
  success: true,
  data: {
    items: [
      {
        id: 1,
        name: '3/4" PEX-A Tubing 100ft',
        sku: "PLM-PEX-075",
        category: "Plumbing",
        depot: "Central Hub Bay A",
        onHand: "42 coils",
        staged: "5 coils",
        available: "37 coils",
        location: "Central Hub Bay 22",
        status: "In Stock",
        statusTone: "success",
      },
      {
        id: 3,
        name: 'Victaulic Couplings 2"',
        sku: "PLM-VIC-200",
        category: "Plumbing",
        depot: "North Sub-Depot",
        onHand: "0 units",
        staged: "0 units",
        available: "0 units",
        location: "North Bay 3",
        status: "Critical",
        statusTone: "danger",
      },
    ],
    stats: {
      totalInventoryValuation: "$921",
      activeSKUs: 3,
      reservedAllocated: "5 items",
      lowStockReorders: 2,
      inboundPoPipeline: "$0",
    },
    pagination: { page: 1, limit: 25, total: 2, pages: 1, hasMore: false },
  },
};

type FetchArgs = [string, RequestInit];

beforeEach(() => {
  sessionStorage.clear();
  seed("ADMIN");
});
afterEach(() => vi.unstubAllGlobals());

describe("material client", () => {
  it("leaves out 'All' and empty filters and unwraps the envelope", async () => {
    const fetchMock = vi.fn(async (_u: string, _i?: RequestInit) => json(200, LIST));
    vi.stubGlobal("fetch", fetchMock);

    const result = await listMaterial({
      depot: "All",
      category: "Plumbing",
      stockLevel: "All",
      search: "  ",
      sortBy: "SKU",
      page: 2,
      limit: 25,
    });

    expect(result.items).toHaveLength(2);
    expect(result.stats.activeSKUs).toBe(3);
    const [url, init] = fetchMock.mock.calls[0] as unknown as FetchArgs;
    const u = new URL(url);
    expect(u.pathname).toBe("/api/v1/material");
    expect(Object.fromEntries(u.searchParams)).toEqual({
      category: "Plumbing",
      sortBy: "SKU",
      page: "2",
      limit: "25",
    });
    expect(init.headers).toEqual({ Authorization: "Bearer tok", "X-Organisation-ID": "org-1" });
  });

  it("sends the transfer body and surfaces a 400 message", async () => {
    const fetchMock = vi.fn(async (_u: string, _i?: RequestInit) =>
      json(400, {
        message: "Only 37 coils available for item 1",
        error: "Bad Request",
        statusCode: 400,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      transferMaterial({
        itemId: 1,
        fromLocation: "Central Hub Bay 22",
        toLocation: "Van #04",
        quantity: 50,
      }),
    ).rejects.toThrow("Only 37 coils available for item 1");

    const [url, init] = fetchMock.mock.calls[0] as unknown as FetchArgs;
    expect(url).toBe("http://localhost/api/v1/material/transfer");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      itemId: 1,
      fromLocation: "Central Hub Bay 22",
      toLocation: "Van #04",
      quantity: 50,
    });
  });
});

async function renderInventory() {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: ["/inventory"] }),
  });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
}

describe("Inventory page", () => {
  it("shows stats and rows, and admins can add and transfer", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/material/transfer")) {
        return json(200, {
          success: true,
          data: {
            itemId: 1,
            newLocation: "Van #04",
            newOnHand: "42 coils",
            newStaged: "10 coils",
            newAvailable: "32 coils",
            transferId: "TRF-2026-0001",
          },
        });
      }
      void init;
      return json(200, LIST);
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderInventory();

    expect(await screen.findByText('3/4" PEX-A Tubing 100ft')).toBeInTheDocument();
    expect(screen.getByText("PLM-VIC-200")).toBeInTheDocument();
    expect(screen.getByText("$921")).toBeInTheDocument();
    expect(screen.getByText("5 items")).toBeInTheDocument();
    expect(screen.getByText("Critical")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add item/ })).toBeInTheDocument();

    // Transfer from the first row
    fireEvent.click(screen.getAllByRole("button", { name: /Transfer/ })[0]!);
    expect(screen.getByText("37 coils available")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Quantity/), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText(/To location/), { target: { value: "Van #04" } });
    fireEvent.click(screen.getByRole("button", { name: /Confirm transfer/ }));

    expect(await screen.findByText(/TRF-2026-0001/)).toBeInTheDocument();
    const transferCall = fetchMock.mock.calls.find(([u]) => u.includes("/material/transfer"));
    expect(JSON.parse(String(transferCall![1]!.body))).toEqual({
      itemId: 1,
      fromLocation: "Central Hub Bay 22",
      toLocation: "Van #04",
      quantity: 5,
    });
    // list reloaded after the transfer
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([u]) => !u.includes("transfer")).length).toBeGreaterThan(
        1,
      ),
    );
  });

  it("workers see the inventory without add or transfer actions", async () => {
    seed("WORKER");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(200, LIST)),
    );

    await renderInventory();

    expect(await screen.findByText('3/4" PEX-A Tubing 100ft')).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add item/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Transfer/ })).not.toBeInTheDocument();
  });
});
