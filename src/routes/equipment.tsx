import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Fuel, Gauge, Plus, QrCode, Truck } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Segmented, Stat, type Tone } from "@/components/app/ui";
import { useApi } from "@/hooks/useApi";

export const Route = createFileRoute("/equipment")({
  head: () => ({
    meta: [
      { title: "Equipment & Fleet — Structura" },
      {
        name: "description",
        content: "Track fleet vans, tool inventories and calibration schedules.",
      },
      { property: "og:title", content: "Equipment & Fleet — Structura" },
      {
        property: "og:description",
        content: "Track fleet vans, tool inventories and calibration schedules.",
      },
    ],
  }),
  component: Equipment,
});

const vans: {
  no: string;
  name: string;
  plate: string;
  status: string;
  tone: Tone;
  driver: string;
  fuel: string;
  miles: string;
  assets: string;
}[] = [
  {
    no: "04",
    name: "Ford Transit 250",
    plate: "TX-782-KPL",
    status: "En Route",
    tone: "info",
    driver: "Marcus Sterling",
    fuel: "78%",
    miles: "42,180 mi",
    assets: "18 items ($8,450)",
  },
  {
    no: "02",
    name: "Mercedes-Benz Sprinter 2500",
    plate: "NY-449-ARC",
    status: "On Site",
    tone: "success",
    driver: "Carlos Mendez",
    fuel: "64%",
    miles: "58,920 mi",
    assets: "22 items ($12,300)",
  },
  {
    no: "01",
    name: "Nissan NV2500 HD",
    plate: "TX-902-JHN",
    status: "On Site",
    tone: "success",
    driver: "Sarah Jenkins",
    fuel: "82%",
    miles: "34,110 mi",
    assets: "15 items ($9,120)",
  },
  {
    no: "06",
    name: "Chevy Silverado 3500",
    plate: "IL-118-APX",
    status: "Depot",
    tone: "muted",
    driver: "David Vance",
    fuel: "95%",
    miles: "71,400 mi",
    assets: "9 items ($16,500)",
  },
  {
    no: "03",
    name: "Ram ProMaster 2500",
    plate: "TX-319-MNT",
    status: "Maintenance",
    tone: "danger",
    driver: "Mike Kowalski",
    fuel: "—",
    miles: "61,050 mi",
    assets: "14 items secured",
  },
];

function Equipment() {
  const [f, setF] = useState("All");
  const [sel, setSel] = useState<string>("");

  // Fetch data from API
  const {
    data: equipmentData,
    loading: equipmentLoading,
    error: equipmentError,
  } = useApi<any>("/equipment");

  // Fallback to default data if API data not available
  const equipmentList = equipmentData?.data || [];

  // Set initial selected equipment when data loads
  useEffect(() => {
    if (equipmentList.length > 0 && !sel) {
      setSel(equipmentList[0].no);
    }
  }, [equipmentList, sel]);

  const list = equipmentList.filter((v: any) => f === "All" || v.status === f);
  const v = equipmentList.find((x: any) => x.no === sel);
  return (
    <>
      <PageHeader section="Resources" title="Equipment" />
      {equipmentError && (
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
          ⚠️ Error loading equipment: {equipmentError}
        </div>
      )}
      {equipmentLoading && (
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
          Loading equipment...
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", padding: "1.25rem" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.015em" }}>
            Equipment & Fleet
          </h1>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.375rem",
                paddingBottom: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                backgroundColor: "transparent",
                cursor: "pointer",
                transition: "background-color 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = `hsl(var(--accent))`)}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
            >
              <QrCode style={{ width: "1rem", height: "1rem" }} />
              Scan Checkout
            </button>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.375rem",
                paddingBottom: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                cursor: "pointer",
                transition: "opacity 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              <Plus style={{ width: "1rem", height: "1rem" }} />
              Register Asset
            </button>
          </div>
        </div>
        <Panel>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "1rem",
              width: "100%",
            }}
          >
            <Stat label="Active Fleet Vans" value="14" delta="2" />
            <Stat label="Heavy Rig Assets" value="86" sub="96% utilization" />
            <Stat label="Calibrations Due" value="3" sub="1 overdue" />
            <Stat label="Tool Loss Rate YTD" value="0.8%" sub="Below 3.5% bench" />
            <Stat label="Fleet Opex" value="$1.42/mi" sub="92% eco score" />
          </div>
        </Panel>
        <Segmented
          options={["All", "En Route", "On Site", "Depot", "Maintenance"]}
          value={f}
          onChange={setF}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 340px",
            gap: "1.25rem",
            alignItems: "start",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {list.map((x) => (
              <button
                key={x.no}
                onClick={() => setSel(x.no)}
                style={{
                  display: "block",
                  width: "100%",
                  borderRadius: "calc(var(--radius) * 1.75)",
                  border: `1px solid hsl(var(--border))`,
                  backgroundColor: sel === x.no ? `hsl(var(--brand) / 0.08)` : `hsl(var(--card))`,
                  padding: "1rem",
                  textAlign: "left",
                  cursor: "pointer",
                  boxShadow: sel === x.no ? `0 0 0 2px hsl(var(--brand))` : "none",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  if (sel !== x.no) {
                    e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.4)`;
                  }
                }}
                onMouseLeave={(e) => {
                  if (sel !== x.no) {
                    e.currentTarget.style.backgroundColor = `hsl(var(--card))`;
                  }
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <div
                    style={{
                      display: "grid",
                      placeItems: "center",
                      width: "2.5rem",
                      height: "2.5rem",
                      borderRadius: "calc(var(--radius) * 1.2)",
                      backgroundColor: `hsl(var(--muted))`,
                      fontWeight: 600,
                    }}
                  >
                    {x.no}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 500 }}>
                      {x.name}{" "}
                      <span
                        style={{
                          marginLeft: "0.25rem",
                          fontSize: "0.75rem",
                          color: `hsl(var(--muted-foreground))`,
                        }}
                      >
                        {x.plate}
                      </span>
                    </p>
                    <p style={{ fontSize: "0.875rem", color: `hsl(var(--muted-foreground))` }}>
                      {x.driver}
                    </p>
                  </div>
                  <Pill tone={x.tone}>{x.status}</Pill>
                </div>
                <div
                  style={{
                    marginTop: "0.75rem",
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "0.75rem",
                    borderRadius: "calc(var(--radius) * 1.2)",
                    backgroundColor: `hsl(var(--muted) / 0.6)`,
                    padding: "0.75rem",
                    fontSize: "0.875rem",
                  }}
                >
                  <div>
                    <p style={{ fontSize: "0.75rem", color: `hsl(var(--muted-foreground))` }}>
                      Fuel
                    </p>
                    <p>{x.fuel}</p>
                  </div>
                  <div>
                    <p style={{ fontSize: "0.75rem", color: `hsl(var(--muted-foreground))` }}>
                      Mileage
                    </p>
                    <p>{x.miles}</p>
                  </div>
                  <div>
                    <p style={{ fontSize: "0.75rem", color: `hsl(var(--muted-foreground))` }}>
                      Van Assets
                    </p>
                    <p>{x.assets}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
          {v ? (
            <Panel style={{ height: "fit-content" }}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                  padding: "1rem",
                  fontSize: "0.875rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Truck style={{ width: "1rem", height: "1rem" }} />
                  <span style={{ fontWeight: 600 }}>Van #{v.no} Dossier</span>
                </div>
                <p style={{ color: `hsl(var(--muted-foreground))` }}>
                  {v.name} · Tech: {v.driver}
                </p>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "0.5rem",
                  }}
                >
                  <div
                    style={{
                      borderRadius: "calc(var(--radius) * 1.2)",
                      border: `1px solid hsl(var(--border))`,
                      padding: "0.75rem",
                    }}
                  >
                    <Gauge
                      style={{
                        width: "1rem",
                        height: "1rem",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    />
                    <p style={{ marginTop: "0.25rem", fontWeight: 600 }}>38 mph</p>
                    <p style={{ fontSize: "0.75rem", color: `hsl(var(--muted-foreground))` }}>
                      Current speed
                    </p>
                  </div>
                  <div
                    style={{
                      borderRadius: "calc(var(--radius) * 1.2)",
                      border: `1px solid hsl(var(--border))`,
                      padding: "0.75rem",
                    }}
                  >
                    <Fuel
                      style={{
                        width: "1rem",
                        height: "1rem",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    />
                    <p style={{ marginTop: "0.25rem", fontWeight: 600 }}>{v.fuel}</p>
                    <p style={{ fontSize: "0.75rem", color: `hsl(var(--muted-foreground))` }}>
                      Fuel level
                    </p>
                  </div>
                </div>
                <p
                  style={{
                    paddingTop: "0.5rem",
                    fontSize: "0.75rem",
                    fontWeight: 500,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: `hsl(var(--muted-foreground))`,
                  }}
                >
                  On-board manifest
                </p>
                {[
                  ["Milwaukee M18 ProPEX Expander", "On Van"],
                  ["Rothenberger Pipe Threader", "Checked Out"],
                  ["Ridgid SeeSnake Reel", "In Van"],
                  ["Fluke 1587 Multimeter", "Certified"],
                ].map(([a, b]) => (
                  <div
                    key={a}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderRadius: "calc(var(--radius) * 1.2)",
                      border: `1px solid hsl(var(--border))`,
                      paddingLeft: "0.75rem",
                      paddingRight: "0.75rem",
                      paddingTop: "0.5rem",
                      paddingBottom: "0.5rem",
                    }}
                  >
                    <span>{a}</span>
                    <Pill>{b}</Pill>
                  </div>
                ))}
              </div>
            </Panel>
          ) : (
            <Panel style={{ height: "fit-content" }}>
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
    </>
  );
}
