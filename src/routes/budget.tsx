import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, Plus } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Segmented, Stat } from "@/components/app/ui";
import { useApi } from "@/hooks/useApi";
import { toast } from "sonner";

export const Route = createFileRoute("/budget")({
  head: () => ({
    meta: [
      { title: "Budget & Cost — Structura" },
      {
        name: "description",
        content: "Financial ledger, job costing and contract performance across projects.",
      },
      { property: "og:title", content: "Budget & Cost — Structura" },
      {
        property: "og:description",
        content: "Financial ledger, job costing and contract performance.",
      },
    ],
  }),
  component: Budget,
});

const contracts = [
  {
    n: "Skyline Tower",
    id: "PRJ-SK-401",
    budget: 340000,
    cost: 214800,
    billed: 238000,
    margin: 54.2,
    done: 70,
    type: "Direct",
  },
  {
    n: "Metro Plaza Shopping Center",
    id: "BK-PR-4019",
    budget: 185000,
    cost: 78200,
    billed: 83250,
    margin: 51.5,
    done: 45,
    type: "Partner",
  },
  {
    n: "Greenfield Villa Residences",
    id: "PRJ-GV-209",
    budget: 95000,
    cost: 42100,
    billed: 47500,
    margin: 56.6,
    done: 50,
    type: "Direct",
  },
  {
    n: "Apex Logistics Depot Bay 4",
    id: "PRJ-AL-110",
    budget: 120000,
    cost: 34800,
    billed: 30000,
    margin: 48.0,
    done: 25,
    type: "Subcontractor",
  },
];

const flow = [
  { m: "Oct", rev: 310, cost: 155 },
  { m: "Nov", rev: 382, cost: 188 },
  { m: "Dec", rev: 355, cost: 170 },
];

const $ = (n: number) => "$" + n.toLocaleString();

// Approval items with unique identifiers
const approvalItems = [
  {
    title: "CO #04 Skyline",
    amount: "+$4,850.00",
    desc: "480V Arc Flash Disconnect",
    itemId: "CO-04-SKY",
    itemType: "CHANGE_ORDER",
  },
  {
    title: "EXP #8842 Marcus",
    amount: "$320.00",
    desc: "Hydrojet nozzle rig",
    itemId: "EXP-8842-MRC",
    itemType: "EXPENSE",
  },
];

function Budget() {
  const [f, setF] = useState("All");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approvingType, setApprovingType] = useState<string | null>(null);

  // Fetch data from API
  const { data: budgetData, loading: budgetLoading, error: budgetError } = useApi<any>("/budget");

  // Fallback to default data if API data not available
  const contractsList = budgetData?.data || [];

  const list = contractsList.filter((c: any) => f === "All" || c.type === f);

  const handleApprove = async (itemId: string, itemType: string) => {
    setApprovingId(itemId);
    setApprovingType(itemType);

    try {
      const response = await fetch("http://localhost/api/v1/budget/approval", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-id": "tenant-1",
        },
        body: JSON.stringify({
          itemId,
          itemType,
          approved: true,
        }),
      });

      if (response.ok) {
        toast.success(`Approved ${itemId} successfully`);
      } else {
        toast.error("Failed to approve item");
      }
    } catch (error) {
      toast.error("Error approving item");
      console.error("Approval error:", error);
    } finally {
      setApprovingId(null);
      setApprovingType(null);
    }
  };

  const handleReject = async (itemId: string, itemType: string) => {
    setApprovingId(itemId);
    setApprovingType(itemType);

    try {
      const response = await fetch("http://localhost/api/v1/budget/approval", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-id": "tenant-1",
        },
        body: JSON.stringify({
          itemId,
          itemType,
          approved: false,
        }),
      });

      if (response.ok) {
        toast.success(`Rejected ${itemId} successfully`);
      } else {
        toast.error("Failed to reject item");
      }
    } catch (error) {
      toast.error("Error rejecting item");
      console.error("Rejection error:", error);
    } finally {
      setApprovingId(null);
      setApprovingType(null);
    }
  };

  return (
    <>
      <PageHeader title="Budget & Cost" />
      {budgetError && (
        <div
          style={{
            padding: "1rem",
            marginLeft: "1.25rem",
            marginRight: "1.25rem",
            marginTop: "1rem",
            backgroundColor: "hsl(var(--danger) / 0.1)",
            border: "1px solid hsl(var(--danger))",
            borderRadius: "0.5rem",
            color: "hsl(var(--danger))",
            fontSize: "0.875rem",
          }}
        >
          ⚠️ Error loading budget data: {budgetError}
        </div>
      )}
      {budgetLoading && (
        <div
          style={{
            padding: "1rem",
            marginLeft: "1.25rem",
            marginRight: "1.25rem",
            marginTop: "1rem",
            textAlign: "center",
            color: "hsl(var(--muted-foreground))",
          }}
        >
          Loading budget data...
        </div>
      )}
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
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.025em", margin: 0 }}>
            Financial Ledger & Job Costing
          </h1>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                borderRadius: "0.5rem",
                border: "1px solid hsl(var(--border))",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.375rem",
                paddingBottom: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.backgroundColor = "hsl(var(--accent))";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                  "hsl(var(--background))";
              }}
            >
              <Download style={{ width: "1rem", height: "1rem" }} />
              Export
            </button>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                borderRadius: "0.5rem",
                backgroundColor: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.375rem",
                paddingBottom: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                border: "none",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.opacity = "0.9";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.opacity = "1";
              }}
            >
              <Plus style={{ width: "1rem", height: "1rem" }} />
              Log Expense
            </button>
          </div>
        </div>

        {/* Stats */}
        <Panel>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 0,
            }}
          >
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat label="Total Contract WIP" value="$1,480,250" delta="14.2%" />
            </div>
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat label="Gross Margin" value="52.8%" delta="4.8%" />
            </div>
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat label="Pending Receivables" value="$94,320" sub="8 claims" />
            </div>
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat label="Partner Share" value="$384,150" sub="42% of volume" />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat label="MTD Direct Costs" value="$142,680" sub="Within 94% cap" />
            </div>
          </div>
        </Panel>

        {/* Filter */}
        <Segmented
          options={["All", "Direct", "Partner", "Subcontractor"]}
          value={f}
          onChange={setF}
        />

        {/* Main Content */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 360px",
            gap: "1.25rem",
            alignItems: "start",
          }}
        >
          {/* Left: Contract List */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {list.map((c) => (
              <Panel key={c.id}>
                <div
                  style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}
                >
                  {/* Header */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "start",
                      justifyContent: "space-between",
                      gap: "0.75rem",
                    }}
                  >
                    <div>
                      <p
                        style={{
                          fontWeight: 500,
                          margin: 0,
                          fontSize: "0.875rem",
                          color: "hsl(var(--foreground))",
                        }}
                      >
                        {c.n}
                      </p>
                      <p
                        style={{
                          fontSize: "0.75rem",
                          color: "hsl(var(--muted-foreground))",
                          margin: "0.25rem 0 0 0",
                        }}
                      >
                        #{c.id}
                      </p>
                    </div>
                    <Pill tone="brand">{c.type}</Pill>
                  </div>

                  {/* Financials Grid */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4, 1fr)",
                      gap: "0.75rem",
                      borderRadius: "0.5rem",
                      backgroundColor: "hsl(var(--muted) / 0.6)",
                      padding: "0.75rem",
                      fontSize: "0.875rem",
                    }}
                  >
                    {[
                      ["Total Budget", $(c.budget)],
                      ["Incurred Cost", $(c.cost)],
                      ["Billed to Date", $(c.billed)],
                      ["Gross Margin", c.margin + "%"],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p
                          style={{
                            fontSize: "0.75rem",
                            color: "hsl(var(--muted-foreground))",
                            margin: 0,
                          }}
                        >
                          {label}
                        </p>
                        <p
                          style={{
                            fontWeight: 600,
                            color: "hsl(var(--foreground))",
                            margin: "0.25rem 0 0 0",
                          }}
                        >
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Progress */}
                  <div>
                    <div
                      style={{
                        marginBottom: "0.5rem",
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.75rem",
                        color: "hsl(var(--muted-foreground))",
                      }}
                    >
                      <span>Milestone completion: {c.done}%</span>
                      <span>Budget consumed: {Math.round((c.cost / c.budget) * 100)}%</span>
                    </div>
                    <div
                      style={{
                        height: "0.375rem",
                        borderRadius: "9999px",
                        backgroundColor: "hsl(var(--muted))",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "0.375rem",
                          borderRadius: "9999px",
                          backgroundColor: "hsl(var(--brand))",
                          width: `${c.done}%`,
                          transition: "width 0.3s ease",
                        }}
                      />
                    </div>
                  </div>
                </div>
              </Panel>
            ))}
          </div>

          {/* Right Sidebar */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {/* Q4 Cash Flow Chart */}
            <Panel title="Q4 Cash Flow ($k)">
              <div style={{ height: "240px", padding: "0.75rem" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={flow} margin={{ left: -20 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "0.5rem",
                        fontSize: 12,
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                      }}
                    />
                    <Bar
                      dataKey="rev"
                      name="Revenue"
                      fill="hsl(var(--chart-1))"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="cost"
                      name="Costs"
                      fill="hsl(var(--foreground))"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            {/* Approvals Queue */}
            <Panel title="Approvals Queue" action={<Pill tone="warning">2 Pending</Pill>}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {approvalItems.map(({ title, amount, desc, itemId, itemType }, idx) => (
                  <div
                    key={itemId}
                    style={{
                      padding: "1rem",
                      borderBottom: idx === 0 ? "1px solid hsl(var(--border))" : "none",
                      fontSize: "0.875rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.5rem",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontWeight: 500,
                        color: "hsl(var(--foreground))",
                      }}
                    >
                      <span>{title}</span>
                      <span style={{ color: "hsl(var(--brand))" }}>{amount}</span>
                    </div>
                    <p
                      style={{
                        fontSize: "0.75rem",
                        color: "hsl(var(--muted-foreground))",
                        margin: 0,
                      }}
                    >
                      {desc}
                    </p>
                    <div
                      style={{
                        display: "flex",
                        gap: "0.5rem",
                        marginTop: "0.5rem",
                      }}
                    >
                      <button
                        onClick={() => handleApprove(itemId, itemType)}
                        disabled={approvingId !== null}
                        style={{
                          flex: 1,
                          borderRadius: "0.5rem",
                          backgroundColor:
                            approvingId === itemId && approvingType === itemType
                              ? "hsl(var(--primary) / 0.8)"
                              : "hsl(var(--primary))",
                          color: "hsl(var(--primary-foreground))",
                          paddingTop: "0.375rem",
                          paddingBottom: "0.375rem",
                          fontSize: "0.875rem",
                          fontWeight: 500,
                          border: "none",
                          cursor: approvingId !== null ? "not-allowed" : "pointer",
                          transition: "all 0.15s ease",
                          opacity: approvingId !== null ? 0.7 : 1,
                        }}
                        onMouseEnter={(e) => {
                          if (approvingId === null) {
                            (e.currentTarget as HTMLButtonElement).style.opacity = "0.9";
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (approvingId === null) {
                            (e.currentTarget as HTMLButtonElement).style.opacity = "1";
                          }
                        }}
                      >
                        {approvingId === itemId && approvingType === itemType
                          ? "Approving..."
                          : "Approve"}
                      </button>
                      <button
                        onClick={() => handleReject(itemId, itemType)}
                        disabled={approvingId !== null}
                        style={{
                          borderRadius: "0.5rem",
                          border: "1px solid hsl(var(--border))",
                          backgroundColor: "hsl(var(--background))",
                          color: "hsl(var(--foreground))",
                          paddingLeft: "0.75rem",
                          paddingRight: "0.75rem",
                          paddingTop: "0.375rem",
                          paddingBottom: "0.375rem",
                          fontSize: "0.875rem",
                          fontWeight: 500,
                          cursor: approvingId !== null ? "not-allowed" : "pointer",
                          transition: "all 0.15s ease",
                          opacity: approvingId !== null ? 0.7 : 1,
                        }}
                        onMouseEnter={(e) => {
                          if (approvingId === null) {
                            (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                              "hsl(var(--accent))";
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (approvingId === null) {
                            (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                              "hsl(var(--background))";
                          }
                        }}
                      >
                        {approvingId === itemId && approvingType === itemType
                          ? "Rejecting..."
                          : "Reject"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

export default Budget;
