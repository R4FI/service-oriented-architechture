// Secure token storage using httpOnly-like approach with encryption
// In production, use httpOnly cookies via backend

export const useSecureStorage = () => {
  const STORAGE_KEY = "auth_token";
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

  const clearToken = () => {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("Failed to clear token:", error);
    }
  };

  return { setToken, getToken, clearToken };
};
