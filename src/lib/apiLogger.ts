/**
 * API Logger - Export API errors to markdown file
 */

import { apiClient } from "./apiClient";

/**
 * Generate API error log in markdown format
 */
export function generateApiErrorLog(): string {
  return apiClient.exportLogsAsMarkdown();
}

/**
 * Download API logs as markdown file
 */
export function downloadApiLogs(filename: string = "apilog.md"): void {
  const logContent = generateApiErrorLog();
  const blob = new Blob([logContent], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  
  URL.revokeObjectURL(url);
}

/**
 * Copy API logs to clipboard
 */
export async function copyApiLogsToClipboard(): Promise<void> {
  const logContent = generateApiErrorLog();
  await navigator.clipboard.writeText(logContent);
  console.log("[API Logger] Logs copied to clipboard");
}

/**
 * Get all API error logs
 */
export function getApiErrorLogs() {
  return apiClient.getErrorLogs();
}

/**
 * Clear all API logs
 */
export function clearApiLogs(): void {
  apiClient.clearLogs();
  console.log("[API Logger] Logs cleared");
}

/**
 * Get API logs summary
 */
export function getApiLogsSummary() {
  const errorLogs = getApiErrorLogs();
  const allLogs = apiClient.getLogs();

  const endpointErrors: Record<string, number> = {};
  const statusCodeErrors: Record<number, number> = {};

  errorLogs.forEach((log) => {
    endpointErrors[log.endpoint] = (endpointErrors[log.endpoint] || 0) + 1;
    if (log.status) {
      statusCodeErrors[log.status] = (statusCodeErrors[log.status] || 0) + 1;
    }
  });

  return {
    totalRequests: allLogs.length,
    totalErrors: errorLogs.length,
    errorRate: `${((errorLogs.length / allLogs.length) * 100).toFixed(2)}%`,
    errorsByEndpoint: endpointErrors,
    errorsByStatus: statusCodeErrors,
  };
}

/**
 * Format API logs summary as string
 */
export function formatApiLogsSummary(): string {
  const summary = getApiLogsSummary();

  let output = "=== API Error Summary ===\n\n";
  output += `Total Requests: ${summary.totalRequests}\n`;
  output += `Total Errors: ${summary.totalErrors}\n`;
  output += `Error Rate: ${summary.errorRate}\n\n`;

  if (Object.keys(summary.errorsByEndpoint).length > 0) {
    output += "Errors by Endpoint:\n";
    Object.entries(summary.errorsByEndpoint).forEach(([endpoint, count]) => {
      output += `  ${endpoint}: ${count}\n`;
    });
    output += "\n";
  }

  if (Object.keys(summary.errorsByStatus).length > 0) {
    output += "Errors by HTTP Status:\n";
    Object.entries(summary.errorsByStatus).forEach(([status, count]) => {
      output += `  ${status}: ${count}\n`;
    });
  }

  return output;
}

// Log API errors to console in development
if (process.env.NODE_ENV === "development") {
  // Set up periodic logging
  setInterval(() => {
    const errors = getApiErrorLogs();
    if (errors.length > 0) {
      console.group("[API Logger] Recent Errors");
      errors.slice(-5).forEach((err) => {
        console.error(`${err.method} ${err.endpoint}: ${err.error}`);
      });
      console.groupEnd();
    }
  }, 60000); // Every minute
}
