import { useSecureStorage } from "./useSecureStorage";

/**
 * Hook to build API headers with role-based access control
 * Implements the documented auth flow:
 * 1. Get token from login
 * 2. Decode JWT to get userId (sub) and userRole
 * 3. Call /me to get organisationId
 * 4. If WORKER, fetch /workers to get workerId
 *
 * Required headers for all API requests:
 * - Authorization: Bearer <token>
 * - X-User-ID: <userId from JWT sub>
 * - X-Role: ADMIN|WORKER (from JWT role)
 * - X-Organisation-ID: <organisationId from /me>
 * - X-Worker-ID: <workerId> (required for WORKER role)
 */
export const useApiHeaders = () => {
  const { getAuthInfo } = useSecureStorage();

  const authInfo = getAuthInfo();

  /**
   * Build complete headers for API requests
   * Includes all required headers for role guard middleware
   */
  const getHeaders = (contentType: string = "application/json"): Record<string, string> => {
    if (!authInfo) {
      return {
        "Content-Type": contentType,
      };
    }

    const headers: Record<string, string> = {
      "Content-Type": contentType,
      Authorization: `Bearer ${authInfo.token}`,
      "X-User-ID": authInfo.userId,
      "X-Role": authInfo.userRole,
      "X-Organisation-ID": authInfo.organisationId,
    };

    // Add worker ID for WORKER role
    if (authInfo.userRole === "WORKER" && authInfo.workerId) {
      headers["X-Worker-ID"] = authInfo.workerId;
    }

    return headers;
  };

  /**
   * Build headers without Content-Type (for GET requests)
   */
  const getHeadersForGet = (): Record<string, string> => {
    if (!authInfo) {
      return {};
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${authInfo.token}`,
      "X-User-ID": authInfo.userId,
      "X-Role": authInfo.userRole,
      "X-Organisation-ID": authInfo.organisationId,
    };

    if (authInfo.userRole === "WORKER" && authInfo.workerId) {
      headers["X-Worker-ID"] = authInfo.workerId;
    }

    return headers;
  };

  return {
    getHeaders,
    getHeadersForGet,
    authInfo,
    isAuthenticated: !!authInfo,
    isAdmin: authInfo?.userRole === "ADMIN",
    isWorker: authInfo?.userRole === "WORKER",
  };
};
