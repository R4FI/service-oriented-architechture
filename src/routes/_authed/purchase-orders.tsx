import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash2, Truck } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Modal } from "@/components/app/Modal";
import { Panel, Pill, Segmented, type Tone } from "@/components/app/ui";
import {
  Banner,
  Button,
  DetailList,
  Drawer,
  EmptyState,
  Field,
  FormRow,
  Input,
  LoadingState,
  PageBody,
  Pager,
  RowButton,
  SectionHeader,
  Select,
  StatCard,
  StatGrid,
  SubHeading,
  Table,
  Td,
  Th,
  Toolbar,
} from "@/components/app/kit";
import { pagerProps, useAction, useApiQuery } from "@/components/app/kitHooks";
import { api } from "@/lib/api";
import { requireRole } from "@/lib/authGuards";
import { formatDate, formatDateTime, formatMoney, humanize, toDateInput } from "@/lib/format";
import {
  DATE_RANGES,
  STATUS_FILTERS,
  createPurchaseOrder,
  getPurchaseOrder,
  listPurchaseOrders,
  nextAction,
  receivePurchaseOrder,
  updatePurchaseOrderStatus,
  type DateRange,
  type PurchaseOrderDetail,
  type PurchaseOrderStatus,
  type StatusFilter,
} from "@/lib/purchaseOrders";

export const Route = createFileRoute("/_authed/purchase-orders")({
  beforeLoad: requireRole("ADMIN"),
  head: () => ({ meta: [{ title: "Purchase Orders — Structura" }] }),
  component: PurchaseOrders,
});

const PAGE_SIZE = 20;

const STATUS_TONE: Record<PurchaseOrderStatus, Tone> = {
  draft: "muted",
  submitted: "info",
  approved: "brand",
  partially_received: "warning",
  received: "success",
  invoiced: "success",
};

function StatusPill({ status }: { status: PurchaseOrderStatus }) {
  return <Pill tone={STATUS_TONE[status] ?? "muted"}>{humanize(status)}</Pill>;
}

function PurchaseOrders() {
  const [status, setStatus] = useState<StatusFilter>("All");
  const [dateRange, setDateRange] = useState<DateRange>("All Time");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const list = useApiQuery(
    (signal) => listPurchaseOrders({ status, dateRange, page, limit: PAGE_SIZE }, signal),
    [status, dateRange, page],
  );
  const orders = list.data?.purchaseOrders ?? [];
  const stats = list.data?.stats;

  const changeStatus = (value: string) => {
    setStatus(value as StatusFilter);
    setPage(1);
  };

  return (
    <>
      <PageHeader section="Operations" title="Purchase Orders" />
      <PageBody>
        <SectionHeader
          title="Purchase Orders"
          description="Order stock from suppliers and record deliveries into inventory."
          actions={
            <Button
              variant="primary"
              icon={<Plus style={{ width: "1rem", height: "1rem" }} />}
              onClick={() => setShowCreate(true)}
            >
              New purchase order
            </Button>
          }
        />

        {notice && (
          <Banner tone="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Banner>
        )}

        <StatGrid>
          <StatCard
            label="Pending orders"
            value={stats ? stats.totalPendingOrders : "—"}
            hint="Draft, submitted, approved or partially received"
          />
          <StatCard
            label="PO pipeline"
            value={stats?.totalPoPipeline ?? "—"}
            hint="Submitted, approved and partially received"
          />
          <StatCard
            label="Average lead time"
            value={stats?.averageLeadTime ?? "—"}
            hint="Creation to final receipt"
          />
        </StatGrid>

        <Toolbar>
          <div style={{ overflowX: "auto", maxWidth: "100%" }}>
            <Segmented options={[...STATUS_FILTERS]} value={status} onChange={changeStatus} />
          </div>
          <Select
            aria-label="Date range"
            value={dateRange}
            options={DATE_RANGES}
            onChange={(e) => {
              setDateRange(e.target.value as DateRange);
              setPage(1);
            }}
          />
        </Toolbar>

        {list.error && <Banner>{list.error}</Banner>}

        <Panel>
          {list.loading && !list.data ? (
            <LoadingState label="Loading purchase orders…" />
          ) : orders.length === 0 ? (
            <EmptyState title="No purchase orders">
              {status === "All" && dateRange === "All Time"
                ? "Create your first purchase order to restock inventory."
                : "Nothing matches these filters."}
            </EmptyState>
          ) : (
            <>
              <Table minWidth={860}>
                <thead>
                  <tr>
                    <Th>PO #</Th>
                    <Th>Supplier</Th>
                    <Th>Status</Th>
                    <Th align="right">Lines</Th>
                    <Th align="right">Total</Th>
                    <Th>Requested delivery</Th>
                    <Th>Created</Th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((po) => (
                    <RowButton
                      key={po.id}
                      selected={po.id === selectedId}
                      onClick={() => setSelectedId(po.id)}
                    >
                      <Td mono>{po.id}</Td>
                      <Td>
                        <div style={{ fontWeight: 500 }}>{po.supplierName || po.supplierId}</div>
                        {po.supplierName && (
                          <div
                            style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}
                          >
                            {po.supplierId}
                          </div>
                        )}
                      </Td>
                      <Td>
                        <StatusPill status={po.status} />
                      </Td>
                      <Td align="right">{po.lineItems}</Td>
                      <Td align="right">{formatMoney(po.totalAmount)}</Td>
                      <Td>{formatDate(po.requestedDeliveryDate)}</Td>
                      <Td muted>{formatDate(po.createdAt)}</Td>
                    </RowButton>
                  ))}
                </tbody>
              </Table>
              <Pager {...pagerProps(list.data?.pagination)} onPage={setPage} />
            </>
          )}
        </Panel>
      </PageBody>

      {selectedId && (
        <PurchaseOrderDrawer
          orderId={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={list.reload}
        />
      )}

      {showCreate && (
        <CreatePurchaseOrderModal
          onClose={() => setShowCreate(false)}
          onCreated={(id) => {
            setShowCreate(false);
            setNotice(`PO ${id} created as draft.`);
            list.reload();
            setSelectedId(id);
          }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Detail drawer                                                                               */
/* ------------------------------------------------------------------------------------------ */

function PurchaseOrderDrawer({
  orderId,
  onClose,
  onChanged,
}: {
  orderId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const detail = useApiQuery((signal) => getPurchaseOrder(orderId, signal), [orderId]);
  const po = detail.data;
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [showReceive, setShowReceive] = useState(false);

  const action = po ? nextAction(po.status) : null;

  const statusChange = useAction(async (status: "submitted" | "approved" | "invoiced") => {
    const result = await updatePurchaseOrderStatus(orderId, status, note);
    setNote("");
    setMessage(`Status changed to ${humanize(result.status)}.`);
    detail.reload();
    onChanged();
  });

  const afterReceipt = (newStatus: PurchaseOrderStatus) => {
    setShowReceive(false);
    setMessage(`Delivery recorded. Order is now ${humanize(newStatus).toLowerCase()}.`);
    detail.reload();
    onChanged();
  };

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        width={640}
        title={<span style={{ fontFamily: "ui-monospace, monospace" }}>{orderId}</span>}
        subtitle={po ? <StatusPill status={po.status} /> : null}
        footer={
          po && action ? (
            action.kind === "status" ? (
              <>
                <Input
                  aria-label="Note (optional)"
                  placeholder="Note (optional)"
                  value={note}
                  maxLength={500}
                  onChange={(e) => setNote(e.target.value)}
                  style={{ flex: 1, minWidth: "12rem" }}
                />
                <Button
                  variant="primary"
                  busy={statusChange.busy}
                  onClick={() => void statusChange.run(action.status)}
                >
                  {action.label}
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                icon={<Truck style={{ width: "1rem", height: "1rem" }} />}
                onClick={() => setShowReceive(true)}
              >
                {action.label}
              </Button>
            )
          ) : undefined
        }
      >
        {detail.error && <Banner>{detail.error}</Banner>}
        {statusChange.error && (
          <div style={{ marginBottom: "1rem" }}>
            <Banner onDismiss={() => statusChange.setError(null)}>{statusChange.error}</Banner>
          </div>
        )}
        {message && (
          <div style={{ marginBottom: "1rem" }}>
            <Banner tone="success" onDismiss={() => setMessage(null)}>
              {message}
            </Banner>
          </div>
        )}

        {!po ? (
          detail.loading ? (
            <LoadingState label="Loading order…" />
          ) : null
        ) : (
          <PurchaseOrderBody po={po} />
        )}
      </Drawer>

      {showReceive && po && (
        <ReceiveModal po={po} onClose={() => setShowReceive(false)} onReceived={afterReceipt} />
      )}
    </>
  );
}

function PurchaseOrderBody({ po }: { po: PurchaseOrderDetail }) {
  return (
    <>
      <DetailList
        items={[
          ["Supplier", po.supplierName || po.supplierId],
          ["Supplier ID", po.supplierId],
          ["Contact", po.supplierContact || "—"],
          ["Requested delivery", formatDate(po.requestedDeliveryDate)],
          ["Received", po.receivedAt ? formatDateTime(po.receivedAt) : "—"],
          ["Total", formatMoney(po.totalAmount)],
        ]}
      />

      <SubHeading>Lines</SubHeading>
      <div
        style={{
          border: "1px solid hsl(var(--border))",
          borderRadius: "0.5rem",
          overflow: "hidden",
        }}
      >
        <Table minWidth={520}>
          <thead>
            <tr>
              <Th>Item</Th>
              <Th align="right">Qty</Th>
              <Th align="right">Unit price</Th>
              <Th align="right">Total</Th>
              <Th align="right">Received</Th>
              <Th align="right">Accepted</Th>
            </tr>
          </thead>
          <tbody>
            {po.lines.map((line) => {
              const done = line.quantityAccepted >= line.quantity;
              return (
                <tr key={line.id}>
                  <Td>
                    <div style={{ fontWeight: 500 }}>{line.itemName}</div>
                    <div
                      style={{
                        fontSize: "0.75rem",
                        color: done ? "hsl(var(--success))" : "hsl(var(--muted-foreground))",
                      }}
                    >
                      {line.quantityAccepted}/{line.quantity} accepted
                    </div>
                  </Td>
                  <Td align="right">{line.quantity}</Td>
                  <Td align="right">{formatMoney(line.unitPrice)}</Td>
                  <Td align="right">{formatMoney(line.lineTotal)}</Td>
                  <Td align="right">{line.quantityReceived}</Td>
                  <Td align="right">{line.quantityAccepted}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </div>

      <SubHeading>History</SubHeading>
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {[...po.history].reverse().map((h, i) => (
          <li
            key={`${h.status}-${h.timestamp}-${i}`}
            style={{
              display: "flex",
              gap: "0.75rem",
              padding: "0.5rem 0",
              borderBottom: "1px solid hsl(var(--border))",
              fontSize: "0.875rem",
            }}
          >
            <span
              aria-hidden
              style={{
                width: "0.5rem",
                height: "0.5rem",
                borderRadius: "9999px",
                marginTop: "0.375rem",
                flexShrink: 0,
                backgroundColor:
                  i === 0 ? "hsl(var(--primary))" : "hsl(var(--muted-foreground) / 0.4)",
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 500 }}>{humanize(h.status)}</div>
              <div style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
                {formatDateTime(h.timestamp)}
                {h.actor ? ` · ${h.actor}` : ""}
              </div>
              {h.note && <div style={{ marginTop: "0.25rem" }}>{h.note}</div>}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Create                                                                                      */
/* ------------------------------------------------------------------------------------------ */

interface MaterialOption {
  id: number;
  name: string;
  sku: string;
}

interface LineDraft {
  key: number;
  itemId: string;
  quantity: string;
  unitPrice: string;
}

let lineKey = 0;
const newLine = (): LineDraft => ({ key: ++lineKey, itemId: "", quantity: "1", unitPrice: "" });

function CreatePurchaseOrderModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const materials = useApiQuery(
    (signal) =>
      api<{ items: MaterialOption[] }>("/material", {
        query: { limit: 200, sortBy: "SKU" },
        signal,
      }),
    [],
  );
  const items = materials.data?.items ?? [];

  const [supplierId, setSupplierId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierContact, setSupplierContact] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toDateInput(d);
  });
  const [lines, setLines] = useState<LineDraft[]>(() => [newLine()]);
  const [formError, setFormError] = useState<string | null>(null);

  const total = useMemo(
    () =>
      lines.reduce((sum, l) => {
        const q = Number(l.quantity);
        const p = Number(l.unitPrice);
        return Number.isFinite(q) && Number.isFinite(p) ? sum + q * p : sum;
      }, 0),
    [lines],
  );

  const updateLine = (key: number, patch: Partial<LineDraft>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const create = useAction(async () => {
    const created = await createPurchaseOrder({
      supplierId,
      supplierName,
      supplierContact,
      requestedDeliveryDate: `${deliveryDate}T00:00:00Z`,
      lines: lines.map((l) => ({
        itemId: Number(l.itemId),
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
      })),
    });
    onCreated(created.id);
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!supplierId.trim()) return setFormError("Supplier ID is required.");
    if (!deliveryDate) return setFormError("Requested delivery date is required.");
    if (lines.length === 0) return setFormError("Add at least one line.");
    for (const [i, l] of lines.entries()) {
      if (!l.itemId) return setFormError(`Line ${i + 1}: choose an item.`);
      if (!(Number(l.quantity) > 0)) return setFormError(`Line ${i + 1}: quantity must be > 0.`);
      if (l.unitPrice === "" || !(Number(l.unitPrice) >= 0)) {
        return setFormError(`Line ${i + 1}: unit price must be 0 or more.`);
      }
    }
    void create.run();
  };

  const error = formError ?? create.error;

  return (
    <Modal isOpen onClose={onClose} title="New purchase order" width={760}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <FormRow>
          <Field label="Supplier ID" htmlFor="po-supplier-id" required>
            <Input
              id="po-supplier-id"
              value={supplierId}
              maxLength={100}
              placeholder="sup-444"
              onChange={(e) => setSupplierId(e.target.value)}
            />
          </Field>
          <Field label="Supplier name" htmlFor="po-supplier-name">
            <Input
              id="po-supplier-name"
              value={supplierName}
              placeholder="Ferguson Supply"
              onChange={(e) => setSupplierName(e.target.value)}
            />
          </Field>
        </FormRow>
        <FormRow>
          <Field label="Supplier contact" htmlFor="po-supplier-contact">
            <Input
              id="po-supplier-contact"
              value={supplierContact}
              placeholder="orders@supplier.com"
              onChange={(e) => setSupplierContact(e.target.value)}
            />
          </Field>
          <Field label="Requested delivery" htmlFor="po-delivery" required>
            <Input
              id="po-delivery"
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
            />
          </Field>
        </FormRow>

        <SubHeading
          action={
            <Button
              size="sm"
              icon={<Plus style={{ width: "0.875rem", height: "0.875rem" }} />}
              onClick={() => setLines((ls) => [...ls, newLine()])}
              disabled={lines.length >= 200}
            >
              Add line
            </Button>
          }
        >
          Lines
        </SubHeading>

        {materials.error && <Banner>Could not load inventory items: {materials.error}</Banner>}

        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) 6rem 7rem 7rem 2rem",
              gap: "0.5rem",
              fontSize: "0.75rem",
              color: "hsl(var(--muted-foreground))",
            }}
          >
            <span>Item</span>
            <span>Quantity</span>
            <span>Unit price</span>
            <span style={{ textAlign: "right" }}>Line total</span>
            <span />
          </div>
          {lines.map((l, i) => {
            const lineTotal = Number(l.quantity) * Number(l.unitPrice);
            return (
              <div
                key={l.key}
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) 6rem 7rem 7rem 2rem",
                  gap: "0.5rem",
                  alignItems: "center",
                }}
              >
                <Select
                  aria-label={`Line ${i + 1} item`}
                  value={l.itemId}
                  style={{ width: "100%" }}
                  onChange={(e) => updateLine(l.key, { itemId: e.target.value })}
                  options={[
                    {
                      value: "",
                      label: materials.loading ? "Loading items…" : "Select an item",
                    },
                    ...items.map((m) => ({ value: String(m.id), label: `${m.sku} · ${m.name}` })),
                  ]}
                />
                <Input
                  aria-label={`Line ${i + 1} quantity`}
                  type="number"
                  min={0}
                  step="any"
                  value={l.quantity}
                  onChange={(e) => updateLine(l.key, { quantity: e.target.value })}
                />
                <Input
                  aria-label={`Line ${i + 1} unit price`}
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="0.00"
                  value={l.unitPrice}
                  onChange={(e) => updateLine(l.key, { unitPrice: e.target.value })}
                />
                <span
                  style={{
                    textAlign: "right",
                    fontSize: "0.875rem",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {Number.isFinite(lineTotal) ? formatMoney(lineTotal) : "—"}
                </span>
                <button
                  type="button"
                  aria-label={`Remove line ${i + 1}`}
                  disabled={lines.length === 1}
                  onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                  style={{
                    background: "none",
                    border: "none",
                    padding: "0.25rem",
                    color: "hsl(var(--muted-foreground))",
                    cursor: lines.length === 1 ? "not-allowed" : "pointer",
                    opacity: lines.length === 1 ? 0.4 : 1,
                  }}
                >
                  <Trash2 style={{ width: "1rem", height: "1rem" }} />
                </button>
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "0.5rem",
            fontSize: "0.875rem",
            paddingTop: "0.5rem",
            borderTop: "1px solid hsl(var(--border))",
          }}
        >
          <span style={{ color: "hsl(var(--muted-foreground))" }}>Order total</span>
          <strong style={{ fontVariantNumeric: "tabular-nums" }}>{formatMoney(total)}</strong>
        </div>

        {error && <Banner>{error}</Banner>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={create.busy}>
            Create draft
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Receive                                                                                     */
/* ------------------------------------------------------------------------------------------ */

interface ReceiveDraft {
  itemId: number;
  itemName: string;
  outstanding: number;
  received: string;
  accepted: string;
  notes: string;
}

function ReceiveModal({
  po,
  onClose,
  onReceived,
}: {
  po: PurchaseOrderDetail;
  onClose: () => void;
  onReceived: (status: PurchaseOrderStatus) => void;
}) {
  const [rows, setRows] = useState<ReceiveDraft[]>(() =>
    po.lines.map((l) => {
      const outstanding = Math.max(0, l.quantity - l.quantityAccepted);
      return {
        itemId: l.itemId,
        itemName: l.itemName,
        outstanding,
        received: String(outstanding),
        accepted: String(outstanding),
        notes: "",
      };
    }),
  );
  const [receiverName, setReceiverName] = useState("");

  const update = (itemId: number, patch: Partial<ReceiveDraft>) =>
    setRows((rs) => rs.map((r) => (r.itemId === itemId ? { ...r, ...patch } : r)));

  const receive = useAction(async () => {
    const result = await receivePurchaseOrder(
      po.id,
      rows.map((r) => ({
        itemId: r.itemId,
        quantityReceived: Number(r.received) || 0,
        quantityAccepted: Number(r.accepted) || 0,
        notes: r.notes,
      })),
      receiverName,
    );
    onReceived(result.status);
  });

  return (
    <Modal isOpen onClose={onClose} title={`Receive delivery · ${po.id}`} width={760}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void receive.run();
        }}
        style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" }}>
          Accepted quantities are added to on-hand stock. Lines with 0 received are skipped.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {rows.map((r) => {
            const invalid = Number(r.accepted) > Number(r.received);
            return (
              <div
                key={r.itemId}
                style={{
                  padding: "0.75rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.5rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                  <strong style={{ fontSize: "0.875rem" }}>{r.itemName}</strong>
                  <span style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
                    {r.outstanding} outstanding
                  </span>
                </div>
                <FormRow>
                  <Field label="Received" htmlFor={`rcv-${r.itemId}`}>
                    <Input
                      id={`rcv-${r.itemId}`}
                      type="number"
                      min={0}
                      step="any"
                      value={r.received}
                      onChange={(e) => update(r.itemId, { received: e.target.value })}
                    />
                  </Field>
                  <Field
                    label="Accepted"
                    htmlFor={`acc-${r.itemId}`}
                    error={invalid ? "Can't exceed received" : null}
                  >
                    <Input
                      id={`acc-${r.itemId}`}
                      type="number"
                      min={0}
                      step="any"
                      value={r.accepted}
                      onChange={(e) => update(r.itemId, { accepted: e.target.value })}
                    />
                  </Field>
                  <Field label="Notes" htmlFor={`note-${r.itemId}`}>
                    <Input
                      id={`note-${r.itemId}`}
                      value={r.notes}
                      placeholder="e.g. 2 damaged"
                      onChange={(e) => update(r.itemId, { notes: e.target.value })}
                    />
                  </Field>
                </FormRow>
              </div>
            );
          })}
        </div>

        <Field label="Received by" htmlFor="rcv-name">
          <Input
            id="rcv-name"
            value={receiverName}
            placeholder="Name of the person receiving"
            onChange={(e) => setReceiverName(e.target.value)}
          />
        </Field>

        {receive.error && <Banner>{receive.error}</Banner>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={receive.busy}>
            Record delivery
          </Button>
        </div>
      </form>
    </Modal>
  );
}
