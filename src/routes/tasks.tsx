import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Clock, MapPin, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Avatar, Panel, Pill, Segmented, Stat, type Tone } from "@/components/app/ui";
import { useApi } from "@/hooks/useApi";
import { Modal } from "@/components/app/Modal";

export const Route = createFileRoute("/tasks")({
  head: () => ({
    meta: [
      { title: "Tasks & Dispatch — Structura" },
      {
        name: "description",
        content: "Dispatch field technicians, track jobs and forecast job profit.",
      },
      { property: "og:title", content: "Tasks & Dispatch — Structura" },
      {
        property: "og:description",
        content: "Dispatch field technicians, track jobs and forecast job profit.",
      },
    ],
  }),
  component: Tasks,
});

type Job = {
  id: string;
  src: string;
  pr: string;
  tone: Tone;
  trade: string;
  title: string;
  place: string;
  price: string;
  sub: string;
  tech?: string;
  when: string;
  status: string;
};

const jobs: Job[] = [
  {
    id: "BK-8842",
    src: "Bark.com Lead",
    pr: "Urgent (SLA: 2h)",
    tone: "danger",
    trade: "Plumbing",
    title: "Emergency Main Water Line Rupture & Boiler Leak",
    place: "David Vance · 742 Evergreen Terrace, Austin TX",
    price: "$402.50",
    sub: "Est. Labor",
    tech: "Marcus Sterling",
    when: "Today, 13:00 – 16:30",
    status: "In Progress",
  },
  {
    id: "BK-8791",
    src: "Bark Commercial",
    pr: "Medium Priority",
    tone: "warning",
    trade: "HVAC",
    title: "Commercial HVAC Quarterly Coil Service & Thermostat Calibration",
    place: "Greenfield Plaza, Suite 400 · Austin TX",
    price: "$285.00",
    sub: "$95.00/hr",
    tech: "Sarah Jenkins",
    when: "Today, 15:00 – 18:00",
    status: "In Progress",
  },
  {
    id: "DC-1120",
    src: "Direct Contract",
    pr: "High Priority",
    tone: "danger",
    trade: "Electrical",
    title: "3-Phase Panel Upgrade & Sub-meter Installation",
    place: "Skyline Tower · Floor 3 Engineering Room",
    price: "$780.00",
    sub: "6.0 hrs budget",
    tech: "Carlos Mendez",
    when: "Tomorrow, 08:00 – 14:00",
    status: "Completed",
  },
  {
    id: "DC-1131",
    src: "Ready for Dispatch",
    pr: "Unassigned",
    tone: "muted",
    trade: "Plumbing",
    title: "Grease Trap Replacement & Pipe Descaling",
    place: "Metro Plaza Food Court · after 19:00",
    price: "$540.00",
    sub: "Night shift",
    when: "Today, after 19:00",
    status: "Unassigned",
  },
];

function Tasks() {
  const [range, setRange] = useState("Today");
  const [tab, setTab] = useState("All Tasks");
  const [trade, setTrade] = useState("All Trades");
  const [sel, setSel] = useState<string>("");
  const [q, setQ] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    projectId: "",
    title: "",
    description: "",
    trade: "",
    priority: "medium",
    dueDate: "",
    estimatedHours: "",
    location: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch data from API
  const { data: tasksData, loading: tasksLoading, error: tasksError } = useApi<any>("/tasks");

  // Fallback to default data if API data not available
  const tasksList = tasksData?.data || [];

  // Set initial selected task when data loads
  useEffect(() => {
    if (tasksList.length > 0 && !sel) {
      setSel(tasksList[0].id);
    }
  }, [tasksList, sel]);

  const list = tasksList.filter(
    (j: any) =>
      (tab === "All Tasks" || j.status === tab) &&
      (trade === "All Trades" || j.trade === trade) &&
      (j.title + j.id).toLowerCase().includes(q.toLowerCase()),
  );
  const job = tasksList.find((j: any) => j.id === sel) || tasksList[0];

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const response = await fetch("http://localhost/api/v1/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-id": "tenant-1",
        },
        body: JSON.stringify({
          ...formData,
          estimatedHours: Number(formData.estimatedHours),
          dueDate: new Date(formData.dueDate),
        }),
      });

      if (response.ok) {
        setShowAddModal(false);
        setFormData({
          projectId: "",
          title: "",
          description: "",
          trade: "",
          priority: "medium",
          dueDate: "",
          estimatedHours: "",
          location: "",
        });
        window.location.reload();
      } else {
        const error = await response.json();
        alert(`Error: ${error.message || "Failed to add task"}`);
      }
    } catch (error) {
      alert(`Error: ${error instanceof Error ? error.message : "Failed to add task"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader title="Tasks & Dispatch" />
      {tasksError && (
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
          ⚠️ Error loading tasks: {tasksError}
        </div>
      )}
      {tasksLoading && (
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
          Loading tasks...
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
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem",
            }}
          >
            <h1
              style={{ fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.025em", margin: 0 }}
            >
              Tasks & Dispatch
            </h1>
            <button
              onClick={() => setShowAddModal(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                backgroundColor: `hsl(var(--primary))`,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                borderRadius: "0.5rem",
                padding: "0.5rem 1rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                cursor: "pointer",
                transition: "opacity 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              <Plus style={{ width: "1rem", height: "1rem" }} />
              Add Task
            </button>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <Segmented
              options={["Today", "This Week", "Month"]}
              value={range}
              onChange={setRange}
            />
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
              New Dispatch
            </button>
          </div>
        </div>

        {/* Filters */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <Segmented
            options={["All Tasks", "Unassigned", "In Progress", "Completed"]}
            value={tab}
            onChange={setTab}
          />
          <Segmented
            options={["All Trades", "Plumbing", "Electrical", "HVAC"]}
            value={trade}
            onChange={setTrade}
          />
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
              <Stat label="Pending Dispatch" value="6" sub="2 urgent · SLA < 2h" />
            </div>
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat label="Dispatched Technicians" value="14 / 18" sub="78% active" />
            </div>
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat label="Reserved Inventory" value="$18,450" sub="34 items staged" />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat label="Avg Rate / hr" value="$92.50" delta="48%" sub="$48 tech cost" />
            </div>
          </div>
        </Panel>

        {/* Main Content */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 380px",
            gap: "1.25rem",
            alignItems: "start",
          }}
        >
          {/* Left: Job List */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {/* Search */}
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                borderRadius: "0.5rem",
                border: "1px solid hsl(var(--border))",
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                fontSize: "0.875rem",
                backgroundColor: "hsl(var(--background))",
              }}
            >
              <Search
                style={{
                  width: "1rem",
                  height: "1rem",
                  color: "hsl(var(--muted-foreground))",
                  flexShrink: 0,
                }}
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search lead ID or job…"
                style={{
                  flex: 1,
                  backgroundColor: "transparent",
                  border: "none",
                  outline: "none",
                  color: "hsl(var(--foreground))",
                  fontFamily: "inherit",
                }}
              />
            </label>

            {/* Job List */}
            {list.length === 0 ? (
              <p
                style={{
                  paddingTop: "2.5rem",
                  paddingBottom: "2.5rem",
                  textAlign: "center",
                  fontSize: "0.875rem",
                  color: "hsl(var(--muted-foreground))",
                }}
              >
                No tasks match these filters.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {list.map((j) => (
                  <button
                    key={j.id}
                    onClick={() => setSel(j.id)}
                    style={{
                      display: "block",
                      width: "100%",
                      borderRadius: "0.625rem",
                      border:
                        sel === j.id
                          ? "2px solid hsl(var(--brand))"
                          : "1px solid hsl(var(--border))",
                      backgroundColor: "hsl(var(--card))",
                      padding: "1rem",
                      textAlign: "left",
                      transition: "all 0.15s ease",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => {
                      if (sel !== j.id) {
                        (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                          "hsl(var(--muted) / 0.4)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (sel !== j.id) {
                        (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                          "hsl(var(--card))";
                      }
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "start",
                        justifyContent: "space-between",
                        gap: "0.75rem",
                        marginBottom: "0.75rem",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "0.375rem",
                            marginBottom: "0.5rem",
                          }}
                        >
                          <Pill tone="brand">
                            {j.src} #{j.id}
                          </Pill>
                          <Pill tone={j.tone}>{j.pr}</Pill>
                        </div>
                        <p
                          style={{
                            fontSize: "0.75rem",
                            color: "hsl(var(--muted-foreground))",
                            margin: "0.5rem 0",
                          }}
                        >
                          {j.trade}
                        </p>
                        <p
                          style={{
                            fontWeight: 500,
                            margin: "0.5rem 0",
                            color: "hsl(var(--foreground))",
                          }}
                        >
                          {j.title}
                        </p>
                        <p
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.375rem",
                            fontSize: "0.875rem",
                            color: "hsl(var(--muted-foreground))",
                            margin: "0.5rem 0",
                          }}
                        >
                          <MapPin
                            style={{ width: "0.875rem", height: "0.875rem", flexShrink: 0 }}
                          />
                          {j.place}
                        </p>
                      </div>
                      <div
                        style={{
                          textAlign: "right",
                          flexShrink: 0,
                        }}
                      >
                        <p style={{ fontWeight: 600, color: "hsl(var(--foreground))", margin: 0 }}>
                          {j.price}
                        </p>
                        <p
                          style={{
                            fontSize: "0.75rem",
                            color: "hsl(var(--muted-foreground))",
                            margin: "0.25rem 0 0 0",
                          }}
                        >
                          {j.sub}
                        </p>
                      </div>
                    </div>
                    <div
                      style={{
                        marginTop: "0.75rem",
                        paddingTop: "0.75rem",
                        borderTop: "1px solid hsl(var(--border))",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "0.875rem",
                      }}
                    >
                      {j.tech ? (
                        <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <Avatar name={j.tech} />
                          {j.tech}
                        </span>
                      ) : (
                        <Pill tone="warning">Assign Tech</Pill>
                      )}
                      <span
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.375rem",
                          color: "hsl(var(--muted-foreground))",
                        }}
                      >
                        <Clock style={{ width: "0.875rem", height: "0.875rem" }} />
                        {j.when}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Dispatch Order Detail */}
          {job ? (
            <Panel title={`Dispatch Order ${job.id}`} action={<Pill tone="success">Staged</Pill>}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem",
                  padding: "1rem",
                  fontSize: "0.875rem",
                }}
              >
                <p style={{ color: "hsl(var(--muted-foreground))", margin: 0 }}>{job.title}</p>

                {/* Technician Card */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                    borderRadius: "0.5rem",
                    border: "1px solid hsl(var(--border))",
                    padding: "0.75rem",
                    backgroundColor: "hsl(var(--muted) / 0.3)",
                  }}
                >
                  {job.tech ? (
                    <>
                      <Avatar name={job.tech} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 500, margin: 0, color: "hsl(var(--foreground))" }}>
                          {job.tech}
                        </p>
                        <p
                          style={{
                            fontSize: "0.75rem",
                            color: "hsl(var(--muted-foreground))",
                            margin: "0.25rem 0 0 0",
                          }}
                        >
                          Ford Transit Van #04
                        </p>
                      </div>
                      <Pill tone="info">En Route</Pill>
                    </>
                  ) : (
                    <p style={{ color: "hsl(var(--muted-foreground))", margin: 0 }}>
                      No technician assigned yet.
                    </p>
                  )}
                </div>

                {/* Rate & Budget */}
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                      color: "hsl(var(--muted-foreground))",
                      margin: 0,
                    }}
                  >
                    Rate & Budget Forecast
                  </p>
                  {[
                    ["Client Bill Rate", job.price],
                    ["Tech Labor Cost", "-$192.50"],
                    ["Tool Equipment Fee", "+$45.00"],
                    ["Reserved Parts", "$284.00"],
                  ].map(([label, value], idx) => (
                    <div
                      key={label}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        paddingBottom: idx < 3 ? "0.5rem" : "0.75rem",
                        borderBottom: idx === 3 ? "1px solid hsl(var(--border))" : "none",
                        color:
                          idx === 3 ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                      }}
                    >
                      <span>{label}</span>
                      <span style={{ fontWeight: idx === 3 ? 600 : 400 }}>{value}</span>
                    </div>
                  ))}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      paddingTop: "0.5rem",
                      fontWeight: 600,
                      color: "hsl(var(--success))",
                    }}
                  >
                    <span>Projected Gross Profit</span>
                    <span>$318.50</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "0.5rem",
                    paddingTop: "0.5rem",
                  }}
                >
                  <button
                    style={{
                      borderRadius: "0.5rem",
                      border: "1px solid hsl(var(--border))",
                      backgroundColor: "hsl(var(--background))",
                      color: "hsl(var(--foreground))",
                      paddingTop: "0.5rem",
                      paddingBottom: "0.5rem",
                      fontWeight: 500,
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                        "hsl(var(--accent))";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                        "hsl(var(--background))";
                    }}
                  >
                    Update Order
                  </button>
                  <button
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.375rem",
                      borderRadius: "0.5rem",
                      backgroundColor: "hsl(var(--brand))",
                      color: "hsl(var(--primary-foreground))",
                      paddingTop: "0.5rem",
                      paddingBottom: "0.5rem",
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
                    <Check style={{ width: "1rem", height: "1rem" }} />
                    Dispatch
                  </button>
                </div>
              </div>
            </Panel>
          ) : (
            <Panel>
              <div
                style={{
                  padding: "2rem",
                  textAlign: "center",
                  color: `hsl(var(--muted-foreground))`,
                }}
              >
                No data found
              </div>
            </Panel>
          )}
        </div>
      </div>

      {/* Add Task Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add New Task">
        <form
          onSubmit={handleAddTask}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.25rem",
              }}
            >
              Project ID
            </label>
            <input
              type="text"
              value={formData.projectId}
              onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
              placeholder="e.g., PRJ-SK-401"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.25rem",
              }}
            >
              Task Title
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Main water line repair"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.25rem",
              }}
            >
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Task details..."
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                boxSizing: "border-box",
                minHeight: "80px",
                resize: "vertical",
              }}
              required
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                }}
              >
                Trade
              </label>
              <input
                type="text"
                value={formData.trade}
                onChange={(e) => setFormData({ ...formData, trade: e.target.value })}
                placeholder="e.g., Plumbing"
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                  boxSizing: "border-box",
                }}
                required
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                }}
              >
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                  boxSizing: "border-box",
                }}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                }}
              >
                Due Date
              </label>
              <input
                type="date"
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                  boxSizing: "border-box",
                }}
                required
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                }}
              >
                Estimated Hours
              </label>
              <input
                type="number"
                step="0.5"
                value={formData.estimatedHours}
                onChange={(e) => setFormData({ ...formData, estimatedHours: e.target.value })}
                placeholder="e.g., 8"
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                  boxSizing: "border-box",
                }}
                required
              />
            </div>
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.25rem",
              }}
            >
              Location
            </label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              placeholder="e.g., 123 Main St"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: `hsl(var(--primary))`,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                borderRadius: "0.375rem",
                fontWeight: 500,
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? "Adding..." : "Add Task"}
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.375rem",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export default Tasks;
