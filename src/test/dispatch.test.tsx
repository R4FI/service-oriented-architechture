import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests } from "@/lib/auth";
import { dispatchTask, listTasks, sortWorkersForTask } from "@/lib/tasks";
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
        workerId: "wrk_self",
        email: "a@x.com",
        name: "Ann",
        expiresAt: null,
      },
    }),
  );
  __resetAuthForTests();
}

const TASK = {
  workOrderId: "wo_24b273a1",
  projectId: "prj_1",
  title: "Fix AC",
  priority: "HIGH",
  status: "OPEN",
  dueAt: "2099-01-10T00:00:00.000Z",
  requiredSkills: ["hvac"],
};

const TASKS = { items: [TASK], page: 1, pageSize: 20, totalItems: 1, totalPages: 1 };

const WORKERS = {
  items: [
    { workerId: "wrk_plumb", name: "Paul Plumber", skills: ["plumbing"], status: "ACTIVE" },
    {
      workerId: "wrk_92c68e19",
      name: "Hana Hvac",
      skills: ["HVAC", "electrical"],
      status: "ACTIVE",
    },
  ],
};

type Call = [string, RequestInit | undefined];

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("tasks client", () => {
  it("listTasks sends filters as query params with org + bearer headers only", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) => json(200, TASKS));
    vi.stubGlobal("fetch", fetchMock);

    const res = await listTasks({ status: "OPEN", projectId: "prj_1", page: 2, pageSize: 20 });

    expect(res.items[0]?.workOrderId).toBe("wo_24b273a1");
    const [url, init] = fetchMock.mock.calls[0] as unknown as Call;
    const u = new URL(url);
    expect(u.pathname).toBe("/api/v1/tasks");
    expect(Object.fromEntries(u.searchParams)).toEqual({
      status: "OPEN",
      projectId: "prj_1",
      page: "2",
      pageSize: "20",
    });
    expect(init?.headers).toEqual({ Authorization: "Bearer tok", "X-Organisation-ID": "org-1" });
  });

  it("listTasks leaves out an unset status (All)", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (_u: RequestInfo | URL) => json(200, TASKS));
    vi.stubGlobal("fetch", fetchMock);
    await listTasks({ page: 1 });
    expect(new URL(String(fetchMock.mock.calls[0]![0])).searchParams.has("status")).toBe(false);
  });

  it("dispatchTask posts the body and omits an empty duration", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) =>
      json(200, { success: true, data: { assignmentId: "asn_1" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const r = await dispatchTask("wo_1", {
      technicianId: "wrk_1",
      dispatchTime: "2027-01-05T13:00:00.000Z",
      estimatedDuration: undefined,
    });
    expect(r.assignmentId).toBe("asn_1");
    let [url, init] = fetchMock.mock.calls[0] as unknown as Call;
    expect(url).toBe("http://localhost/api/v1/tasks/wo_1/dispatch");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      technicianId: "wrk_1",
      dispatchTime: "2027-01-05T13:00:00.000Z",
    });

    await dispatchTask("wo_1", {
      technicianId: "wrk_1",
      dispatchTime: "2027-01-05T13:00:00.000Z",
      estimatedDuration: 210,
    });
    [url, init] = fetchMock.mock.calls[1] as unknown as Call;
    expect(JSON.parse(String(init?.body))["estimatedDuration"]).toBe(210);
  });

  it("puts workers whose skills match first", () => {
    const sorted = sortWorkersForTask(
      WORKERS.items.map((w) => ({ ...w })),
      ["hvac"],
    );
    expect(sorted.map((w) => w.workerId)).toEqual(["wrk_92c68e19", "wrk_plumb"]);
  });
});

describe("Dispatch page", () => {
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

  it("dispatches an open task to the chosen technician", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const u = new URL(String(input));
      if (u.pathname === "/api/v1/tasks") return json(200, TASKS);
      if (u.pathname === "/api/v1/workers") return json(200, WORKERS);
      if (u.pathname.endsWith("/dispatch"))
        return json(200, {
          success: true,
          message: "Task dispatched successfully",
          data: { assignmentId: "asn_9db41c08", assignmentStatus: "PENDING_ACCEPTANCE" },
        });
      throw new Error(`unexpected ${u.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderAt("/dispatch");

    expect(await screen.findByText("Fix AC")).toBeInTheDocument();
    const firstList = new URL(String(fetchMock.mock.calls[0]![0]));
    expect(firstList.searchParams.get("status")).toBe("OPEN");

    fireEvent.click(screen.getByRole("button", { name: "Dispatch" }));

    const select = (await screen.findByLabelText(/Technician/)) as HTMLSelectElement;
    // matching worker is listed first and preselected
    expect(select.value).toBe("wrk_92c68e19");
    expect(within(select).getAllByRole("option")[0]).toHaveTextContent(
      "Hana Hvac — HVAC, electrical ✓ skills match",
    );
    fireEvent.change(select, { target: { value: "wrk_92c68e19" } });
    fireEvent.click(screen.getByRole("button", { name: "2h" }));

    const dialog = select.closest("form")!;
    fireEvent.submit(dialog);

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/dispatch"))).toBe(true),
    );
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/dispatch")) as Call;
    expect(call[0]).toBe("http://localhost/api/v1/tasks/wo_24b273a1/dispatch");
    const body = JSON.parse(String(call[1]?.body));
    expect(body.technicianId).toBe("wrk_92c68e19");
    expect(body.estimatedDuration).toBe(120);
    expect(body.dispatchTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

    expect(
      await screen.findByText(
        "Dispatched to Hana Hvac · assignment asn_9db41c08 pending acceptance",
      ),
    ).toBeInTheDocument();
    // list reloaded after dispatch
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([u]) => new URL(String(u)).pathname === "/api/v1/tasks"),
      ).toHaveLength(2),
    );
  });

  it("shows a backend error inside the modal", async () => {
    seed("ADMIN");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const p = new URL(String(input)).pathname;
        if (p === "/api/v1/tasks") return json(200, TASKS);
        if (p === "/api/v1/workers") return json(200, WORKERS);
        return json(400, {
          message: "Worker not found in this organisation",
          error: "Bad Request",
          statusCode: 400,
        });
      }),
    );

    await renderAt("/dispatch");
    fireEvent.click(await screen.findByRole("button", { name: "Dispatch" }));
    const select = await screen.findByLabelText(/Technician/);
    fireEvent.submit(select.closest("form")!);

    expect(await screen.findByText("Worker not found in this organisation")).toBeInTheDocument();
    expect(screen.getByLabelText(/Technician/)).toBeInTheDocument(); // modal still open
  });

  it("sends workers away from the dispatch board", async () => {
    seed("WORKER");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(200, { items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 0 }),
      ),
    );
    const router = await renderAt("/dispatch");
    await waitFor(() => expect(router.state.location.pathname).toBe("/assignments"));
  });
});
