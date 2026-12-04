import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useSecureStorage } from "@/hooks/useSecureStorage";

import "../styles.css";
import { AppShell } from "../components/app/AppShell";

console.log("🎨 CSS should be imported from:", new URL("../styles.css", import.meta.url).href);

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const { getAuthInfo } = useSecureStorage();
  const currentPath = router.state.location.pathname;

  // Check if on auth pages (signin/signup)
  const isAuthPage = currentPath === "/signin" || currentPath === "/signup";

  useEffect(() => {
    // Don't redirect from auth pages
    if (isAuthPage) {
      return;
    }

    // Check for valid auth info using useSecureStorage
    const authInfo = getAuthInfo();

    if (!authInfo) {
      // No auth info, redirect to signin
      // Use setTimeout to avoid redirect loop during initial render
      const timer = setTimeout(() => {
        router.navigate({ to: "/signin" });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [router, isAuthPage, getAuthInfo]);

  return (
    <QueryClientProvider client={queryClient}>
      {isAuthPage ? (
        // Auth pages - no AppShell
        <Outlet />
      ) : (
        // Other pages - with AppShell
        <AppShell>
          <Outlet />
        </AppShell>
      )}
    </QueryClientProvider>
  );
}
