import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import { getAuthState } from "@/lib/auth";

/**
 * Pathless layout for every signed-in page. The check runs in `beforeLoad`, before any
 * protected component renders, and on every navigation (so an expired or cleared session is
 * caught when you move between pages, not just on first load).
 */
export const Route = createFileRoute("/_authed")({
  beforeLoad: ({ location }) => {
    const state = getAuthState();
    // A half-finished login must be completed before anything else is reachable.
    if (state.status === "otp") throw redirect({ to: "/verify-otp" });
    if (state.status === "password") throw redirect({ to: "/change-password" });
    if (state.status !== "authenticated") {
      throw redirect({ to: "/signin", search: { redirect: location.href } });
    }
    return { session: state.session };
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
