import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Search,
  Download,
  RefreshCw,
  Plus,
  Bookmark,
  MoreVertical,
  MapPin,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  Zap,
} from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { Modal } from "@/components/app/Modal";
import { useApi } from "@/hooks/useApi";

export const Route = createFileRoute("/material")({
  head: () => ({
    meta: [
      { title: "Material & Inventory Stock — Structura" },
      {
        name: "description",
        content:
          "Multi-depot procurement balancing, Bark emergency reservations, and van bin replenishment.",
      },
      { property: "og:title", content: "Material & Inventory Stock — Structura" },
      {
        property: "og:description",
        content:
          "Multi-depot procurement balancing, Bark emergency reservations, and van bin replenishment.",
      },
    ],
  }),
  component: Material,
});

const inventoryItems = [
  {
    id: 1,
    name: '3/4" PEX-A Flexible Tubing 100ft',
    sku: "PLM-PEX-075",
    category: "Plumbing",
    onHand: "42 coils",
    staged: "14 coils",
    available: "28 coils",
    location: "Central Hub Bay 22",
    status: "In Stock",
    statusTone: "success",
  },
  {
    id: 2,
    name: 'SharkBite Max 3/4" Brass Ball Valve',
    sku: "VLV-SBM-075",
    category: "Plumbing",
    onHand: "86 units",
    staged: "24 units",
    available: "62 units",
    location: "Central Hub Bay 50",
    status: "In Stock",
    statusTone: "success",
  },
  {
    id: 3,
    name: 'Commercial Backflow Preventer 1"',
    sku: "BFP-WAT-100",
    category: "Plumbing",
    onHand: "3 units",
    staged: "2 units",
    available: "1 unit",
    location: "Central Hub Bay 2",
    status: "Low Stock (min: 4)",
    statusTone: "warning",
  },
  {
    id: 4,
    name: "Honeywell 2-Way Zone Valve 24V",
    sku: "HVC-ZNV-024",
    category: "HVAC",
    onHand: "18 units",
    staged: "6 units",
    available: "12 units",
    location: "Central Hub Bay 12",
    status: "In Stock",
    statusTone: "success",
  },
  {
    id: 5,
    name: "Commercial Pressure Relief Valve 150 PSI",
    sku: "VLV-PRV-150",
    category: "Plumbing",
    onHand: "5 units",
    staged: "4 units",
    available: "1 unit",
    location: "Hub Cage B",
    status: "Critical • 2 Inbound PO",
    statusTone: "danger",
  },
  {
    id: 6,
    name: "Teflon High-Density Thread Seal Tape",
    sku: "ACC-TEF-001",
    category: "Supplies",
    onHand: "140 rolls",
    staged: "30 rolls",
    available: "110 rolls",
    location: "Hub Bay 80",
    status: "In Stock",
    statusTone: "success",
  },
];

function Material() {
  const [depot, setDepot] = useState("All Depots");
  const [searchTerm, setSearchTerm] = useState("");
  const [stockLevel, setStockLevel] = useState("All");
  const [category, setCategory] = useState("All Categories");
  const [sortBy, setSortBy] = useState("Most Critical");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    sku: "",
    category: "",
    quantityInStock: "",
    reorderLevel: "",
    unitCost: "",
    unit: "",
    location: "",
    supplier: "",
  });

  // Fetch data from API
  const {
    data: materialData,
    loading: materialLoading,
    error: materialError,
  } = useApi<any>("/material");

  // Fallback to default data if API data not available
  const materialList = materialData?.data || [];

  const handleAddMaterial = async () => {
    try {
      const numericFormData = {
        ...formData,
        quantityInStock: Number(formData.quantityInStock),
        reorderLevel: Number(formData.reorderLevel),
        unitCost: Number(formData.unitCost),
      };

      const response = await fetch("http://localhost/api/v1/material", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-id": "tenant-1",
        },
        body: JSON.stringify(numericFormData),
      });

      if (response.ok) {
        // Reset form and close modal
        setFormData({
          name: "",
          description: "",
          sku: "",
          category: "",
          quantityInStock: "",
          reorderLevel: "",
          unitCost: "",
          unit: "",
          location: "",
          supplier: "",
        });
        setIsModalOpen(false);
        // TODO: Show success toast and refresh material list
      } else {
        console.error("Error adding material:", response.statusText);
        // TODO: Show error toast
      }
    } catch (error) {
      console.error("Error adding material:", error);
      // TODO: Show error toast
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const statusColors = {
    success: {
      bg: `hsl(var(--success) / 0.1)`,
      text: `hsl(var(--success))`,
      dot: `hsl(var(--success))`,
    },
    warning: {
      bg: `hsl(var(--warning) / 0.1)`,
      text: `hsl(var(--warning))`,
      dot: `hsl(var(--warning))`,
    },
    danger: {
      bg: `hsl(var(--danger) / 0.1)`,
      text: `hsl(var(--danger))`,
      dot: `hsl(var(--danger))`,
    },
  };

  return (
    <>
      <PageHeader section="Resources" title="Material & Inventory" />
      {materialError && (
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
          ⚠️ Error loading material data: {materialError}
        </div>
      )}
      {materialLoading && (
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
          Loading material data...
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", padding: "1.5rem" }}>
        {/* Header Section */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <p
              style={{
                fontSize: "0.75rem",
                fontWeight: 500,
                textTransform: "uppercase",
                color: `hsl(var(--muted-foreground))`,
              }}
            >
              Workspace / Material
            </p>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, letterSpacing: "-0.015em" }}>
              Material & Inventory Stock
            </h1>
            <p style={{ fontSize: "0.875rem", color: `hsl(var(--muted-foreground))` }}>
              Multi-depot procurement balancing, Bark emergency reservations, and van bin
              replenishment.
            </p>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--card))`,
                border: `1px solid hsl(var(--border))`,
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = `hsl(var(--muted))`)}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = `hsl(var(--card))`)}
            >
              <Download style={{ width: "1rem", height: "1rem" }} />
              Export CSV
            </button>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--card))`,
                border: `1px solid hsl(var(--border))`,
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = `hsl(var(--muted))`)}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = `hsl(var(--card))`)}
            >
              <RefreshCw style={{ width: "1rem", height: "1rem", color: `hsl(var(--brand))` }} />
              Transfer Stock
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                paddingLeft: "1rem",
                paddingRight: "1rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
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
              <Plus style={{ width: "1rem", height: "1rem" }} />
              Add Material
            </button>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                paddingLeft: "1rem",
                paddingRight: "1rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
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
              <Plus style={{ width: "1rem", height: "1rem" }} />
              Receive PO / Delivery
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "1rem",
          }}
        >
          <Stat
            label="Total Inventory Valuation"
            value="$284,650"
            delta="+4.2% MoM"
            sub="Capital tied in stock"
          />
          <Stat label="Active SKUs & Items" value="1,420" sub="2 Hubs • 14 Vans" />
          <Stat label="Reserved / Allocated" value="42 Items" sub="$32,840 staged" />
          <Stat label="Low Stock & Reorders" value="5 Items" sub="2 Critical Stockouts" />
          <Stat label="Inbound PO Pipeline" value="$18,200" sub="3 POs Inbound" />
        </div>

        {/* Depot Filter Tabs */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.5rem",
            backgroundColor: `hsl(var(--card))`,
            padding: "0.5rem",
            borderRadius: "calc(var(--radius) * 1.75)",
            border: `1px solid hsl(var(--border))`,
          }}
        >
          {[
            { label: "All Depots", count: "1,420" },
            { label: "Central Hub Bay A", count: "890" },
            { label: "North Sub-Depot", count: "310" },
            { label: "Mobile Fleet Vans", count: "14 Active" },
          ].map((d) => (
            <button
              key={d.label}
              onClick={() => setDepot(d.label)}
              style={{
                paddingLeft: "0.875rem",
                paddingRight: "0.875rem",
                paddingTop: "0.375rem",
                paddingBottom: "0.375rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: depot === d.label ? `hsl(var(--primary))` : "transparent",
                color:
                  depot === d.label ? `hsl(var(--primary-foreground))` : `hsl(var(--foreground))`,
                fontWeight: depot === d.label ? 600 : 500,
                fontSize: "0.75rem",
                border: "none",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                transition: "all 0.15s ease",
              }}
            >
              <span>{d.label}</span>
              <span
                style={{
                  paddingLeft: "0.375rem",
                  paddingRight: "0.375rem",
                  borderRadius: "0.25rem",
                  backgroundColor:
                    depot === d.label ? `hsl(var(--primary) / 0.3)` : `hsl(var(--muted))`,
                  fontSize: "0.625rem",
                  fontFamily: "monospace",
                  fontWeight: 600,
                }}
              >
                {d.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Filter Bar */}
        <div
          style={{
            backgroundColor: `hsl(var(--card))`,
            border: `1px solid hsl(var(--border))`,
            borderRadius: "calc(var(--radius) * 1.75)",
            padding: "0.75rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
        >
          <div style={{ position: "relative" }}>
            <Search
              style={{
                position: "absolute",
                left: "0.75rem",
                top: "0.625rem",
                width: "1.125rem",
                height: "1.125rem",
                color: `hsl(var(--muted-foreground))`,
              }}
            />
            <input
              type="text"
              placeholder="Search by SKU, item description, barcode, or bin..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: "100%",
                paddingLeft: "2.25rem",
                paddingRight: "3.5rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                border: `1px solid hsl(var(--border))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
              }}
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <select
              value={stockLevel}
              onChange={(e) => setStockLevel(e.target.value)}
              style={{
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                border: `1px solid hsl(var(--border))`,
                borderRadius: "calc(var(--radius) * 1.2)",
                paddingLeft: "0.75rem",
                paddingRight: "2rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                fontSize: "0.75rem",
                fontWeight: 500,
                color: `hsl(var(--foreground))`,
                cursor: "pointer",
              }}
            >
              <option>Stock Level: All</option>
              <option>In Stock</option>
              <option>Low Stock</option>
              <option>Out of Stock</option>
            </select>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                border: `1px solid hsl(var(--border))`,
                borderRadius: "calc(var(--radius) * 1.2)",
                paddingLeft: "0.75rem",
                paddingRight: "2rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                fontSize: "0.75rem",
                fontWeight: 500,
                color: `hsl(var(--foreground))`,
                cursor: "pointer",
              }}
            >
              <option>Category: All Categories</option>
              <option>Plumbing & Piping</option>
              <option>HVAC & Valves</option>
              <option>Electrical & Fittings</option>
              <option>Tools & Consumables</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                border: `1px solid hsl(var(--border))`,
                borderRadius: "calc(var(--radius) * 1.2)",
                paddingLeft: "0.75rem",
                paddingRight: "2rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                fontSize: "0.75rem",
                fontWeight: 500,
                color: `hsl(var(--foreground))`,
                cursor: "pointer",
              }}
            >
              <option>Sort by: Most Critical</option>
              <option>Available (High to Low)</option>
              <option>Total Value</option>
              <option>SKU (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Main Grid: Table + Right Sidebar */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 340px",
            gap: "1.5rem",
            alignItems: "start",
          }}
        >
          {/* Left: Inventory Table */}
          <div
            style={{
              backgroundColor: `hsl(var(--card))`,
              border: `1px solid hsl(var(--border))`,
              borderRadius: "calc(var(--radius) * 1.75)",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Table Header */}
            <div
              style={{
                paddingLeft: "1.25rem",
                paddingRight: "1.25rem",
                paddingTop: "0.875rem",
                paddingBottom: "0.875rem",
                backgroundColor: `hsl(var(--muted) / 0.8)`,
                borderBottom: `1px solid hsl(var(--border))`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span
                  style={{ fontWeight: 700, fontSize: "0.875rem", color: `hsl(var(--foreground))` }}
                >
                  Inventory Catalog & Balances
                </span>
                <span
                  style={{
                    fontSize: "0.75rem",
                    color: `hsl(var(--muted-foreground))`,
                    fontFamily: "monospace",
                  }}
                >
                  • 6 of 1,420
                </span>
              </div>
            </div>

            {/* Table Body */}
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr
                    style={{
                      backgroundColor: `hsl(var(--muted) / 0.8))`,
                      borderBottom: `1px solid hsl(var(--border))`,
                    }}
                  >
                    <th
                      style={{
                        padding: "0.875rem 1rem",
                        textAlign: "left",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Item & SKU
                    </th>
                    <th
                      style={{
                        padding: "0.875rem 0.75rem",
                        textAlign: "left",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Category
                    </th>
                    <th
                      style={{
                        padding: "0.875rem 0.75rem",
                        textAlign: "right",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      On-Hand
                    </th>
                    <th
                      style={{
                        padding: "0.875rem 0.75rem",
                        textAlign: "right",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Staged
                    </th>
                    <th
                      style={{
                        padding: "0.875rem 0.75rem",
                        textAlign: "right",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Available
                    </th>
                    <th
                      style={{
                        padding: "0.875rem 0.75rem",
                        textAlign: "left",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Location
                    </th>
                    <th
                      style={{
                        padding: "0.875rem 0.75rem",
                        textAlign: "center",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Status
                    </th>
                    <th
                      style={{
                        padding: "0.875rem 1rem",
                        textAlign: "right",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {materialList && materialList.length > 0 ? (
                    materialList.map((item: any) => {
                      const colors = statusColors[item.statusTone as keyof typeof statusColors];
                      return (
                        <tr
                          key={item.id}
                          style={{
                            borderBottom: `1px solid hsl(var(--border))`,
                            backgroundColor:
                              item.statusTone !== "success" ? colors.bg : "transparent",
                            transition: "background-color 0.15s ease",
                          }}
                        >
                          <td style={{ padding: "1rem 1rem 1rem 1rem", fontSize: "0.875rem" }}>
                            <div style={{ fontWeight: 600, color: `hsl(var(--foreground))` }}>
                              {item.name}
                            </div>
                            <div
                              style={{
                                fontSize: "0.7rem",
                                color: `hsl(var(--muted-foreground))`,
                                fontFamily: "monospace",
                                marginTop: "0.25rem",
                              }}
                            >
                              {item.sku}
                            </div>
                          </td>
                          <td style={{ padding: "1rem 0.75rem", fontSize: "0.75rem" }}>
                            <span
                              style={{
                                paddingLeft: "0.5rem",
                                paddingRight: "0.5rem",
                                paddingTop: "0.125rem",
                                paddingBottom: "0.125rem",
                                borderRadius: "0.25rem",
                                backgroundColor: `hsl(var(--muted))`,
                                color: `hsl(var(--foreground))`,
                                fontWeight: 500,
                              }}
                            >
                              {item.category}
                            </span>
                          </td>
                          <td
                            style={{
                              padding: "1rem 0.75rem",
                              textAlign: "right",
                              fontSize: "0.875rem",
                              fontWeight: 600,
                              fontFamily: "monospace",
                            }}
                          >
                            {item.onHand}
                          </td>
                          <td style={{ padding: "1rem 0.75rem", textAlign: "right" }}>
                            <span
                              style={{
                                paddingLeft: "0.5rem",
                                paddingRight: "0.5rem",
                                paddingTop: "0.125rem",
                                paddingBottom: "0.125rem",
                                borderRadius: "0.25rem",
                                backgroundColor: `hsl(var(--brand) / 0.1)`,
                                color: `hsl(var(--brand))`,
                                fontWeight: 600,
                                fontSize: "0.75rem",
                                fontFamily: "monospace",
                              }}
                            >
                              {item.staged}
                            </span>
                          </td>
                          <td
                            style={{
                              padding: "1rem 0.75rem",
                              textAlign: "right",
                              fontSize: "0.875rem",
                              fontWeight: 700,
                              color: `hsl(var(--success))`,
                              fontFamily: "monospace",
                            }}
                          >
                            {item.available}
                          </td>
                          <td
                            style={{
                              padding: "1rem 0.75rem",
                              fontSize: "0.75rem",
                              display: "flex",
                              alignItems: "center",
                              gap: "0.375rem",
                            }}
                          >
                            <MapPin
                              style={{
                                width: "0.875rem",
                                height: "0.875rem",
                                color: `hsl(var(--muted-foreground))`,
                              }}
                            />
                            <span style={{ fontWeight: 500, color: `hsl(var(--foreground))` }}>
                              {item.location}
                            </span>
                          </td>
                          <td style={{ padding: "1rem 0.75rem", textAlign: "center" }}>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.375rem",
                                paddingLeft: "0.5rem",
                                paddingRight: "0.5rem",
                                paddingTop: "0.25rem",
                                paddingBottom: "0.25rem",
                                borderRadius: "9999px",
                                backgroundColor: colors.bg,
                                color: colors.text,
                                fontSize: "0.7rem",
                                fontWeight: 600,
                                border: `1px solid ${colors.text}33`,
                              }}
                            >
                              <span
                                style={{
                                  width: "0.375rem",
                                  height: "0.375rem",
                                  borderRadius: "50%",
                                  backgroundColor: colors.dot,
                                }}
                              ></span>
                              {item.status}
                            </span>
                          </td>
                          <td
                            style={{
                              padding: "1rem 1rem",
                              textAlign: "right",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "flex-end",
                              gap: "0.375rem",
                            }}
                          >
                            <button
                              style={{
                                padding: "0.375rem",
                                borderRadius: "calc(var(--radius) * 1.2)",
                                border: "none",
                                backgroundColor: "transparent",
                                cursor: "pointer",
                                color: `hsl(var(--muted-foreground))`,
                                transition: "all 0.15s ease",
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = `hsl(var(--muted))`;
                                e.currentTarget.style.color = `hsl(var(--foreground))`;
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = "transparent";
                                e.currentTarget.style.color = `hsl(var(--muted-foreground))`;
                              }}
                            >
                              <Bookmark style={{ width: "1rem", height: "1rem" }} />
                            </button>
                            <button
                              style={{
                                padding: "0.375rem",
                                borderRadius: "calc(var(--radius) * 1.2)",
                                border: "none",
                                backgroundColor: "transparent",
                                cursor: "pointer",
                                color: `hsl(var(--muted-foreground))`,
                                transition: "all 0.15s ease",
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = `hsl(var(--muted))`;
                                e.currentTarget.style.color = `hsl(var(--foreground))`;
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = "transparent";
                                e.currentTarget.style.color = `hsl(var(--muted-foreground))`;
                              }}
                            >
                              <MoreVertical style={{ width: "1rem", height: "1rem" }} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={8}
                        style={{
                          padding: "2rem",
                          textAlign: "center",
                          color: `hsl(var(--muted-foreground))`,
                        }}
                      >
                        No data found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer */}
            <div
              style={{
                paddingLeft: "1.25rem",
                paddingRight: "1.25rem",
                paddingTop: "0.875rem",
                paddingBottom: "0.875rem",
                backgroundColor: `hsl(var(--muted) / 0.8)`,
                borderTop: `1px solid hsl(var(--border))`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "0.75rem",
              }}
            >
              <span style={{ color: `hsl(var(--muted-foreground))` }}>
                Showing{" "}
                <strong style={{ color: `hsl(var(--foreground))`, fontWeight: 600 }}>1–6</strong> of{" "}
                <strong style={{ color: `hsl(var(--foreground))`, fontWeight: 600 }}>1,420</strong>{" "}
                items
              </span>
            </div>
          </div>

          {/* Right: Staging & Replenishment Sidebar */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {/* Staging Queue Card */}
            <Panel>
              <div
                style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingBottom: "0.75rem",
                    borderBottom: `1px solid hsl(var(--border))`,
                  }}
                >
                  <div>
                    <h3
                      style={{
                        fontSize: "0.875rem",
                        fontWeight: 700,
                        color: `hsl(var(--foreground))`,
                      }}
                    >
                      Staging Queue & Dispatch
                    </h3>
                    <p
                      style={{
                        fontSize: "0.7rem",
                        color: `hsl(var(--muted-foreground))`,
                        marginTop: "0.125rem",
                      }}
                    >
                      Items reserved for active work orders
                    </p>
                  </div>
                  <span
                    style={{
                      paddingLeft: "0.5rem",
                      paddingRight: "0.5rem",
                      paddingTop: "0.25rem",
                      paddingBottom: "0.25rem",
                      borderRadius: "9999px",
                      backgroundColor: `hsl(var(--muted))`,
                      color: `hsl(var(--foreground))`,
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      fontFamily: "monospace",
                    }}
                  >
                    3 Ready
                  </span>
                </div>

                {/* Staging Item 1 */}
                <div
                  style={{
                    borderRadius: "calc(var(--radius) * 1.75)",
                    border: `1px solid hsl(var(--border))`,
                    backgroundColor: `hsl(var(--muted) / 0.5)`,
                    padding: "0.875rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.75rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <Pill tone="danger">Bark Emergency</Pill>
                      <div
                        style={{
                          fontSize: "0.875rem",
                          fontWeight: 700,
                          color: `hsl(var(--foreground))`,
                          marginTop: "0.25rem",
                          fontFamily: "monospace",
                        }}
                      >
                        #BK-8842
                      </div>
                      <div
                        style={{
                          fontSize: "0.75rem",
                          color: `hsl(var(--muted-foreground))`,
                          marginTop: "0.25rem",
                          display: "flex",
                          alignItems: "center",
                          gap: "0.375rem",
                        }}
                      >
                        Marcus Sterling • Van #04
                      </div>
                    </div>
                    <Pill tone="success">Picked & Verified</Pill>
                  </div>

                  <div
                    style={{
                      backgroundColor: `hsl(var(--card))`,
                      borderRadius: "calc(var(--radius) * 1.2)",
                      border: `1px solid hsl(var(--border))`,
                      padding: "0.625rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.375rem",
                    }}
                  >
                    {[
                      { name: '3/4" PEX-A Flexible Tubing', qty: "2 coils" },
                      { name: "SharkBite Ball Valve", qty: "4 units" },
                      { name: "High-Density Thread Tape", qty: "2 rolls" },
                    ].map((item) => (
                      <div
                        key={item.name}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          fontSize: "0.75rem",
                          color: `hsl(var(--foreground))`,
                        }}
                      >
                        <span>{item.name}</span>
                        <span
                          style={{
                            fontWeight: 600,
                            fontFamily: "monospace",
                            color: `hsl(var(--foreground))`,
                          }}
                        >
                          {item.qty}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    style={{
                      width: "100%",
                      paddingTop: "0.5rem",
                      paddingBottom: "0.5rem",
                      borderRadius: "calc(var(--radius) * 1.2)",
                      backgroundColor: `hsl(var(--primary))`,
                      color: `hsl(var(--primary-foreground))`,
                      border: "none",
                      fontWeight: 600,
                      fontSize: "0.75rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.375rem",
                      transition: "opacity 0.15s ease",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                    onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                  >
                    <CheckCircle style={{ width: "1rem", height: "1rem" }} />
                    Confirm Load to Van #04
                  </button>
                </div>

                {/* Staging Item 2 */}
                <div
                  style={{
                    borderRadius: "calc(var(--radius) * 1.2)",
                    border: `1px solid hsl(var(--border))`,
                    padding: "0.75rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                    cursor: "pointer",
                    transition: "background-color 0.15s ease",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.4)`)
                  }
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: "0.75rem",
                          color: `hsl(var(--foreground))`,
                        }}
                      >
                        Skyline Tower Panel Upgrade
                      </div>
                      <div
                        style={{
                          fontSize: "0.7rem",
                          color: `hsl(var(--muted-foreground))`,
                          marginTop: "0.25rem",
                        }}
                      >
                        Carlos Mendez • Van #02
                      </div>
                    </div>
                    <span
                      style={{
                        paddingLeft: "0.5rem",
                        paddingRight: "0.5rem",
                        paddingTop: "0.125rem",
                        paddingBottom: "0.125rem",
                        borderRadius: "0.25rem",
                        backgroundColor: `hsl(var(--muted))`,
                        color: `hsl(var(--muted-foreground))`,
                        fontSize: "0.7rem",
                        fontFamily: "monospace",
                        fontWeight: 500,
                      }}
                    >
                      6 items staged
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: "0.75rem",
                      paddingTop: "0.25rem",
                      borderTop: `1px solid hsl(var(--border))`,
                    }}
                  >
                    <span style={{ color: `hsl(var(--muted-foreground))` }}>
                      Depot Bay 4 Electrical Bin
                    </span>
                    <a
                      href="#"
                      style={{
                        color: `hsl(var(--brand))`,
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      View Stage Slip →
                    </a>
                  </div>
                </div>
              </div>
            </Panel>

            {/* Van Restock Card */}
            <Panel>
              <div
                style={{
                  padding: "1rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.875rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingBottom: "0.75rem",
                    borderBottom: `1px solid hsl(var(--border))`,
                  }}
                >
                  <div>
                    <h3
                      style={{
                        fontSize: "0.875rem",
                        fontWeight: 700,
                        color: `hsl(var(--foreground))`,
                      }}
                    >
                      Van Restock & Auto-PO Triggers
                    </h3>
                    <p
                      style={{
                        fontSize: "0.7rem",
                        color: `hsl(var(--muted-foreground))`,
                        marginTop: "0.125rem",
                      }}
                    >
                      Minimum mobile reserve threshold alerts
                    </p>
                  </div>
                  <span
                    style={{
                      paddingLeft: "0.5rem",
                      paddingRight: "0.5rem",
                      paddingTop: "0.25rem",
                      paddingBottom: "0.25rem",
                      borderRadius: "9999px",
                      backgroundColor: `hsl(var(--warning) / 0.1)`,
                      color: `hsl(var(--warning))`,
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      fontFamily: "monospace",
                    }}
                  >
                    1 Pending
                  </span>
                </div>

                <div
                  style={{
                    borderRadius: "calc(var(--radius) * 1.2)",
                    border: `1px solid hsl(var(--warning))33`,
                    backgroundColor: `hsl(var(--warning) / 0.05)`,
                    padding: "0.75rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.75rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: "0.75rem",
                        color: `hsl(var(--foreground))`,
                      }}
                    >
                      Van #04 (Marcus Sterling)
                    </span>
                    <span
                      style={{
                        fontSize: "0.7rem",
                        color: `hsl(var(--muted-foreground))`,
                        fontFamily: "monospace",
                      }}
                    >
                      10m ago
                    </span>
                  </div>

                  <div
                    style={{
                      backgroundColor: `hsl(var(--card))`,
                      borderRadius: "calc(var(--radius) * 1.2)",
                      padding: "0.625rem",
                      border: `1px solid hsl(var(--warning))33`,
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.375rem",
                    }}
                  >
                    {[
                      { name: '10x 1/2" Copper Press Couplings', bin: "Bin 04-A" },
                      { name: "1x Oatey Soldering Flux Paste", bin: "Bin 04-F" },
                    ].map((item) => (
                      <div
                        key={item.name}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          fontSize: "0.75rem",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                          <span
                            style={{
                              width: "0.375rem",
                              height: "0.375rem",
                              borderRadius: "50%",
                              backgroundColor: `hsl(var(--warning))`,
                            }}
                          ></span>
                          <span style={{ color: `hsl(var(--foreground))` }}>{item.name}</span>
                        </div>
                        <span
                          style={{
                            fontFamily: "monospace",
                            color: `hsl(var(--muted-foreground))`,
                            fontSize: "0.7rem",
                          }}
                        >
                          {item.bin}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      style={{
                        flex: 1,
                        paddingTop: "0.375rem",
                        paddingBottom: "0.375rem",
                        borderRadius: "calc(var(--radius) * 1.2)",
                        backgroundColor: `hsl(var(--primary))`,
                        color: `hsl(var(--primary-foreground))`,
                        border: "none",
                        fontWeight: 600,
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.25rem",
                        transition: "opacity 0.15s ease",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                    >
                      <CheckCircle style={{ width: "0.875rem", height: "0.875rem" }} />
                      Approve & Bin Pick
                    </button>
                    <button
                      style={{
                        paddingTop: "0.375rem",
                        paddingBottom: "0.375rem",
                        paddingLeft: "0.75rem",
                        paddingRight: "0.75rem",
                        borderRadius: "calc(var(--radius) * 1.2)",
                        backgroundColor: `hsl(var(--card))`,
                        color: `hsl(var(--muted-foreground))`,
                        border: `1px solid hsl(var(--border))`,
                        fontWeight: 600,
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = `hsl(var(--muted))`;
                        e.currentTarget.style.color = `hsl(var(--foreground))`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = `hsl(var(--card))`;
                        e.currentTarget.style.color = `hsl(var(--muted-foreground))`;
                      }}
                    >
                      Defer
                    </button>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </div>

      {/* Add Material Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Material">
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {/* Name */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <label
              style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
            >
              Material Name
            </label>
            <input
              type="text"
              placeholder='e.g., 3/4" PEX-A Flexible Tubing 100ft'
              value={formData.name}
              onChange={(e) => handleInputChange("name", e.target.value)}
              style={{
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                border: `1px solid hsl(var(--border))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Description */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <label
              style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
            >
              Description
            </label>
            <textarea
              placeholder="Additional details about the material"
              value={formData.description}
              onChange={(e) => handleInputChange("description", e.target.value)}
              style={{
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                border: `1px solid hsl(var(--border))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
                fontFamily: "inherit",
                minHeight: "80px",
                resize: "vertical",
              }}
            />
          </div>

          {/* Grid: SKU and Category */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              <label
                style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
              >
                SKU
              </label>
              <input
                type="text"
                placeholder="e.g., PLM-PEX-075"
                value={formData.sku}
                onChange={(e) => handleInputChange("sku", e.target.value)}
                style={{
                  paddingLeft: "0.75rem",
                  paddingRight: "0.75rem",
                  paddingTop: "0.5rem",
                  paddingBottom: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  border: `1px solid hsl(var(--border))`,
                  fontSize: "0.875rem",
                  color: `hsl(var(--foreground))`,
                  fontFamily: "inherit",
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              <label
                style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
              >
                Category
              </label>
              <input
                type="text"
                placeholder="e.g., Plumbing"
                value={formData.category}
                onChange={(e) => handleInputChange("category", e.target.value)}
                style={{
                  paddingLeft: "0.75rem",
                  paddingRight: "0.75rem",
                  paddingTop: "0.5rem",
                  paddingBottom: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  border: `1px solid hsl(var(--border))`,
                  fontSize: "0.875rem",
                  color: `hsl(var(--foreground))`,
                  fontFamily: "inherit",
                }}
              />
            </div>
          </div>

          {/* Grid: Quantity and Reorder Level */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              <label
                style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
              >
                Quantity in Stock
              </label>
              <input
                type="number"
                placeholder="0"
                value={formData.quantityInStock}
                onChange={(e) => handleInputChange("quantityInStock", e.target.value)}
                style={{
                  paddingLeft: "0.75rem",
                  paddingRight: "0.75rem",
                  paddingTop: "0.5rem",
                  paddingBottom: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  border: `1px solid hsl(var(--border))`,
                  fontSize: "0.875rem",
                  color: `hsl(var(--foreground))`,
                  fontFamily: "inherit",
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              <label
                style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
              >
                Reorder Level
              </label>
              <input
                type="number"
                placeholder="0"
                value={formData.reorderLevel}
                onChange={(e) => handleInputChange("reorderLevel", e.target.value)}
                style={{
                  paddingLeft: "0.75rem",
                  paddingRight: "0.75rem",
                  paddingTop: "0.5rem",
                  paddingBottom: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  border: `1px solid hsl(var(--border))`,
                  fontSize: "0.875rem",
                  color: `hsl(var(--foreground))`,
                  fontFamily: "inherit",
                }}
              />
            </div>
          </div>

          {/* Grid: Unit Cost and Unit */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              <label
                style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
              >
                Unit Cost ($)
              </label>
              <input
                type="number"
                placeholder="0.00"
                value={formData.unitCost}
                onChange={(e) => handleInputChange("unitCost", e.target.value)}
                step="0.01"
                style={{
                  paddingLeft: "0.75rem",
                  paddingRight: "0.75rem",
                  paddingTop: "0.5rem",
                  paddingBottom: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  border: `1px solid hsl(var(--border))`,
                  fontSize: "0.875rem",
                  color: `hsl(var(--foreground))`,
                  fontFamily: "inherit",
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              <label
                style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
              >
                Unit (coils, units, rolls, etc.)
              </label>
              <input
                type="text"
                placeholder="e.g., coils"
                value={formData.unit}
                onChange={(e) => handleInputChange("unit", e.target.value)}
                style={{
                  paddingLeft: "0.75rem",
                  paddingRight: "0.75rem",
                  paddingTop: "0.5rem",
                  paddingBottom: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  border: `1px solid hsl(var(--border))`,
                  fontSize: "0.875rem",
                  color: `hsl(var(--foreground))`,
                  fontFamily: "inherit",
                }}
              />
            </div>
          </div>

          {/* Location */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <label
              style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
            >
              Location
            </label>
            <input
              type="text"
              placeholder="e.g., Central Hub Bay 22"
              value={formData.location}
              onChange={(e) => handleInputChange("location", e.target.value)}
              style={{
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                border: `1px solid hsl(var(--border))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Supplier */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <label
              style={{ fontSize: "0.875rem", fontWeight: 600, color: `hsl(var(--foreground))` }}
            >
              Supplier
            </label>
            <input
              type="text"
              placeholder="e.g., Supplier Name"
              value={formData.supplier}
              onChange={(e) => handleInputChange("supplier", e.target.value)}
              style={{
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                border: `1px solid hsl(var(--border))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
            <button
              onClick={() => setIsModalOpen(false)}
              style={{
                flex: 1,
                paddingLeft: "1rem",
                paddingRight: "1rem",
                paddingTop: "0.625rem",
                paddingBottom: "0.625rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--card))`,
                color: `hsl(var(--foreground))`,
                border: `1px solid hsl(var(--border))`,
                fontSize: "0.875rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = `hsl(var(--muted))`)}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = `hsl(var(--card))`)}
            >
              Cancel
            </button>
            <button
              onClick={handleAddMaterial}
              style={{
                flex: 1,
                paddingLeft: "1rem",
                paddingRight: "1rem",
                paddingTop: "0.625rem",
                paddingBottom: "0.625rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                fontSize: "0.875rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "opacity 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              Add Material
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
