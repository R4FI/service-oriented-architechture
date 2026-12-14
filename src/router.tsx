import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { safeRedirect, setUnauthorizedHandler } from "./lib/auth";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  // Any API call rejected with 401 lands here (via authFetch/apiClient): the session has
  // already been cleared, so send the user to sign in and bring them back afterwards.
  setUnauthorizedHandler(() => {
    const here = safeRedirect(router.state.location.href);
    void router.navigate({
      to: "/signin",
      search: { reason: "expired", ...(here !== "/" ? { redirect: here } : {}) },
      replace: true,
    });
  });

  return router;
};
