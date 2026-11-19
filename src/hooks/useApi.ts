/**
 * React Hook for API data fetching
 * Provides loading, error, and data states
 */

import { useState, useEffect } from "react";
import { apiClient } from "@/lib/apiClient";

interface UseApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * useApi - Fetch data from API endpoint
 * @param endpoint - API endpoint path (e.g., "/dashboard", "/tasks")
 * @param dependencies - Dependency array for refetching
 * @param tenantId - Optional tenant ID override
 */
export function useApi<T>(
  endpoint: string,
  dependencies: unknown[] = [],
  tenantId?: string
): UseApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const result = await apiClient.get<T>(endpoint, { tenantId });
      setData(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      console.error(`[useApi Error] ${endpoint}:`, err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [endpoint, ...dependencies]);

  const refetch = async () => {
    await fetchData();
  };

  return { data, loading, error, refetch };
}

/**
 * useApiPost - Make POST request
 */
export function useApiPost<T>(
  endpoint: string,
  tenantId?: string
): {
  execute: (body: unknown) => Promise<T>;
  loading: boolean;
  error: string | null;
  data: T | null;
} {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<T | null>(null);

  const execute = async (body: unknown): Promise<T> => {
    try {
      setLoading(true);
      setError(null);
      
      const result = await apiClient.post<T>(endpoint, body, { tenantId });
      setData(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { execute, loading, error, data };
}

/**
 * useApiPut - Make PUT request
 */
export function useApiPut<T>(
  endpoint: string,
  tenantId?: string
): {
  execute: (body: unknown) => Promise<T>;
  loading: boolean;
  error: string | null;
  data: T | null;
} {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<T | null>(null);

  const execute = async (body: unknown): Promise<T> => {
    try {
      setLoading(true);
      setError(null);
      
      const result = await apiClient.put<T>(endpoint, body, { tenantId });
      setData(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { execute, loading, error, data };
}
