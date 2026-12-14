import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { __resetAuthForTests } from "@/lib/auth";
import { isTaskAssignable } from "@/lib/tasks";
import { isJobGone, outcomeText, patchTargets } from "@/lib/workOrders";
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

const pathOf = (u: string) => new URL(u).pathname;
const bodyOf = (init?: RequestInit) => JSON.parse(String(init?.body ?? "{}"));

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());

/* ------------------------------------------------------------------------------------------ */

describe("lifecycle helpers", () => {
  it("knows when a job was removed under the worker", () => {
    expect(isJobGone(new ApiError("You are not assigned to this work order", 403))).toBe(true);
    expect(isJobGone(new ApiError("Work order not found", 404))).toBe(true);
    expect(isJobGone(new ApiError("Work order is CANCELLED and cannot be completed", 400))).toBe(
      true,
    );
    expect(isJobGone(new ApiError("Start the work before marking it completed", 400))).toBe(false);
  });

  it("formats the last outcome and limits status changes", () => {
    const name = (id: string) => (id === "wrk-1" ? "Sam" : id);
    expect(
      outcomeText({ status: "REJECTED", workerId: "wrk-1", reason: "Too far", at: "" }, name),
    ).toBe("Declined by Sam: Too far");
    expect(
      outcomeText({ status: "CANCELLED", workerId: "wrk-1", reason: null, at: "" }, name),
    ).toBe("Assignment cancelled");
    expect(patchTargets("OPEN")).toEqual(["IN_PROGRESS", "PAUSED", "CANCELLED"]);
    expect(patchTargets("AWAITING_REVIEW")).toEqual([]);
    expect(patchTargets("COMPLETED")).toEqual([]);
    expect(isTaskAssignable("OPEN", "wrk-1")).toBe(false);
    expect(isTaskAssignable("OPEN", null)).toBe(true);
    expect(isTaskAssignable("AWAITING_REVIEW")).toBe(false);
  });
});

/* ------------------------------------------------------------------------------------------ */

const assignment = (status: string, id = "asn_1", wo = "wo_1") => ({
  assignmentId: id,
  workOrderId: wo,
  workOrderTitle: `Job ${wo}`,
  projectName: "Tower",
  workerId: "wrk-1",
  plannedStart: "2026-12-20T09:00:00.000Z",
  status,
});

const page = (items: unknown[]) => ({
  items,
  page: 1,
  pageSize: 10,
  totalItems: items.length,
  totalPages: 1,
});

describe("worker lifecycle", () => {
  it("declines through the work order and marks work completed for review", async () => {
    seed("WORKER");
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const p = pathOf(url);
      if (p === "/api/v1/me/assignments") {
        return json(
          200,
          page([
            assignment("PENDING_ACCEPTANCE", "asn_1", "wo_1"),
            assignment("IN_PROGRESS", "asn_2", "wo_2"),
          ]),
        );
      }
      if (p === "/api/v1/work-orders/wo_2" && init?.method === "GET") {
        return json(200, {
          workOrderId: "wo_2",
          status: "IN_PROGRESS",
          reviewNote: "Photo missing",
        });
      }
      if (p.endsWith("/decline")) {
        return json(200, {
          success: true,
          message: "Assignment declined",
          data: { status: "OPEN" },
        });
      }
      if (p.endsWith("/complete")) {
        return json(201, { workOrderId: "wo_2", status: "AWAITING_REVIEW" });
      }
      return json(404, { message: "unexpected" });
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderAt("/assignments");

    // send-back note from GET /work-orders/:id
    expect(await screen.findByText(/Photo missing/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    let dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Too far" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Decline" }));
    expect(await screen.findByText(/Declined “Job wo_1”/)).toBeInTheDocument();
    const decline = fetchMock.mock.calls.find(([u]) => pathOf(u).endsWith("/decline"))!;
    expect(pathOf(decline[0])).toBe("/api/v1/work-orders/wo_1/decline");
    expect(bodyOf(decline[1])).toEqual({ reason: "Too far" });

    fireEvent.click(screen.getByRole("button", { name: "Mark completed" }));
    dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Completion notes/), {
      target: { value: "All done" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Evidence/), { target: { value: "img1, " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send for review" }));
    expect(await screen.findByText(/sent for review/)).toBeInTheDocument();
    const complete = fetchMock.mock.calls.find(([u]) => pathOf(u).endsWith("/complete"))!;
    expect(pathOf(complete[0])).toBe("/api/v1/work-orders/wo_2/complete");
    expect(bodyOf(complete[1])).toEqual({ completionNotes: "All done", evidenceRefs: ["img1"] });
    // progress log never sends COMPLETED
    expect(fetchMock.mock.calls.some(([u]) => pathOf(u).endsWith("/updates"))).toBe(false);
  });

  it("shows awaiting review as a finished step and treats a 403 as a removed job", async () => {
    seed("WORKER");
    let removed = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const p = pathOf(url);
        if (p === "/api/v1/me/assignments") {
          return json(
            200,
            page(
              removed
                ? [assignment("AWAITING_REVIEW", "asn_3", "wo_3")]
                : [
                    assignment("IN_PROGRESS", "asn_2", "wo_2"),
                    assignment("AWAITING_REVIEW", "asn_3", "wo_3"),
                  ],
            ),
          );
        }
        if (p.endsWith("/updates") && init?.method === "POST") {
          removed = true;
          return json(403, { message: "You are not assigned to this work order" });
        }
        return json(200, { workOrderId: "wo_2", status: "IN_PROGRESS", reviewNote: null });
      }),
    );

    await renderAt("/assignments");
    await screen.findByText("Job wo_3");
    // The filter bar also has an "Awaiting review" button; the card's one is disabled.
    const reviewButtons = screen.getAllByRole("button", { name: "Awaiting review" });
    expect(reviewButtons.some((b) => (b as HTMLButtonElement).disabled)).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Post update" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/What was done/), { target: { value: "x" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Post update" }));

    expect(await screen.findByText(/no longer assigned to you/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Job wo_2")).not.toBeInTheDocument());
  });
});

/* ------------------------------------------------------------------------------------------ */

const workOrder = (over: Record<string, unknown>) => ({
  workOrderId: "wo_1",
  projectId: "prj_1",
  title: "Fix AC",
  priority: "LOW",
  status: "OPEN",
  dueAt: "2026-12-21T00:00:00.000Z",
  requiredSkills: ["HVAC"],
  version: 3,
  dispatchedWorkerId: null,
  completionNotes: null,
  evidenceRefs: [],
  reviewNote: null,
  lastAssignmentOutcome: null,
  ...over,
});

const WORKERS = {
  items: [{ workerId: "wrk-1", name: "Sam Worker", skills: [], status: "ACTIVE" }],
};

describe("admin lifecycle (Work Orders page)", () => {
  it("reviews a submission: send back needs a note, approve completes", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const p = pathOf(url);
      if (p === "/api/v1/workers") return json(200, WORKERS);
      if (p.endsWith("/review")) {
        const action = bodyOf(init).action;
        return json(200, {
          success: true,
          message: action === "approve" ? "Work approved" : "Work sent back",
          data: { workOrderId: "wo_1", status: action === "approve" ? "COMPLETED" : "IN_PROGRESS" },
        });
      }
      return json(
        200,
        page([
          workOrder({
            status: "AWAITING_REVIEW",
            dispatchedWorkerId: "wrk-1",
            completionNotes: "All done",
            evidenceRefs: ["img1"],
          }),
        ]),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderAt("/work-orders");
    expect(await screen.findByText("All done")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Complete" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Send back" }));
    expect(await within(dialog).findByText("Tell the worker what to fix.")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(await screen.findByText(/“Fix AC” approved and completed/)).toBeInTheDocument();
    const review = fetchMock.mock.calls.find(([u]) => pathOf(u).endsWith("/review"))!;
    expect(pathOf(review[0])).toBe("/api/v1/work-orders/wo_1/review");
    expect(bodyOf(review[1])).toEqual({ action: "approve" });
  });

  it("cancels a not-yet-started assignment and shows who declined", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const p = pathOf(url);
      if (p === "/api/v1/workers") return json(200, WORKERS);
      if (p === "/api/v1/assignments") {
        return json(200, page([{ ...assignment("ACCEPTED"), workOrderId: "wo_1" }]));
      }
      if (p.endsWith("/cancel-assignment")) {
        return json(200, { success: true, message: "Assignment cancelled", data: {} });
      }
      void init;
      return json(
        200,
        page([
          workOrder({ dispatchedWorkerId: "wrk-1" }),
          workOrder({
            workOrderId: "wo_2",
            title: "Fix pump",
            lastAssignmentOutcome: {
              status: "REJECTED",
              workerId: "wrk-1",
              reason: "Too far",
              at: "",
            },
          }),
        ]),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderAt("/work-orders");
    expect(await screen.findByText("Declined by Sam Worker: Too far")).toBeInTheDocument();
    const assignButtons = screen.getAllByRole("button", { name: /^(Assign|Assigned)$/ });
    expect(assignButtons[0]).toHaveTextContent("Assigned");
    expect(assignButtons[0]).toBeDisabled();
    expect(assignButtons[1]).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel assignment" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/Accepted/)).toBeInTheDocument();
    const history = fetchMock.mock.calls.find(([u]) => pathOf(u) === "/api/v1/assignments")!;
    expect(new URL(history[0]).searchParams.get("workOrderId")).toBe("wo_1");

    fireEvent.change(within(dialog).getByLabelText(/Reason/), {
      target: { value: "Customer postponed" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel assignment" }));
    expect(await screen.findByText(/You can dispatch it again/)).toBeInTheDocument();
    const cancel = fetchMock.mock.calls.find(([u]) => pathOf(u).endsWith("/cancel-assignment"))!;
    expect(pathOf(cancel[0])).toBe("/api/v1/work-orders/wo_1/cancel-assignment");
    expect(bodyOf(cancel[1])).toEqual({ reason: "Customer postponed" });
  });

  it("never offers COMPLETED in the status dialog and sends the real version", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const p = pathOf(url);
      if (p === "/api/v1/workers") return json(200, WORKERS);
      if (p.endsWith("/status")) return json(200, workOrder({ status: "PAUSED" }));
      void init;
      return json(200, page([workOrder({ status: "IN_PROGRESS" })]));
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderAt("/work-orders");
    fireEvent.click(await screen.findByRole("button", { name: "Status" }));
    const dialog = await screen.findByRole("dialog");
    const select = within(dialog).getByLabelText(/New status/) as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(["OPEN", "PAUSED", "CANCELLED"]);
    fireEvent.change(select, { target: { value: "PAUSED" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Update status" }));
    expect(await screen.findByText(/is now paused/)).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([u]) => pathOf(u).endsWith("/status"))!;
    expect(bodyOf(patch[1])).toEqual({ status: "PAUSED", expectedVersion: 3 });
  });

  it("shows the delete summary with stock still checked out", async () => {
    seed("ADMIN");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const p = pathOf(url);
        if (p === "/api/v1/workers") return json(200, WORKERS);
        if (init?.method === "DELETE") {
          return json(200, {
            success: true,
            message: "Work order wo_1 deleted successfully",
            deletedWorkOrderId: "wo_1",
            cancelledAssignments: 1,
            openInventoryRequests: ["REQ-2026-0001"],
          });
        }
        return json(200, page([workOrder({ dispatchedWorkerId: "wrk-1" })]));
      }),
    );

    await renderAt("/work-orders");
    fireEvent.click(await screen.findByRole("button", { name: "Delete work order" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }),
    );

    const summary = await screen.findByRole("dialog");
    expect(await within(summary).findByText(/1 assignment cancelled/)).toBeInTheDocument();
    expect(within(summary).getByText("REQ-2026-0001")).toBeInTheDocument();
    expect(within(summary).getByRole("link", { name: /Inventory Requests/ })).toBeInTheDocument();
  });
});

describe("dispatch board", () => {
  it("explains a 409 as already assigned", async () => {
    seed("ADMIN");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const p = pathOf(url);
        if (p === "/api/v1/tasks") return json(200, page([workOrder({})]));
        if (p === "/api/v1/workers") return json(200, WORKERS);
        return json(409, { message: "Work order already has an open assignment", statusCode: 409 });
      }),
    );
    await renderAt("/dispatch");
    fireEvent.click(await screen.findByRole("button", { name: "Dispatch" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByLabelText(/Technician/);
    fireEvent.submit(
      within(dialog)
        .getByLabelText(/Technician/)
        .closest("form")!,
    );
    expect(await within(dialog).findByText(/Already assigned/)).toBeInTheDocument();
  });
});
