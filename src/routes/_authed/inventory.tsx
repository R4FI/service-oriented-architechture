import { useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowRightLeft, PackagePlus, Plus } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Modal } from "@/components/app/Modal";
import { Panel, Pill, Segmented } from "@/components/app/ui";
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
  SearchInput,
  SectionHeader,
  Select,
  StatCard,
  StatGrid,
  SubHeading,
  Table,
  Td,
  TextArea,
  Th,
  Toolbar,
} from "@/components/app/kit";
import { pagerProps, useAction, useApiQuery, useDebounced } from "@/components/app/kitHooks";
import { NewRequestModal } from "@/components/app/requests";
import { useApiHeaders } from "@/hooks/useApiHeaders";
import { ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { qty as qtyOf } from "@/lib/inventoryRequests";
import { listProjectsForPicker } from "@/lib/tasks";
import {
  SORT_OPTIONS,
  STOCK_LEVELS,
  createMaterial,
  getMaterial,
  listMaterial,
  transferMaterial,
  type CreateMaterialInput,
  type MaterialItem,
  type SortBy,
  type StockLevel,
  type TransferInput,
} from "@/lib/material";

export const Route = createFileRoute("/_authed/inventory")({
  head: () => ({ meta: [{ title: "Inventory — Structura" }] }),
  component: Inventory,
});

const PAGE_SIZE = 25;

/** What the transfer dialog needs to know about the item being moved. */
type TransferTarget = Pick<MaterialItem, "id" | "name" | "location" | "available">;

function Inventory() {
  const { isAdmin } = useApiHeaders();

  const [stockLevel, setStockLevel] = useState<StockLevel>("All");
  const [search, setSearch] = useState("");
  const [depot, setDepot] = useState("All");
  const [category, setCategory] = useState("All");
  const [sortBy, setSortBy] = useState<SortBy>("Most Critical");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailVersion, setDetailVersion] = useState(0);
  const [transferTarget, setTransferTarget] = useState<TransferTarget | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [requestItemId, setRequestItemId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const list = useApiQuery(
    (signal) =>
      listMaterial(
        { stockLevel, search: debouncedSearch, depot, category, sortBy, page, limit: PAGE_SIZE },
        signal,
      ),
    [stockLevel, debouncedSearch, depot, category, sortBy, page],
  );

  // Depot/category options come from every item seen so far, so narrowing by one depot doesn't
  // make the others disappear from the dropdown.
  const seen = useRef({ depots: new Set<string>(), categories: new Set<string>() });
  const { depotOptions, categoryOptions } = useMemo(() => {
    for (const item of list.data?.items ?? []) {
      seen.current.depots.add(item.depot);
      seen.current.categories.add(item.category);
    }
    const withSelected = (set: Set<string>, selected: string) => [
      "All",
      ...[...new Set([...set, selected])].filter((v) => v !== "All").sort(),
    ];
    return {
      depotOptions: withSelected(seen.current.depots, depot),
      categoryOptions: withSelected(seen.current.categories, category),
    };
  }, [list.data, depot, category]);

  // Any filter change goes back to page 1.
  const onFilter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  const stats = list.data?.stats;
  const items = list.data?.items ?? [];

  return (
    <>
      <PageHeader section="Operations" title="Inventory" />
      <PageBody>
        <SectionHeader
          title="Inventory"
          description="Stock on hand across depots. Staged stock is reserved for a job; checked-out stock is with workers. Available = on hand − staged − checked out."
          actions={
            isAdmin && (
              <Button
                variant="primary"
                icon={<Plus style={{ width: "1rem", height: "1rem" }} />}
                onClick={() => setShowAdd(true)}
              >
                Add item
              </Button>
            )
          }
        />

        {notice && (
          <Banner tone="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Banner>
        )}

        <StatGrid>
          <StatCard label="Inventory valuation" value={stats?.totalInventoryValuation ?? "—"} />
          <StatCard label="Active SKUs" value={stats?.activeSKUs ?? "—"} />
          <StatCard
            label="Reserved / allocated"
            value={stats?.reservedAllocated ?? "—"}
            hint="Staged for jobs"
          />
          <StatCard
            label="Checked out to workers"
            value={stats?.checkedOutToWorkers ?? "—"}
            hint="Issued, not yet returned"
          />
          <StatCard
            label="Low stock reorders"
            value={stats?.lowStockReorders ?? "—"}
            hint="Items not in stock"
            {...(stats && stats.lowStockReorders > 0 ? { tone: "warning" as const } : {})}
          />
          <StatCard
            label="Inbound PO pipeline"
            value={stats?.inboundPoPipeline ?? "—"}
            hint="Open purchase orders"
          />
        </StatGrid>

        <Panel>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
              padding: "0.875rem 1rem",
              borderBottom: "1px solid hsl(var(--border))",
            }}
          >
            <Segmented
              options={[...STOCK_LEVELS]}
              value={stockLevel}
              onChange={(v) => onFilter(setStockLevel)(v as StockLevel)}
            />
            <Toolbar>
              <SearchInput
                value={search}
                onChange={onFilter(setSearch)}
                placeholder="Search name or SKU…"
              />
              <Select
                aria-label="Depot"
                value={depot}
                options={depotOptions.map((d) => ({
                  value: d,
                  label: d === "All" ? "All depots" : d,
                }))}
                onChange={(e) => onFilter(setDepot)(e.target.value)}
              />
              <Select
                aria-label="Category"
                value={category}
                options={categoryOptions.map((c) => ({
                  value: c,
                  label: c === "All" ? "All categories" : c,
                }))}
                onChange={(e) => onFilter(setCategory)(e.target.value)}
              />
              <Select
                aria-label="Sort by"
                value={sortBy}
                options={SORT_OPTIONS.map((s) => ({ value: s, label: `Sort: ${s}` }))}
                onChange={(e) => onFilter(setSortBy)(e.target.value as SortBy)}
              />
            </Toolbar>
          </div>

          {list.error && (
            <div style={{ padding: "1rem" }}>
              <Banner>{list.error}</Banner>
            </div>
          )}

          {list.loading && !list.data ? (
            <LoadingState label="Loading inventory…" />
          ) : items.length === 0 && !list.error ? (
            <EmptyState title="No items match these filters">
              {isAdmin ? "Try another filter, or add a new item." : "Try another filter."}
            </EmptyState>
          ) : (
            items.length > 0 && (
              <div style={{ opacity: list.loading ? 0.6 : 1, transition: "opacity 0.15s ease" }}>
                <Table minWidth={980}>
                  <thead>
                    <tr>
                      <Th>Item</Th>
                      <Th>Category</Th>
                      <Th>Depot / location</Th>
                      <Th align="right">On hand</Th>
                      <Th align="right">Staged</Th>
                      <Th align="right">Checked out</Th>
                      <Th align="right">Available</Th>
                      <Th>Status</Th>
                      {isAdmin && <Th align="right">{""}</Th>}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <RowButton
                        key={item.id}
                        selected={selectedId === item.id}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <Td>
                          <div style={{ fontWeight: 500 }}>{item.name}</div>
                          <div
                            style={{
                              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                              fontSize: "0.75rem",
                              color: "hsl(var(--muted-foreground))",
                            }}
                          >
                            {item.sku}
                          </div>
                        </Td>
                        <Td muted>{item.category}</Td>
                        <Td>
                          <div>{item.depot}</div>
                          <div
                            style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}
                          >
                            {item.location}
                          </div>
                        </Td>
                        <Td align="right">{item.onHand}</Td>
                        <Td align="right" muted>
                          {item.staged}
                        </Td>
                        <Td align="right" muted>
                          {item.checkedOut ?? "0"}
                        </Td>
                        <Td align="right" style={{ fontWeight: 500 }}>
                          {item.available}
                        </Td>
                        <Td>
                          <Pill tone={item.statusTone}>{item.status}</Pill>
                        </Td>
                        {isAdmin && (
                          <Td align="right">
                            <Button
                              size="sm"
                              icon={
                                <ArrowRightLeft style={{ width: "0.75rem", height: "0.75rem" }} />
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                setTransferTarget(item);
                              }}
                            >
                              Transfer
                            </Button>
                          </Td>
                        )}
                      </RowButton>
                    ))}
                  </tbody>
                </Table>
              </div>
            )
          )}
          <Pager {...pagerProps(list.data?.pagination)} onPage={setPage} />
        </Panel>
      </PageBody>

      {selectedId !== null && (
        <ItemDrawer
          id={selectedId}
          version={detailVersion}
          isAdmin={isAdmin}
          onClose={() => setSelectedId(null)}
          onTransfer={setTransferTarget}
          onRequest={(id) => setRequestItemId(id)}
        />
      )}

      {transferTarget && (
        <TransferModal
          item={transferTarget}
          onClose={() => setTransferTarget(null)}
          onDone={(message) => {
            setTransferTarget(null);
            setNotice(message);
            list.reload();
            setDetailVersion((v) => v + 1);
          }}
        />
      )}

      {requestItemId !== null && (
        <NewRequestModal
          mode="worker"
          initialItemId={requestItemId}
          onClose={() => setRequestItemId(null)}
          onCreated={(r) => {
            setRequestItemId(null);
            setNotice(`Request ${r.requestId} submitted. Track it under My Requests.`);
          }}
        />
      )}

      {showAdd && (
        <AddItemModal
          onClose={() => setShowAdd(false)}
          onCreated={(message) => {
            setShowAdd(false);
            setNotice(message);
            list.reload();
          }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */

const MOVEMENT_TONE: Record<string, "success" | "info" | "warning" | "danger" | "brand"> = {
  Received: "success",
  Staged: "info",
  Issued: "brand",
  Returned: "success",
  Lost: "danger",
  Damaged: "warning",
};

const mutedText = { margin: 0, fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" };

function ItemDrawer({
  id,
  version,
  isAdmin,
  onClose,
  onTransfer,
  onRequest,
}: {
  id: number;
  /** Bumped after a transfer so the drawer refetches. */
  version: number;
  isAdmin: boolean;
  onClose: () => void;
  onTransfer: (item: TransferTarget) => void;
  /** Workers: open the request dialog with this item preselected. */
  onRequest: (itemId: number) => void;
}) {
  const detail = useApiQuery((signal) => getMaterial(id, signal), [id, version]);
  const item = detail.data;

  return (
    <Drawer
      open
      onClose={onClose}
      title={item?.name ?? "Item"}
      subtitle={
        item && (
          <span style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center" }}>
            <code>{item.sku}</code>
            <Pill tone={item.statusTone}>{item.status}</Pill>
          </span>
        )
      }
      footer={
        item &&
        (isAdmin ? (
          <Button
            variant="primary"
            icon={<ArrowRightLeft style={{ width: "0.875rem", height: "0.875rem" }} />}
            onClick={() => onTransfer(item)}
          >
            Transfer stock
          </Button>
        ) : (
          <Button
            variant="primary"
            icon={<PackagePlus style={{ width: "0.875rem", height: "0.875rem" }} />}
            onClick={() => onRequest(item.id)}
          >
            Request this item
          </Button>
        ))
      }
    >
      {detail.error && <Banner>{detail.error}</Banner>}
      {detail.loading && !item && <LoadingState />}
      {item && (
        <>
          <StatGrid min={120}>
            <StatCard label="On hand" value={item.onHand} />
            <StatCard label="Staged" value={item.staged} />
            <StatCard label="Checked out" value={item.checkedOut ?? "0"} />
            <StatCard label="Available" value={item.available} />
          </StatGrid>

          {isAdmin && item.heldBy && (
            <>
              <SubHeading>Held by workers</SubHeading>
              {item.heldBy.length === 0 ? (
                <p style={mutedText}>Nobody holds this item.</p>
              ) : (
                <Table minWidth={420}>
                  <thead>
                    <tr>
                      <Th>Worker</Th>
                      <Th align="right">Quantity</Th>
                      <Th>Request</Th>
                      <Th>Since</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.heldBy.map((h) => (
                      <tr key={h.requestId}>
                        <Td>{h.workerName}</Td>
                        <Td align="right" style={{ fontWeight: 500 }}>
                          {h.quantity}
                        </Td>
                        <Td>
                          <code>{h.requestId}</code>
                        </Td>
                        <Td muted>{formatDate(h.since)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </>
          )}

          {!isAdmin && item.heldByMe && qtyOf(item.heldByMe.quantity) > 0 && (
            <Banner tone="info">
              You hold <strong>{item.heldByMe.quantity}</strong> of this item (
              {item.heldByMe.requestIds.join(", ")}).
            </Banner>
          )}

          <SubHeading>Details</SubHeading>
          <DetailList
            items={[
              ["Category", item.category],
              ["Depot", item.depot],
              ["Location", item.location],
              ["Unit cost", item.unitCost],
              ["Total value", item.totalValue],
              ["Reorder point", item.reorderPoint],
              ["Reorder quantity", item.reorderQuantity],
              ["Supplier", item.supplier ?? "—"],
              ["Last restock", formatDate(item.lastRestockDate)],
            ]}
          />

          <SubHeading>Recent movements</SubHeading>
          {item.recentMovements.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" }}>
              No stock movements yet.
            </p>
          ) : (
            <Table minWidth={420}>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Type</Th>
                  <Th align="right">Quantity</Th>
                  <Th>Reference</Th>
                </tr>
              </thead>
              <tbody>
                {item.recentMovements.map((m, i) => (
                  <tr key={`${m.date}-${i}`}>
                    <Td muted>{formatDate(m.date)}</Td>
                    <Td>
                      <Pill tone={MOVEMENT_TONE[m.type] ?? "info"}>{m.type}</Pill>
                    </Td>
                    <Td align="right">{m.quantity}</Td>
                    <Td>
                      {m.workerId || m.note ? (
                        <span>
                          {m.workerId && <code>{m.workerId}</code>}
                          {m.note && (
                            <span style={{ color: "hsl(var(--muted-foreground))" }}>
                              {m.workerId ? " · " : ""}
                              {m.note}
                            </span>
                          )}
                        </span>
                      ) : m.type === "Received" ? (
                        m.poNumber ? (
                          <code>{m.poNumber}</code>
                        ) : (
                          "—"
                        )
                      ) : (
                        <span>
                          {m.project ?? "—"}
                          {m.toLocation && (
                            <span style={{ color: "hsl(var(--muted-foreground))" }}>
                              {" "}
                              → {m.toLocation}
                            </span>
                          )}
                        </span>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </>
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------------------------------ */

function TransferModal({
  item,
  onClose,
  onDone,
}: {
  item: TransferTarget;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [quantity, setQuantity] = useState("");
  const [toLocation, setToLocation] = useState("");
  const [projectId, setProjectId] = useState("");
  const projects = useApiQuery((signal) => listProjectsForPicker(signal), []);
  const [reason, setReason] = useState("");
  const [qtyError, setQtyError] = useState<string | null>(null);
  const action = useAction(transferMaterial);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setQtyError("Enter a quantity greater than 0.");
      return;
    }
    setQtyError(null);
    const input: TransferInput = {
      itemId: item.id,
      fromLocation: item.location,
      toLocation: toLocation.trim(),
      quantity: qty,
    };
    if (projectId.trim()) input.projectId = projectId.trim();
    if (reason.trim()) input.reason = reason.trim();

    const result = await action.run(input);
    if (result) {
      onDone(
        `Transfer ${result.transferId}: ${item.name} staged to ${result.newLocation}. Available now ${result.newAvailable}.`,
      );
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Transfer: ${item.name}`}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
        <p style={{ margin: 0, fontSize: "0.8125rem", color: "hsl(var(--muted-foreground))" }}>
          Stages stock from <strong>{item.location}</strong> for a job or van. On-hand stays the
          same; available goes down.
        </p>
        <FormRow>
          <Field
            label="Quantity"
            htmlFor="tr-qty"
            required
            hint={`${item.available} available`}
            error={qtyError}
          >
            <Input
              id="tr-qty"
              type="number"
              min="0"
              step="any"
              required
              autoFocus
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </Field>
          <Field label="To location" htmlFor="tr-to" required hint="e.g. a van or site">
            <Input
              id="tr-to"
              required
              value={toLocation}
              placeholder="Mobile Fleet Van #04"
              onChange={(e) => setToLocation(e.target.value)}
            />
          </Field>
        </FormRow>
        <Field
          label="Project"
          htmlFor="tr-project"
          hint={
            projects.error
              ? `Couldn't load projects: ${projects.error}`
              : "Optional. Shown on the stock movement"
          }
        >
          <Select
            id="tr-project"
            value={projectId}
            disabled={projects.loading}
            onChange={(e) => setProjectId(e.target.value)}
            style={{ width: "100%" }}
            options={[
              { value: "", label: projects.loading ? "Loading projects…" : "No project" },
              ...(projects.data ?? []).map((p) => ({
                value: p.projectId,
                label: `${p.name} (${p.projectId})`,
              })),
            ]}
          />
        </Field>
        <Field label="Reason" htmlFor="tr-reason">
          <TextArea
            id="tr-reason"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>

        {action.error && <Banner>{action.error}</Banner>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={action.busy}>
            Confirm transfer
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------------------------------ */

const EMPTY_ITEM = {
  name: "",
  sku: "",
  category: "",
  depot: "",
  location: "",
  unitCost: "",
  unit: "units",
  onHand: "",
  reorderPoint: "",
  reorderQuantity: "",
  supplier: "",
};
type ItemForm = typeof EMPTY_ITEM;

function AddItemModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (message: string) => void;
}) {
  const [form, setForm] = useState<ItemForm>(EMPTY_ITEM);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ItemForm, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof ItemForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Partial<Record<keyof ItemForm, string>> = {};
    const unitCost = Number(form.unitCost);
    if (form.unitCost.trim() === "" || !Number.isFinite(unitCost) || unitCost < 0) {
      errors.unitCost = "Enter a cost of 0 or more.";
    }
    const optionalNumbers = ["onHand", "reorderPoint", "reorderQuantity"] as const;
    for (const key of optionalNumbers) {
      if (form[key].trim() !== "") {
        const n = Number(form[key]);
        if (!Number.isFinite(n) || n < 0) errors[key] = "Must be 0 or more.";
      }
    }
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length) return;

    const input: CreateMaterialInput = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category.trim(),
      depot: form.depot.trim(),
      location: form.location.trim(),
      unitCost,
    };
    if (form.unit.trim()) input.unit = form.unit.trim();
    if (form.supplier.trim()) input.supplier = form.supplier.trim();
    for (const key of optionalNumbers) {
      if (form[key].trim() !== "") input[key] = Number(form[key]);
    }

    setBusy(true);
    try {
      const created = await createMaterial(input);
      onCreated(`${created.name} (${created.sku}) added to inventory.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not create item.";
      if (err instanceof ApiError && err.status === 409 && /sku/i.test(message)) {
        setFieldErrors({ sku: message });
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  };

  const text = (
    key: keyof ItemForm,
    label: string,
    opts: { required?: boolean; maxLength?: number; placeholder?: string; hint?: string } = {},
  ) => (
    <Field
      label={label}
      htmlFor={`add-${key}`}
      {...(opts.required ? { required: true } : {})}
      {...(opts.hint ? { hint: opts.hint } : {})}
      error={fieldErrors[key]}
    >
      <Input
        id={`add-${key}`}
        value={form[key]}
        onChange={set(key)}
        {...(opts.required ? { required: true } : {})}
        {...(opts.maxLength ? { maxLength: opts.maxLength } : {})}
        {...(opts.placeholder ? { placeholder: opts.placeholder } : {})}
      />
    </Field>
  );

  const number = (key: keyof ItemForm, label: string, required = false, hint?: string) => (
    <Field
      label={label}
      htmlFor={`add-${key}`}
      {...(required ? { required: true } : {})}
      {...(hint ? { hint } : {})}
      error={fieldErrors[key]}
    >
      <Input
        id={`add-${key}`}
        type="number"
        min="0"
        step="any"
        value={form[key]}
        onChange={set(key)}
        {...(required ? { required: true } : {})}
      />
    </Field>
  );

  return (
    <Modal isOpen onClose={onClose} title="Add inventory item" width={640}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
        {text("name", "Name", { required: true, maxLength: 200, placeholder: '3/4" PEX-A Tubing' })}
        <FormRow>
          {text("sku", "SKU", {
            required: true,
            maxLength: 50,
            placeholder: "PLM-PEX-075",
            hint: "Saved in uppercase; must be unique",
          })}
          {text("category", "Category", { required: true, maxLength: 50, placeholder: "Plumbing" })}
        </FormRow>
        <FormRow>
          {text("depot", "Depot", { required: true, maxLength: 100, placeholder: "Central Hub" })}
          {text("location", "Location", {
            required: true,
            maxLength: 100,
            placeholder: "Bay 22",
            hint: "Bin or bay",
          })}
        </FormRow>
        <FormRow>
          {number("unitCost", "Unit cost ($)", true)}
          {text("unit", "Unit", { maxLength: 20, placeholder: "units" })}
          {number("onHand", "On hand", false, "Default 0")}
        </FormRow>
        <FormRow>
          {number("reorderPoint", "Reorder point", false, "Low stock at or below this")}
          {number("reorderQuantity", "Reorder quantity")}
        </FormRow>
        {text("supplier", "Supplier", { maxLength: 200, placeholder: "Ferguson Supply" })}

        {error && <Banner>{error}</Banner>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={busy}>
            Add item
          </Button>
        </div>
      </form>
    </Modal>
  );
}
