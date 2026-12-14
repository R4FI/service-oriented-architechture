import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __resetAuthForTests } from "@/lib/auth";
import { routeTree } from "@/routeTree.gen";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function renderOtpPage() {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: ["/verify-otp"] }),
  });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  const input = await screen.findByLabelText("6-digit verification code");
  return { router, input };
}

beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem(
    "structura.auth",
    JSON.stringify({
      status: "otp",
      email: "w@x.com",
      token: "temp",
      expiresAt: null,
      redirectTo: "/",
    }),
  );
  __resetAuthForTests();
});

afterEach(() => vi.unstubAllGlobals());

describe("verify OTP page", () => {
  it("renders six boxes and a numeric one-time-code input", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const { input } = await renderOtpPage();

    expect(input).toHaveAttribute("maxlength", "6");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
    expect(screen.getByText("w@x.com")).toBeInTheDocument();
    // one box per digit
    const boxes = input.parentElement!.parentElement!.querySelectorAll(
      "div[style*='height: 3.5rem']",
    );
    expect(boxes).toHaveLength(6);
  });

  it("ignores letters and auto-submits the six digits", async () => {
    const fetchMock = vi.fn(async () =>
      json(200, { access_token: "temp-2", requires_password_change: true }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { router, input } = await renderOtpPage();

    fireEvent.change(input, { target: { value: "12ab" } });
    expect(input).toHaveValue("");
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "012345" } });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost/api/v1/auth/verify-otp");
    expect(JSON.parse(String(init.body))).toEqual({ email: "w@x.com", otp: "012345" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/change-password"));
  });

  it("clears the boxes and shows the error after a wrong code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(401, { message: "Invalid OTP. 2 attempts remaining" })),
    );
    const { input } = await renderOtpPage();

    fireEvent.change(input, { target: { value: "999999" } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid OTP. 2 attempts remaining");
    expect(input).toHaveValue("");
    expect(screen.getByText("2 attempts remaining")).toBeInTheDocument();
  });
});
