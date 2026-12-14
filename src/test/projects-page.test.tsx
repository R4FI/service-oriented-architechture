import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests } from "@/lib/auth";
import { PROJECT_ACTIONS, canApply } from "@/lib/projects";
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
        email: "a@x.com",
        name: "Ann",
        expiresAt: null,
      },
    }),
  );
  __resetAuthForTests();
}

const project = (projectId: string, name: string, status: string) => ({
  projectId,
  siteId: "site_1",
  name,
  description: "desc",
  startDate: "2026-12-01",
  targetDate: "2027-01-31",
  status,
});

const LIST = {
  items: [project("prj_1", "Tower", "IN_PROGRESS"), project("prj_2", "Villa", "COMPLETED")],
  page: 1,
  pageSize: 10,
  totalItems: 2,
  totalPages: 1,
};

async function renderProjects() {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: ["/projects"] }),
  });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
}

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());

const allowed = (status: string) =>
  PROJECT_ACTIONS.filter((a) => canApply(a, status)).map((a) => a.key);

describe("project status rules", () => {
  it("allows only sensible transitions and keeps closed projects closed", () => {
    expect(allowed("PLANNED")).toEqual(["start", "cancel"]);
    expect(allowed("IN_PROGRESS")).toEqual(["pause", "complete", "cancel"]);
    expect(allowed("PAUSED")).toEqual(["resume", "cancel"]);
    expect(allowed("ON_HOLD")).toEqual(["resume", "cancel"]);
    expect(allowed("COMPLETED")).toEqual([]);
    expect(allowed("CANCELLED")).toEqual([]);
  });
});

describe("Projects page", () => {
  it("completes an in-progress project and disables status buttons on closed ones", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "PATCH") {
        return json(200, { ...project("prj_1", "Tower", "COMPLETED"), version: 2 });
      }
      return json(200, LIST);
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderProjects();
    expect(await screen.findByText("Tower")).toBeInTheDocument();

    const completeButtons = screen.getAllByRole("button", { name: "Complete" });
    expect(completeButtons[0]).toBeEnabled(); // Tower, in progress
    expect(completeButtons[1]).toBeDisabled(); // Villa, completed
    expect(screen.getAllByRole("button", { name: "Cancel" })[1]).toBeDisabled();

    fireEvent.click(completeButtons[0]!);
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Complete project" }));

    expect(await screen.findByText(/“Tower” is now completed/)).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === "PATCH")!;
    expect(patch[0]).toBe("http://localhost/api/v1/projects/prj_1");
    expect(JSON.parse(String(patch[1]!.body))).toEqual({ status: "COMPLETED" });
    // Tower is now closed too
    expect(screen.getAllByRole("button", { name: "Complete" })[0]).toBeDisabled();
  });

  it("edits only the changed fields and rejects a target before the start date", async () => {
    seed("ADMIN");
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "PATCH") {
        return json(200, { ...project("prj_1", "Tower B", "IN_PROGRESS"), version: 2 });
      }
      return json(200, LIST);
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderProjects();
    fireEvent.click(await screen.findByRole("button", { name: "Edit Tower" }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText(/Target date/), {
      target: { value: "2026-11-01" },
    });
    // The date input's `min` stops this in a real browser; submit directly to test our own check.
    fireEvent.submit(
      within(dialog)
        .getByLabelText(/Target date/)
        .closest("form")!,
    );
    expect(await within(dialog).findByText(/can't be before the start date/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === "PATCH")).toBe(false);

    fireEvent.change(within(dialog).getByLabelText(/Target date/), {
      target: { value: "2027-01-31" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Project name/), {
      target: { value: "Tower B" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText(/Saved changes to “Tower B”/)).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === "PATCH")!;
    expect(JSON.parse(String(patch[1]!.body))).toEqual({ name: "Tower B" });
  });

  it("shows workers no edit or status buttons", async () => {
    seed("WORKER");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(200, LIST)),
    );
    await renderProjects();
    expect(await screen.findByText("Tower")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit Tower/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Complete" })).not.toBeInTheDocument();
  });
});
