/**
 * Export API logs to files that can be accessed via the app
 */

import { apiClient } from "./apiClient";

/**
 * Generate API error log markdown
 */
export function generateApiErrorLogMarkdown(): string {
  const logs = apiClient.getLogs();
  const errorLogs = apiClient.getErrorLogs();

  let markdown = "# API Error Log\n\n";
  markdown += `Generated: ${new Date().toISOString()}\n`;
  markdown += `Base URL: http://localhost/api/v1\n`;
  markdown += `Total API Calls: ${logs.length}\n`;
  markdown += `Total Errors: ${errorLogs.length}\n`;
  markdown += `Error Rate: ${errorLogs.length > 0 ? ((errorLogs.length / logs.length) * 100).toFixed(2) : 0}%\n\n`;

  if (errorLogs.length === 0) {
    markdown += "✅ No API errors recorded.\n";
    return markdown;
  }

  markdown += "## Error Summary by Endpoint\n\n";
  const errorsByEndpoint: Record<string, number> = {};
  const errorsByMethod: Record<string, number> = {};
  const errorsByStatus: Record<number, number> = {};

  errorLogs.forEach((log) => {
    errorsByEndpoint[log.endpoint] = (errorsByEndpoint[log.endpoint] || 0) + 1;
    errorsByMethod[log.method] = (errorsByMethod[log.method] || 0) + 1;
    if (log.status) {
      errorsByStatus[log.status] = (errorsByStatus[log.status] || 0) + 1;
    }
  });

  markdown += "### By Endpoint\n";
  Object.entries(errorsByEndpoint)
    .sort(([, a], [, b]) => b - a)
    .forEach(([endpoint, count]) => {
      markdown += `- ${endpoint}: ${count} error(s)\n`;
    });

  markdown += "\n### By HTTP Method\n";
  Object.entries(errorsByMethod).forEach(([method, count]) => {
    markdown += `- ${method}: ${count} error(s)\n`;
  });

  markdown += "\n### By HTTP Status Code\n";
  Object.entries(errorsByStatus)
    .sort(([a], [b]) => Number(a) - Number(b))
    .forEach(([status, count]) => {
      const statusText = getStatusCodeText(Number(status));
      markdown += `- ${status} ${statusText}: ${count} error(s)\n`;
    });

  markdown += "\n## Detailed Error Log\n\n";

  errorLogs.forEach((log, index) => {
    markdown += `### Error #${index + 1}\n\n`;
    markdown += `**Time:** ${log.timestamp}\n`;
    markdown += `**Method:** ${log.method}\n`;
    markdown += `**Endpoint:** ${log.endpoint}\n`;
    markdown += `**HTTP Status:** ${log.status || "N/A"}\n`;
    markdown += `**Error Message:** ${log.error}\n\n`;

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

/**
 * Get HTTP status code text
 */
function getStatusCodeText(code: number): string {
  const statusTexts: Record<number, string> = {
    400: "Bad Request",
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    500: "Internal Server Error",
    502: "Bad Gateway",
    503: "Service Unavailable",
  };
  return statusTexts[code] || "Unknown";
}

/**
 * Download logs as markdown file
 */
export function downloadLogsAsMarkdown(): void {
  const markdown = generateApiErrorLogMarkdown();
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `apilog-${new Date().toISOString().split("T")[0]}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Copy logs to clipboard
 */
export async function copyLogsToClipboard(): Promise<boolean> {
  try {
    const markdown = generateApiErrorLogMarkdown();
    await navigator.clipboard.writeText(markdown);
    return true;
  } catch (error) {
    console.error("Failed to copy logs to clipboard:", error);
    return false;
  }
}

/**
 * Get API logs summary as JSON
 */
export function getApiLogsSummary() {
  const logs = apiClient.getLogs();
  const errorLogs = apiClient.getErrorLogs();

  const errorsByEndpoint: Record<string, number> = {};
  const errorsByStatus: Record<number, number> = {};
  const successRate =
    logs.length > 0 ? ((logs.length - errorLogs.length) / logs.length) * 100 : 100;

  errorLogs.forEach((log) => {
    errorsByEndpoint[log.endpoint] = (errorsByEndpoint[log.endpoint] || 0) + 1;
    if (log.status) {
      errorsByStatus[log.status] = (errorsByStatus[log.status] || 0) + 1;
    }
  });

  return {
    totalRequests: logs.length,
    successfulRequests: logs.length - errorLogs.length,
    failedRequests: errorLogs.length,
    successRate: Number(successRate.toFixed(2)),
    errorsByEndpoint,
    errorsByStatus,
    lastError: errorLogs.length > 0 ? errorLogs[errorLogs.length - 1] : null,
  };
}
