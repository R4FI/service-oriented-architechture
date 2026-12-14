import { authHeaders, useSession } from "@/lib/auth";

/**
 * Reactive view of the current session plus the headers the backend role guard expects
 * (Authorization, X-User-ID, X-Role, X-Organisation-ID and, for workers, X-Worker-ID).
 * Re-renders when the session changes, so headers never go stale after a re-login.
 */
export const useApiHeaders = () => {
  const authInfo = useSession();

  return {
    getHeaders: (contentType = "application/json") => authHeaders(contentType),
    getHeadersForGet: () => authHeaders(null),
    authInfo,
    isAuthenticated: authInfo !== null,
    isAdmin: authInfo?.userRole === "ADMIN",
    isWorker: authInfo?.userRole === "WORKER",
  };
};
