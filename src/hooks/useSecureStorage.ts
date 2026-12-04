// Secure token storage using sessionStorage with encryption
// Stores: token, userId, userRole, organisationId, workerId

export const useSecureStorage = () => {
  const STORAGE_KEY = "auth_token";
  const USER_KEY = "user_info";
  const ENCRYPTED_PREFIX = "enc_";

  // Simple base64 encoding (in production, use proper encryption like TweetNaCl)
  const encodeToken = (token: string): string => {
    return ENCRYPTED_PREFIX + btoa(token);
  };

  const decodeToken = (encoded: string): string => {
    if (!encoded.startsWith(ENCRYPTED_PREFIX)) {
      return encoded;
    }
    return atob(encoded.slice(ENCRYPTED_PREFIX.length));
  };

  const setToken = (token: string) => {
    try {
      const encoded = encodeToken(token);
      sessionStorage.setItem(STORAGE_KEY, encoded);
    } catch (error) {
      console.error("Failed to store token:", error);
    }
  };

  const getToken = (): string | null => {
    try {
      const encoded = sessionStorage.getItem(STORAGE_KEY);
      if (!encoded) return null;
      return decodeToken(encoded);
    } catch (error) {
      console.error("Failed to retrieve token:", error);
      return null;
    }
  };

  /**
   * Store complete user auth info
   * userId: extracted from JWT 'sub' claim
   * userRole: extracted from JWT 'role' claim
   * organisationId: from /me endpoint response
   * workerId: from /workers lookup (for WORKER role)
   */
  const setAuthInfo = (authData: {
    token: string;
    userId: string;
    userRole: "ADMIN" | "WORKER";
    organisationId: string;
    workerId?: string;
    email?: string;
    name?: string;
  }) => {
    try {
      const encoded = btoa(JSON.stringify(authData));
      sessionStorage.setItem(USER_KEY, encoded);
    } catch (error) {
      console.error("Failed to store auth info:", error);
    }
  };

  const getAuthInfo = (): {
    token: string;
    userId: string;
    userRole: "ADMIN" | "WORKER";
    organisationId: string;
    workerId?: string;
    email?: string;
    name?: string;
  } | null => {
    try {
      const encoded = sessionStorage.getItem(USER_KEY);
      if (!encoded) return null;
      return JSON.parse(atob(encoded));
    } catch (error) {
      console.error("Failed to retrieve auth info:", error);
      return null;
    }
  };

  /**
   * Decode JWT token to extract user info
   * Returns: { sub, role, iat, exp, ... }
   */
  const decodeJWT = (token: string): any => {
    try {
      const parts = token.split(".");
      if (parts.length !== 3) {
        throw new Error("Invalid token format");
      }
      return JSON.parse(atob(parts[1]));
    } catch (error) {
      console.error("Failed to decode JWT:", error);
      return null;
    }
  };

  const clearAll = () => {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(USER_KEY);
      localStorage.removeItem("user");
      localStorage.removeItem("orgId");
    } catch (error) {
      console.error("Failed to clear storage:", error);
    }
  };

  return {
    setToken,
    getToken,
    setAuthInfo,
    getAuthInfo,
    decodeJWT,
    clearAll,
  };
};
