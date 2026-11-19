import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Copy } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill } from "@/components/app/ui";
import {
  generateApiErrorLogMarkdown,
  downloadLogsAsMarkdown,
  copyLogsToClipboard,
  getApiLogsSummary,
} from "@/lib/apiLogExporter";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help & Developer Console — Structura" },
      {
        name: "description",
        content: "API logs, debugging tools, and system information.",
      },
    ],
  }),
  component: Help,
});

function Help() {
  const [logContent, setLogContent] = useState("");
  const [summary, setSummary] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const markdown = generateApiErrorLogMarkdown();
    setLogContent(markdown);
    setSummary(getApiLogsSummary());
  }, []);

  const handleCopy = async () => {
    const success = await copyLogsToClipboard();
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <PageHeader section="Support" title="Help & Developer Console" />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "1.25rem",
          padding: "1.25rem",
          flex: 1,
          overflowY: "auto",
        }}
      >
        {/* API Status Summary */}
        {summary && (
          <Panel>
            <div style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0 }}>API Status</h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: "1rem",
                }}
              >
                <div
                  style={{
                    backgroundColor: "hsl(var(--muted) / 0.5)",
                    padding: "1rem",
                    borderRadius: "0.5rem",
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: "hsl(var(--muted-foreground))",
                      margin: 0,
                      textTransform: "uppercase",
                    }}
                  >
                    Total Requests
                  </p>
                  <p style={{ fontSize: "1.5rem", fontWeight: 700, margin: "0.5rem 0 0 0" }}>
                    {summary.totalRequests}
                  </p>
                </div>

                <div
                  style={{
                    backgroundColor: "hsl(var(--success) / 0.1)",
                    padding: "1rem",
                    borderRadius: "0.5rem",
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: "hsl(var(--muted-foreground))",
                      margin: 0,
                      textTransform: "uppercase",
                    }}
                  >
                    Success Rate
                  </p>
                  <p style={{ fontSize: "1.5rem", fontWeight: 700, margin: "0.5rem 0 0 0" }}>
                    {summary.successRate}%
                  </p>
                </div>

                <div
                  style={{
                    backgroundColor: "hsl(var(--danger) / 0.1)",
                    padding: "1rem",
                    borderRadius: "0.5rem",
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: "hsl(var(--muted-foreground))",
                      margin: 0,
                      textTransform: "uppercase",
                    }}
                  >
                    Failed Requests
                  </p>
                  <p style={{ fontSize: "1.5rem", fontWeight: 700, margin: "0.5rem 0 0 0" }}>
                    {summary.failedRequests}
                  </p>
                </div>
              </div>
            </div>
          </Panel>
        )}

        {/* Error Details */}
        {summary && Object.keys(summary.errorsByEndpoint).length > 0 && (
          <Panel>
            <div style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0 }}>
                Errors by Endpoint
              </h2>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {Object.entries(summary.errorsByEndpoint).map(([endpoint, count]) => (
                  <div
                    key={endpoint}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.75rem",
                      backgroundColor: "hsl(var(--muted) / 0.3)",
                      borderRadius: "0.375rem",
                    }}
                  >
                    <span style={{ fontFamily: "monospace", fontSize: "0.875rem" }}>
                      {endpoint}
                    </span>
                    <Pill tone="warning">{count} errors</Pill>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        )}

        {/* API Logs Markdown */}
        <Panel>
          <div style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1rem",
              }}
            >
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0 }}>API Error Log</h2>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  onClick={handleCopy}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.375rem",
                    paddingLeft: "0.75rem",
                    paddingRight: "0.75rem",
                    paddingTop: "0.375rem",
                    paddingBottom: "0.375rem",
                    borderRadius: "0.375rem",
                    backgroundColor: `hsl(var(--${copied ? "success" : "muted"}))`,
                    color: `hsl(var(--${copied ? "success-foreground" : "foreground"}))`,
                    border: "none",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    if (!copied) e.currentTarget.style.opacity = "0.8";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.opacity = "1";
                  }}
                >
                  <Copy style={{ width: "0.875rem", height: "0.875rem" }} />
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  onClick={() => downloadLogsAsMarkdown()}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.375rem",
                    paddingLeft: "0.75rem",
                    paddingRight: "0.75rem",
                    paddingTop: "0.375rem",
                    paddingBottom: "0.375rem",
                    borderRadius: "0.375rem",
                    backgroundColor: `hsl(var(--brand))`,
                    color: `hsl(var(--primary-foreground))`,
                    border: "none",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "opacity 0.15s ease",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                  onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                >
                  <Download style={{ width: "0.875rem", height: "0.875rem" }} />
                  Download
                </button>
              </div>
            </div>

            {logContent ? (
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.3)",
                  borderRadius: "0.375rem",
                  padding: "1rem",
                  fontFamily: "monospace",
                  fontSize: "0.75rem",
                  maxHeight: "400px",
                  overflowY: "auto",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  color: "hsl(var(--foreground))",
                  lineHeight: "1.5",
                }}
              >
                {logContent}
              </div>
            ) : (
              <p style={{ color: "hsl(var(--success))", fontSize: "0.875rem" }}>
                ✅ No API errors recorded. All requests succeeded!
              </p>
            )}
          </div>
        </Panel>

        {/* Info */}
        <Panel>
          <div
            style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}
          >
            <h2 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0 }}>System Information</h2>

            <div>
              <p style={{ fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>API Base URL</p>
              <p
                style={{
                  fontSize: "0.75rem",
                  fontFamily: "monospace",
                  color: "hsl(var(--brand))",
                  margin: "0.25rem 0 0 0",
                }}
              >
                http://localhost/api/v1
              </p>
            </div>

            <div>
              <p style={{ fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>Documentation</p>
              <p style={{ fontSize: "0.75rem", margin: "0.25rem 0 0 0" }}>
                See <code style={{ fontFamily: "monospace" }}>API_DOCUMENTATION.md</code> for
                complete API specification.
              </p>
            </div>

            <div>
              <p style={{ fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>Error Log File</p>
              <p
                style={{
                  fontSize: "0.75rem",
                  fontFamily: "monospace",
                  color: "hsl(var(--muted-foreground))",
                  margin: "0.25rem 0 0 0",
                }}
              >
                Downloadable as apilog-YYYY-MM-DD.md
              </p>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}
