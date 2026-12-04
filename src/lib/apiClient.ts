/**
 * API Client for Structura SaaS
 * Handles all HTTP requests to http://localhost/api/v1
 */

const API_BASE_URL = "http://localhost/api/v1";
const DEFAULT_TENANT_ID = "tenant-1"; // Can be overridden per request

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  headers?: Record<string, string>;
  body?: unknown;
  tenantId?: string;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp?: string;
}

class APIClient {
  private baseURL: string;
  private defaultTenantId: string;
  private requestLog: Array<{
    timestamp: string;
    method: string;
    endpoint: string;
    status?: number;
    error?: string;
    requestBody?: unknown;
    responseBody?: unknown;
  }> = [];

  constructor(baseURL: string = API_BASE_URL, tenantId: string = DEFAULT_TENANT_ID) {
    this.baseURL = baseURL;
    this.defaultTenantId = tenantId;
  }

  /**
   * Make API request
   */
  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const { method = "GET", headers = {}, body, tenantId = this.defaultTenantId } = options;

    const url = `${this.baseURL}${endpoint}`;
    const timestamp = new Date().toISOString();

    // Get JWT token from cookies
    const token = this.getTokenFromCookie();

    const requestHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      "x-tenant-id": tenantId,
      ...headers,
    };

    // Add authorization header if token exists
    if (token) {
      requestHeaders["Authorization"] = `Bearer ${token}`;
    }

    const logEntry = {
      timestamp,
      method,
      endpoint,
      requestBody: body,
    };

    try {
      console.log(`[API] ${method} ${endpoint}`, { tenantId, body });

      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body ? JSON.stringify(body) : undefined,
        credentials: "include",
      });

      const responseData = await response.json();

      logEntry.status = response.status;
      logEntry.responseBody = responseData;

      if (!response.ok) {
        const errorMsg = responseData?.error?.message || `HTTP ${response.status}`;
        console.error(`[API ERROR] ${method} ${endpoint}:`, errorMsg, responseData);

        this.addLog({ ...logEntry, error: errorMsg });

        throw {
          code: responseData?.error?.code || "API_ERROR",
          message: errorMsg,
          status: response.status,
          details: responseData?.error?.details,
        };
      }

      console.log(`[API SUCCESS] ${method} ${endpoint}:`, responseData);
      this.addLog(logEntry);

      // Return the full response - components will handle data extraction
      return responseData;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`[API EXCEPTION] ${method} ${endpoint}:`, error);

      this.addLog({ ...logEntry, error: errorMsg });

      throw error;
    }
  }

  /**
   * GET request
   */
  async get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: "GET" });
  }

  /**
   * POST request
   */
  async post<T>(endpoint: string, body: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: "POST", body });
  }

  /**
   * PUT request
   */
  async put<T>(endpoint: string, body: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: "PUT", body });
  }

  /**
   * DELETE request
   */
  async delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: "DELETE" });
  }

  /**
   * Log API request/response
   */
  private addLog(entry: (typeof this.requestLog)[0]): void {
    this.requestLog.push(entry);
  }

  /**
   * Get all logs
   */
  getLogs() {
    return this.requestLog;
  }

  /**
   * Get error logs only
   */
  getErrorLogs() {
    return this.requestLog.filter((log) => log.error);
  }

  /**
   * Clear logs
   */
  clearLogs() {
    this.requestLog = [];
  }

  /**
   * Get JWT token from cookies
   */
  private getTokenFromCookie(): string | null {
    if (typeof document === "undefined") return null;
    const cookies = document.cookie.split("; ");
    const tokenCookie = cookies.find((row) => row.startsWith("token="));
    return tokenCookie ? tokenCookie.split("=")[1] : null;
  }

  /**
   * Export logs as markdown
   */
  exportLogsAsMarkdown(): string {
    const errorLogs = this.getErrorLogs();

    if (errorLogs.length === 0) {
      return "# API Logs\n\nNo errors logged.\n";
    }

    let markdown = "# API Error Log\n\n";
    markdown += `Generated: ${new Date().toISOString()}\n`;
    markdown += `Total Errors: ${errorLogs.length}\n\n`;

    errorLogs.forEach((log, index) => {
      markdown += `## Error ${index + 1}\n\n`;
      markdown += `**Timestamp:** ${log.timestamp}\n`;
      markdown += `**Method:** ${log.method}\n`;
      markdown += `**Endpoint:** ${log.endpoint}\n`;
      markdown += `**Status:** ${log.status || "N/A"}\n`;
      markdown += `**Error:** ${log.error}\n\n`;

      if (log.requestBody) {
        markdown += `**Request Body:**\n\`\`\`json\n${JSON.stringify(log.requestBody, null, 2)}\n\`\`\`\n\n`;
      }

      if (log.responseBody) {
        markdown += `**Response Body:**\n\`\`\`json\n${JSON.stringify(log.responseBody, null, 2)}\n\`\`\`\n\n`;
      }

      markdown += "---\n\n";
    });

    return markdown;
  }
}

// Create singleton instance
export const apiClient = new APIClient();

// Export type
export type { ApiResponse };
