import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests } from "@/lib/auth";
import { routeTree } from "@/routeTree.gen";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function seedWorker() {
  sessionStorage.setItem(
    "structura.auth",
    JSON.stringify({
      status: "authenticated",
      session: {
        token: "tok",
        userId: "user-2",
        userRole: "WORKER",
        organisationId: "org-1",
        email: "w@x.com",
        name: "Wendy Worker",
        expiresAt: null,
      },
    }),
  );
  __resetAuthForTests();
}

async function renderPage() {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: ["/assignments"] }),
  });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
}

const assignment = (status: string) => ({
  assignmentId: "asn_1",
  workOrderId: "wo_24b273a1",
  workOrderTitle: "Fix AC",
  projectName: "Skyline Tower",
  plannedStart: "2027-01-05T13:00:00.000Z",
  status,
});
const pageOf = (...items: unknown[]) => ({
  items,
  page: 1,
  pageSize: 10,
  totalItems: items.length,
  totalPages: 1,
});

type Call = [string, RequestInit];
function mockFetch(handler: (url: string, init: RequestInit) => Response) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init ?? {}),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}
const calls = (fn: ReturnType<typeof mockFetch>) => fn.mock.calls as unknown as Call[];

beforeEach(() => {
  sessionStorage.clear();
  seedWorker();
});
afterEach(() => vi.unstubAllGlobals());

describe("My Assignments (worker flow)", () => {
  it("loads with only Authorization + X-Organisation-ID (no worker-id lookup)", async () => {
    const fetchMock = mockFetch(() => json(200, pageOf(assignment("PENDING_ACCEPTANCE"))));
    await renderPage();

    expect(await screen.findByText("Fix AC")).toBeInTheDocument();
    const [url, init] = calls(fetchMock)[0]!;
    expect(url).toBe("http://localhost/api/v1/me/assignments?page=1&pageSize=10");
    expect(init.headers).toEqual({ Authorization: "Bearer tok", "X-Organisation-ID": "org-1" });
  });

  it("accepts a pending assignment with an optional comment", async () => {
    let status = "PENDING_ACCEPTANCE";
    const fetchMock = mockFetch((url) => {
      if (url.includes("/accept")) {
        status = "ACCEPTED";
        return json(201, { assignmentId: "asn_1", status: "ACCEPTED" });
      }
      return json(200, pageOf(assignment(status)));
    });
    await renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    fireEvent.change(screen.getByLabelText("Comment"), { target: { value: "on it" } });
    const dialog = screen.getByText("Accept assignment").closest("div")!.parentElement!;
    fireEvent.click(within(dialog).getByRole("button", { name: "Accept" }));

    await screen.findByText(/Accepted “Fix AC”/);
    const accept = calls(fetchMock).find(([u]) => u.endsWith("/assignments/asn_1/accept"))!;
    expect(accept[1].method).toBe("POST");
    expect(JSON.parse(String(accept[1].body))).toEqual({ comment: "on it" });
    expect(await screen.findByRole("button", { name: "Start work" })).toBeInTheDocument();
  });

  it("starts an accepted work order with an ISO startedAt", async () => {
    const fetchMock = mockFetch((url) =>
      url.includes("/start")
        ? json(201, { workOrderId: "wo_24b273a1", status: "IN_PROGRESS" })
        : json(200, pageOf(assignment("ACCEPTED"))),
    );
    await renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Start work" }));
    fireEvent.change(screen.getByLabelText(/Location/), { target: { value: "site_3001" } });
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Start work" }));

    await screen.findByText(/Work started on “Fix AC”/);
    const start = calls(fetchMock).find(([u]) => u.endsWith("/work-orders/wo_24b273a1/start"))!;
    const body = JSON.parse(String(start[1].body));
    expect(body.locationRef).toBe("site_3001");
    expect(body.startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it("posts a progress update and shows it on the card", async () => {
    const fetchMock = mockFetch((url) =>
      url.includes("/updates")
        ? json(201, {
            updateId: "upd_1",
            workOrderId: "wo_24b273a1",
            status: "IN_PROGRESS",
            note: "compressor replaced",
            evidenceRefs: ["file_1"],
            submittedAt: "2026-12-12T20:35:22.570Z",
          })
        : json(200, pageOf(assignment("IN_PROGRESS"))),
    );
    await renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Post update" }));
    const submit = screen.getAllByRole("button", { name: "Post update" }).at(-1)!;
    expect(submit).toBeDisabled(); // note is required
    fireEvent.change(screen.getByLabelText(/What was done/), {
      target: { value: "compressor replaced" },
    });
    fireEvent.change(screen.getByLabelText(/Evidence/), { target: { value: "file_1, ," } });
    fireEvent.click(submit);

    await screen.findByText(/Update posted for “Fix AC”/);
    const post = calls(fetchMock).find(([u]) => u.endsWith("/work-orders/wo_24b273a1/updates"))!;
    expect(JSON.parse(String(post[1].body))).toEqual({
      status: "IN_PROGRESS",
      note: "compressor replaced",
      evidenceRefs: ["file_1"],
    });
    expect(screen.getByText("compressor replaced")).toBeInTheDocument();
  });

  it("shows the backend's error inside the dialog", async () => {
    mockFetch((url) =>
      url.includes("/start")
        ? json(400, { message: "No assignment found for this work order", statusCode: 400 })
        : json(200, pageOf(assignment("ACCEPTED"))),
    );
    await renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Start work" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Start work" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "No assignment found for this work order",
    );
  });

  it("explains a missing worker profile instead of showing a raw 403", async () => {
    mockFetch(() =>
      json(403, { message: "Worker profile not found for this user", statusCode: 403 }),
    );
    await renderPage();

    expect(
      await screen.findByText("Your account isn't linked to a worker profile yet"),
    ).toBeInTheDocument();
  });
});
