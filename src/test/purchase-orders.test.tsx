import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests } from "@/lib/auth";
import {
  ReceiptValidationError,
  buildReceiptBody,
  createPurchaseOrder,
  getPurchaseOrder,
  listPurchaseOrders,
  nextAction,
  receivePurchaseOrder,
  updatePurchaseOrderStatus,
} from "@/lib/purchaseOrders";
import { routeTree } from "@/routeTree.gen";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Call = [string, RequestInit];

function seed(userRole: "ADMIN" | "WORKER") {
  sessionStorage.setItem(
    "structura.auth",
    JSON.stringify({
      status: "authenticated",
      session: {
        token: "tok",
        userId: "u",
        userRole,
        organisationId: "org-1",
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
    purchaseOrders: [
      {
        id: "po-2026-001",
        supplierId: "sup-444",
        supplierName: "Ferguson Supply",
        status: "draft",
        totalAmount: 1449.85,
        lineItems: 2,
        requestedDeliveryDate: "2027-01-25",
        createdAt: "2026-12-12T20:35:22.414Z",
      },
    ],
    stats: { totalPendingOrders: 1, totalPoPipeline: "$0", averageLeadTime: "N/A" },
    pagination: { page: 1, limit: 20, total: 1, pages: 1, hasMore: false },
  },
};

const DETAIL = {
  success: true,
  data: {
    id: "po-2026-001",
    supplierId: "sup-444",
    supplierName: "Ferguson Supply",
    supplierContact: null,
    status: "draft",
    totalAmount: 1449.85,
    createdAt: "2026-12-12T20:35:22.414Z",
    requestedDeliveryDate: "2027-01-25T00:00:00.000Z",
    receivedAt: null,
    lines: [
      {
        id: 1,
        itemId: 3,
        itemName: 'Victaulic Couplings 2"',
        quantity: 100,
        unitPrice: 5.5,
        lineTotal: 550,
        quantityReceived: 60,
        quantityAccepted: 58,
      },
    ],
    history: [{ status: "draft", timestamp: "2026-12-12T20:35:22.414Z", actor: "admin@x.com" }],
  },
};

beforeEach(() => {
  sessionStorage.clear();
  seed("ADMIN");
});
afterEach(() => vi.unstubAllGlobals());

describe("purchase order API", () => {
  it("lists with filters, omits defaults, sends only auth + org headers, unwraps the envelope", async () => {
    const fetchMock = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) => json(200, LIST));
    vi.stubGlobal("fetch", fetchMock);

    const data = await listPurchaseOrders({
      status: "Partially Received",
      dateRange: "This Week",
      page: 2,
      limit: 20,
    });
    expect(data.purchaseOrders[0]?.id).toBe("po-2026-001");

    const [url, init] = fetchMock.mock.calls[0] as unknown as Call;
    const u = new URL(url);
    expect(u.pathname).toBe("/api/v1/purchase-orders");
    expect(u.searchParams.get("status")).toBe("Partially Received");
    expect(u.searchParams.get("dateRange")).toBe("This Week");
    expect(u.searchParams.get("page")).toBe("2");
    expect(init.headers).toEqual({ Authorization: "Bearer tok", "X-Organisation-ID": "org-1" });

    await listPurchaseOrders({ status: "All", dateRange: "All Time" });
    const second = new URL((fetchMock.mock.calls[1] as unknown as Call)[0]);
    expect(second.searchParams.has("status")).toBe(false);
    expect(second.searchParams.has("dateRange")).toBe(false);
  });

  it("creates with trimmed optional fields left out when blank", async () => {
    const fetchMock = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) =>
      json(201, { success: true, data: { id: "po-2026-002", status: "draft" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const created = await createPurchaseOrder({
      supplierId: " sup-1 ",
      supplierName: "  ",
      requestedDeliveryDate: "2027-01-25T00:00:00Z",
      lines: [{ itemId: 3, quantity: 100, unitPrice: 5.5 }],
    });
    expect(created.id).toBe("po-2026-002");
    const [, init] = fetchMock.mock.calls[0] as unknown as Call;
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      supplierId: "sup-1",
      requestedDeliveryDate: "2027-01-25T00:00:00Z",
      lines: [{ itemId: 3, quantity: 100, unitPrice: 5.5 }],
    });
  });

  it("PATCHes status with an optional note", async () => {
    const fetchMock = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) =>
      json(200, {
        success: true,
        data: { id: "po-1", previousStatus: "draft", status: "submitted" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await updatePurchaseOrderStatus("po-1", "submitted");
    await updatePurchaseOrderStatus("po-1", "approved", " ok by PM ");
    const [url1, init1] = fetchMock.mock.calls[0] as unknown as Call;
    expect(url1).toBe("http://localhost/api/v1/purchase-orders/po-1/status");
    expect(init1.method).toBe("PATCH");
    expect(JSON.parse(String(init1.body))).toEqual({ status: "submitted" });
    const [, init2] = fetchMock.mock.calls[1] as unknown as Call;
    expect(JSON.parse(String(init2.body))).toEqual({ status: "approved", note: "ok by PM" });
  });

  it("builds receipts without zero lines and rejects accepted > received", () => {
    expect(
      buildReceiptBody(
        [
          { itemId: 3, quantityReceived: 60, quantityAccepted: 58, notes: " 2 damaged " },
          { itemId: 2, quantityReceived: 0, quantityAccepted: 0 },
        ],
        "John",
      ),
    ).toEqual({
      receivedLines: [
        { itemId: 3, quantityReceived: 60, quantityAccepted: 58, notes: "2 damaged" },
      ],
      receiverName: "John",
    });
    expect(() =>
      buildReceiptBody([{ itemId: 3, quantityReceived: 5, quantityAccepted: 6 }]),
    ).toThrow(ReceiptValidationError);
    expect(() =>
      buildReceiptBody([{ itemId: 3, quantityReceived: 0, quantityAccepted: 0 }]),
    ).toThrow(/at least one line/);
  });

  it("posts receipts and returns the new status", async () => {
    const fetchMock = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) =>
      json(200, { success: true, data: { purchaseOrderId: "po-1", status: "received" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await receivePurchaseOrder("po-1", [
      { itemId: 3, quantityReceived: 42, quantityAccepted: 42 },
    ]);
    expect(res.status).toBe("received");
    expect((fetchMock.mock.calls[0] as unknown as Call)[0]).toBe(
      "http://localhost/api/v1/purchase-orders/po-1/receipts",
    );
  });

  it("surfaces backend messages, joining validation arrays", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(409, {
          message: "Cannot move purchase order from draft to approved",
          error: "Conflict",
          statusCode: 409,
        }),
      ),
    );
    await expect(updatePurchaseOrderStatus("po-1", "approved")).rejects.toThrow(
      "Cannot move purchase order from draft to approved",
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(400, { message: ["lines must contain at least 1 elements", "x"] })),
    );
    await expect(getPurchaseOrder("po-1")).rejects.toThrow(
      "lines must contain at least 1 elements\nx",
    );
  });

  it("maps each status to the next action", () => {
    expect(nextAction("draft")).toMatchObject({ kind: "status", status: "submitted" });
    expect(nextAction("submitted")).toMatchObject({ kind: "status", status: "approved" });
    expect(nextAction("approved")).toMatchObject({ kind: "receive" });
    expect(nextAction("partially_received")).toMatchObject({ kind: "receive" });
    expect(nextAction("received")).toMatchObject({ kind: "status", status: "invoiced" });
    expect(nextAction("invoiced")).toBeNull();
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

describe("Purchase Orders page", () => {
  it("submits a draft PO from its drawer", async () => {
    let submitted = false;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/status") && init?.method === "PATCH") {
        submitted = true;
        return json(200, {
          success: true,
          data: { id: "po-2026-001", previousStatus: "draft", status: "submitted" },
        });
      }
      if (url.includes("/purchase-orders/po-2026-001")) {
        return json(
          200,
          submitted ? { ...DETAIL, data: { ...DETAIL.data, status: "submitted" } } : DETAIL,
        );
      }
      if (url.includes("/purchase-orders")) return json(200, LIST);
      return json(404, { message: "unexpected" });
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderAt("/purchase-orders");

    const row = await screen.findByText("po-2026-001");
    expect(screen.getByText("Ferguson Supply")).toBeInTheDocument();
    fireEvent.click(row);

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("58/100 accepted")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(submitted).toBe(true));
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === "PATCH") as unknown as Call;
    expect(patch[0]).toBe("http://localhost/api/v1/purchase-orders/po-2026-001/status");
    expect(JSON.parse(String(patch[1].body))).toEqual({ status: "submitted" });
    expect(await within(dialog).findByText("Status changed to Submitted.")).toBeInTheDocument();
    // Next step for a submitted order is approval.
    expect(await within(dialog).findByRole("button", { name: "Approve" })).toBeInTheDocument();
  });

  it("sends workers away from the admin-only page", async () => {
    seed("WORKER");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(200, { items: [], totalPages: 0 })),
    );
    const router = await renderAt("/purchase-orders");
    await waitFor(() => expect(router.state.location.pathname).toBe("/assignments"));
  });
});
