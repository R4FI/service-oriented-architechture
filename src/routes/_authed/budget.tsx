import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Pencil } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/app/AppShell";
import { Modal } from "@/components/app/Modal";
import { Panel, Pill, Progress, Segmented } from "@/components/app/ui";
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
  TextArea,
  Th,
  Toolbar,
} from "@/components/app/kit";
import { pagerProps, useAction, useApiQuery } from "@/components/app/kitHooks";
import { requireRole } from "@/lib/authGuards";
import {
  BUDGET_DATE_RANGES,
  BUDGET_FILTERS,
  CONTRACT_TYPES,
  addContractEntry,
  createContract,
  decideApproval,
  getBudgetDashboard,
  getContract,
  statusTone,
  typeTone,
  updateContract,
  type ApprovalInput,
  type ApprovalQueueItem,
  type BudgetDateRange,
  type BudgetFilter,
  type CashFlowPoint,
  type ContractDetail,
  type ContractEntryInput,
  type ContractType,
  type EntryType,
  EMPTY_ENTRY,
  buildEntry,
  type EntryForm,
} from "@/lib/budget";
import { formatDate, formatMoney, formatMoneyCompact, formatPercent, humanize } from "@/lib/format";

export const Route = createFileRoute("/_authed/budget")({
  beforeLoad: requireRole("ADMIN"),
  head: () => ({ meta: [{ title: "Budget — Structura" }] }),
  component: Budget,
});

const PAGE_SIZE = 20;

/** Empty string → undefined; otherwise a finite number or NaN (caller validates). */
function num(value: string): number | undefined {
  return value.trim() === "" ? undefined : Number(value);
}

function Budget() {
  const [filter, setFilter] = useState<BudgetFilter>("All");
  const [dateRange, setDateRange] = useState<BudgetDateRange>("All Time");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const dashboard = useApiQuery(
    (signal) => getBudgetDashboard({ filter, dateRange, page, limit: PAGE_SIZE }, signal),
    [filter, dateRange, page],
  );
  const data = dashboard.data;

  return (
    <>
      <PageHeader section="Operations" title="Budget" />
      <PageBody>
        <SectionHeader
          title="Budget & contracts"
          description="Contract budgets, costs, billing and pending approvals across the organisation."
          actions={
            <Button
              variant="primary"
              icon={<Plus style={{ width: "1rem", height: "1rem" }} />}
              onClick={() => setShowCreate(true)}
            >
              New contract
            </Button>
          }
        />

        {notice && (
          <Banner tone="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Banner>
        )}
        {dashboard.error && <Banner>{dashboard.error}</Banner>}

        {data && (
          <StatGrid>
            <StatCard
              label="Contract WIP"
              value={data.stats.totalContractWip}
              hint="Contracts under 100% complete"
            />
            <StatCard label="Gross margin" value={data.stats.grossMargin} />
            <StatCard
              label="Pending receivables"
              value={data.stats.pendingReceivables}
              hint="Sent, not yet paid"
            />
            <StatCard label="Partner share" value={data.stats.partnerShare} />
            <StatCard label="MTD direct costs" value={data.stats.mtdDirectCosts} />
          </StatGrid>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
            gap: "1.25rem",
          }}
        >
          <Panel title="Cash flow (last 3 months)">
            <CashFlowChart points={data?.cashFlowData ?? []} loading={!data && dashboard.loading} />
          </Panel>
          <Panel
            title={
              <>
                Approvals{" "}
                {data && data.approvalsQueue.length > 0 && (
                  <Pill tone="warning">{data.approvalsQueue.length}</Pill>
                )}
              </>
            }
          >
            <ApprovalsQueue
              items={data?.approvalsQueue ?? []}
              loading={!data && dashboard.loading}
              onDecided={(message) => {
                setNotice(message);
                dashboard.reload();
              }}
            />
          </Panel>
        </div>

        <Panel
          title="Contracts"
          action={
            <Toolbar>
              <Segmented
                options={[...BUDGET_FILTERS]}
                value={filter}
                onChange={(v) => {
                  setFilter(v as BudgetFilter);
                  setPage(1);
                }}
              />
              <Select
                aria-label="Date range"
                value={dateRange}
                options={BUDGET_DATE_RANGES}
                onChange={(e) => {
                  setDateRange(e.target.value as BudgetDateRange);
                  setPage(1);
                }}
              />
            </Toolbar>
          }
        >
          {!data && dashboard.loading ? (
            <LoadingState label="Loading contracts…" />
          ) : !data || data.contracts.length === 0 ? (
            <EmptyState title="No contracts">
              {filter !== "All" || dateRange !== "All Time"
                ? "Try a different filter or date range."
                : "Create a contract to start tracking budget and billing."}
            </EmptyState>
          ) : (
            <>
              <Table minWidth={860}>
                <thead>
                  <tr>
                    <Th>Contract</Th>
                    <Th>Type</Th>
                    <Th align="right">Budget</Th>
                    <Th align="right">Cost</Th>
                    <Th align="right">Billed</Th>
                    <Th align="right">Margin</Th>
                    <Th style={{ width: "9rem" }}>Completion</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.contracts.map((c) => (
                    <RowButton
                      key={c.id}
                      selected={c.id === selectedId}
                      onClick={() => setSelectedId(c.id)}
                    >
                      <Td>
                        <div style={{ fontWeight: 500 }}>{c.name}</div>
                        <div
                          style={{
                            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                            fontSize: "0.75rem",
                            color: "hsl(var(--muted-foreground))",
                          }}
                        >
                          {c.id}
                        </div>
                      </Td>
                      <Td>
                        <Pill tone={typeTone(c.type)}>{c.type}</Pill>
                      </Td>
                      <Td align="right">{formatMoney(c.budget)}</Td>
                      <Td align="right">{formatMoney(c.cost)}</Td>
                      <Td align="right">{formatMoney(c.billed)}</Td>
                      <Td align="right" style={c.margin < 0 ? { color: "hsl(var(--danger))" } : {}}>
                        {formatPercent(c.margin)}
                      </Td>
                      <Td>
                        <Progress value={Math.max(0, Math.min(100, c.completion))} />
                      </Td>
                    </RowButton>
                  ))}
                </tbody>
              </Table>
              <Pager {...pagerProps(data.pagination)} onPage={setPage} />
            </>
          )}
        </Panel>
      </PageBody>

      {selectedId && (
        <ContractDrawer
          contractId={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={(message) => {
            if (message) setNotice(message);
            dashboard.reload();
          }}
        />
      )}

      <NewContractModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(id) => {
          setShowCreate(false);
          setNotice(`Contract ${id} created.`);
          dashboard.reload();
          setSelectedId(id);
        }}
      />
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */

function CashFlowChart({ points, loading }: { points: CashFlowPoint[]; loading: boolean }) {
  if (loading) return <LoadingState />;
  const empty = points.every((p) => !p.revenue && !p.cost);
  if (empty) {
    return (
      <EmptyState title="No cash flow yet">
        Billed invoices and approved expenses will appear here.
      </EmptyState>
    );
  }
  return (
    <div style={{ padding: "1rem 0.5rem 0.5rem 0" }}>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={points} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis
            tickFormatter={(v: number) => formatMoneyCompact(v)}
            tickLine={false}
            axisLine={false}
            fontSize={12}
            width={64}
          />
          <Tooltip
            formatter={(v: number | string) => formatMoney(Number(v))}
            cursor={{ fill: "hsl(var(--muted) / 0.5)" }}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="revenue" name="Revenue" fill="hsl(var(--brand))" radius={[4, 4, 0, 0]} />
          <Bar dataKey="cost" name="Cost" fill="hsl(var(--warning))" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */

const ITEM_TYPE_LABEL: Record<string, string> = {
  change_order: "Change order",
  expense: "Expense",
  invoice: "Invoice",
};

function approvalMessage(action: "approve" | "reject", itemId: string, newStatus?: string) {
  return `${itemId} ${action === "approve" ? "approved" : "rejected"}${
    newStatus ? ` (now ${newStatus})` : ""
  }.`;
}

function ApprovalsQueue({
  items,
  loading,
  onDecided,
}: {
  items: ApprovalQueueItem[];
  loading: boolean;
  onDecided: (message: string) => void;
}) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [commenting, setCommenting] = useState<string | null>(null);

  if (loading) return <LoadingState />;
  if (items.length === 0) {
    return (
      <EmptyState title="Nothing to approve">
        Pending change orders and expenses show up here.
      </EmptyState>
    );
  }

  const keyOf = (i: ApprovalQueueItem) => `${i.contractId ?? ""}|${i.itemType}|${i.itemId}`;

  const decide = async (item: ApprovalQueueItem, action: "approve" | "reject") => {
    const key = keyOf(item);
    setBusyKey(`${key}|${action}`);
    setError(null);
    try {
      const comment = comments[key]?.trim();
      const input: ApprovalInput = { itemType: item.itemType, itemId: item.itemId, action };
      if (comment) input.approverComments = comment;
      if (item.contractId) input.contractId = item.contractId;
      const result = await decideApproval(input);
      setComments(({ [key]: _done, ...rest }) => rest);
      setCommenting(null);
      onDecided(approvalMessage(action, item.itemId, result?.newStatus));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record the decision.");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div>
      {error && (
        <div style={{ padding: "0.75rem 1rem 0" }}>
          <Banner onDismiss={() => setError(null)}>{error}</Banner>
        </div>
      )}
      <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 320, overflowY: "auto" }}>
        {items.map((item) => {
          const key = keyOf(item);
          const busy = busyKey?.startsWith(`${key}|`) ?? false;
          return (
            <li
              key={key}
              style={{
                padding: "0.875rem 1rem",
                borderBottom: "1px solid hsl(var(--border))",
                display: "flex",
                flexDirection: "column",
                gap: "0.5rem",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem" }}>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      gap: "0.5rem",
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontWeight: 500, fontSize: "0.875rem" }}>{item.title}</span>
                    <Pill tone="info">
                      {ITEM_TYPE_LABEL[item.itemType] ?? humanize(item.itemType)}
                    </Pill>
                  </div>
                  {item.description && (
                    <p
                      style={{
                        margin: "0.25rem 0 0",
                        fontSize: "0.8125rem",
                        color: "hsl(var(--muted-foreground))",
                      }}
                    >
                      {item.description}
                      {item.contractId ? ` · ${item.contractId}` : ""}
                    </p>
                  )}
                </div>
                <span
                  style={{
                    fontWeight: 600,
                    fontVariantNumeric: "tabular-nums",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.amount}
                </span>
              </div>
              {commenting === key && (
                <TextArea
                  aria-label={`Comment for ${item.itemId}`}
                  rows={2}
                  placeholder="Optional comment for the approval record"
                  value={comments[key] ?? ""}
                  onChange={(e) => setComments((c) => ({ ...c, [key]: e.target.value }))}
                />
              )}
              <div style={{ display: "flex", gap: "0.375rem", justifyContent: "flex-end" }}>
                {commenting !== key && (
                  <Button size="sm" variant="ghost" onClick={() => setCommenting(key)}>
                    Add comment
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busy}
                  busy={busyKey === `${key}|reject`}
                  onClick={() => void decide(item, "reject")}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  variant="success"
                  disabled={busy}
                  busy={busyKey === `${key}|approve`}
                  onClick={() => void decide(item, "approve")}
                >
                  Approve
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */

function ContractDrawer({
  contractId,
  onClose,
  onChanged,
}: {
  contractId: string;
  onClose: () => void;
  onChanged: (message?: string) => void;
}) {
  const detail = useApiQuery((signal) => getContract(contractId, signal), [contractId]);
  const [override, setOverride] = useState<ContractDetail | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [showEntry, setShowEntry] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const contract = override?.id === contractId ? override : detail.data;

  const approveInvoice = useAction(async (invoiceId: string) => {
    const result = await decideApproval({
      itemType: "invoice",
      itemId: invoiceId,
      action: "approve",
      contractId,
    });
    setOverride(null);
    detail.reload();
    const message = approvalMessage("approve", invoiceId, result?.newStatus);
    setNotice(message);
    onChanged(message);
  });

  const refresh = (message: string) => {
    setOverride(null);
    detail.reload();
    setNotice(message);
    onChanged();
  };

  return (
    <Drawer
      open
      onClose={onClose}
      width={720}
      title={contract?.name ?? contractId}
      subtitle={
        contract ? (
          <span
            style={{
              display: "inline-flex",
              gap: "0.5rem",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <code>{contract.id}</code>
            <Pill tone={typeTone(contract.type)}>{contract.type}</Pill>
            {contract.client && <span>Client: {contract.client}</span>}
          </span>
        ) : undefined
      }
      footer={
        contract ? (
          <>
            <Button
              icon={<Pencil style={{ width: "0.875rem", height: "0.875rem" }} />}
              onClick={() => setShowEdit(true)}
            >
              Edit contract
            </Button>
            <Button
              variant="primary"
              icon={<Plus style={{ width: "0.875rem", height: "0.875rem" }} />}
              onClick={() => setShowEntry(true)}
            >
              Add entry
            </Button>
          </>
        ) : undefined
      }
    >
      {detail.error && !contract && <Banner>{detail.error}</Banner>}
      {!contract && detail.loading && <LoadingState label="Loading contract…" />}
      {contract && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {notice && (
            <Banner tone="success" onDismiss={() => setNotice(null)}>
              {notice}
            </Banner>
          )}
          {approveInvoice.error && (
            <Banner onDismiss={() => approveInvoice.setError(null)}>{approveInvoice.error}</Banner>
          )}
          <DetailList
            items={[
              ["Budget", formatMoney(contract.budget)],
              ["Spent", formatMoney(contract.spent)],
              ["Billed", formatMoney(contract.billed)],
              [
                "Margin",
                <span
                  key="m"
                  style={contract.margin < 0 ? { color: "hsl(var(--danger))" } : undefined}
                >
                  {formatPercent(contract.margin)}
                </span>,
              ],
              [
                "Completion",
                <Progress key="c" value={Math.max(0, Math.min(100, contract.completion))} />,
              ],
            ]}
          />

          <SubHeading>Line items</SubHeading>
          {contract.lineItems.length === 0 ? (
            <Muted>No line items.</Muted>
          ) : (
            <Table minWidth={520}>
              <thead>
                <tr>
                  <Th>Description</Th>
                  <Th align="right">Budgeted</Th>
                  <Th align="right">Spent</Th>
                  <Th align="right">Billed</Th>
                  <Th align="right">Margin</Th>
                </tr>
              </thead>
              <tbody>
                {contract.lineItems.map((li) => (
                  <tr key={li.id}>
                    <Td>{li.description || li.id}</Td>
                    <Td align="right">{formatMoney(li.budgeted)}</Td>
                    <Td align="right">{formatMoney(li.spent)}</Td>
                    <Td align="right">{formatMoney(li.billed)}</Td>
                    <Td align="right">{formatPercent(li.margin)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}

          <SubHeading>Invoices</SubHeading>
          {contract.invoices.length === 0 ? (
            <Muted>No invoices.</Muted>
          ) : (
            <Table minWidth={520}>
              <thead>
                <tr>
                  <Th>Invoice</Th>
                  <Th>Date</Th>
                  <Th align="right">Amount</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {contract.invoices.map((inv) => (
                  <tr key={inv.id}>
                    <Td mono>{inv.id}</Td>
                    <Td muted>{formatDate(inv.date)}</Td>
                    <Td align="right">{formatMoney(inv.amount)}</Td>
                    <Td>
                      <Pill tone={statusTone(inv.status)}>{inv.status}</Pill>
                    </Td>
                    <Td align="right">
                      {inv.status === "Draft" && (
                        <Button
                          size="sm"
                          variant="success"
                          busy={approveInvoice.busy}
                          onClick={() => void approveInvoice.run(inv.id)}
                        >
                          Approve
                        </Button>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}

          <SubHeading>Change orders</SubHeading>
          {contract.changeOrders.length === 0 ? (
            <Muted>No change orders.</Muted>
          ) : (
            <Table minWidth={480}>
              <thead>
                <tr>
                  <Th>ID</Th>
                  <Th>Description</Th>
                  <Th align="right">Amount</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {contract.changeOrders.map((co) => (
                  <tr key={co.id}>
                    <Td mono>{co.id}</Td>
                    <Td>{co.description}</Td>
                    <Td align="right">{formatMoney(co.amount)}</Td>
                    <Td>
                      <Pill tone={statusTone(co.status)}>{co.status}</Pill>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}

          <SubHeading>Expenses</SubHeading>
          {contract.expenses.length === 0 ? (
            <Muted>No expenses.</Muted>
          ) : (
            <Table minWidth={520}>
              <thead>
                <tr>
                  <Th>ID</Th>
                  <Th>Description</Th>
                  <Th>Date</Th>
                  <Th align="right">Amount</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {contract.expenses.map((ex) => (
                  <tr key={ex.id}>
                    <Td mono>{ex.id}</Td>
                    <Td>{ex.description}</Td>
                    <Td muted>{formatDate(ex.date)}</Td>
                    <Td align="right">{formatMoney(ex.amount)}</Td>
                    <Td>
                      <Pill tone={statusTone(ex.status)}>{ex.status}</Pill>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      )}

      {contract && (
        <EditContractModal
          open={showEdit}
          contract={contract}
          onClose={() => setShowEdit(false)}
          onSaved={(updated) => {
            setShowEdit(false);
            setOverride(updated); // PATCH returns the full detail; no refetch needed
            setNotice("Contract updated.");
            onChanged();
          }}
        />
      )}
      <AddEntryModal
        open={showEntry}
        contractId={contractId}
        onClose={() => setShowEntry(false)}
        onAdded={(message) => {
          setShowEntry(false);
          refresh(message);
        }}
      />
    </Drawer>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ margin: 0, fontSize: "0.8125rem", color: "hsl(var(--muted-foreground))" }}>
      {children}
    </p>
  );
}

/* ------------------------------------------------------------------------------------------ */

interface ContractForm {
  contractId: string;
  name: string;
  client: string;
  type: ContractType;
  budget: string;
  completion: string;
}

const EMPTY_CONTRACT: ContractForm = {
  contractId: "",
  name: "",
  client: "",
  type: "Direct",
  budget: "",
  completion: "0",
};

function validateContract(f: ContractForm): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!f.name.trim()) errors["name"] = "Name is required.";
  if (f.name.length > 200) errors["name"] = "At most 200 characters.";
  const budget = num(f.budget);
  if (budget === undefined || !Number.isFinite(budget) || budget < 0) {
    errors["budget"] = "Enter a budget of 0 or more.";
  }
  const completion = num(f.completion);
  if (
    completion !== undefined &&
    (!Number.isFinite(completion) || completion < 0 || completion > 100)
  ) {
    errors["completion"] = "Enter a value from 0 to 100.";
  }
  const id = f.contractId.trim();
  if (id && !/^[A-Za-z0-9#_\- ]{1,50}$/.test(id)) {
    errors["contractId"] = "Letters, numbers, spaces and # _ - only (max 50).";
  }
  return errors;
}

function NewContractModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [form, setForm] = useState<ContractForm>(EMPTY_CONTRACT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(async (f: ContractForm) => {
    const contractId = f.contractId.trim();
    const client = f.client.trim();
    const completion = num(f.completion);
    const result = await createContract({
      name: f.name.trim(),
      type: f.type,
      budget: Number(f.budget),
      ...(contractId ? { contractId } : {}),
      ...(client ? { client } : {}),
      ...(completion !== undefined ? { completion } : {}),
    });
    return result.id;
  });

  const close = () => {
    setForm(EMPTY_CONTRACT);
    setErrors({});
    save.setError(null);
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateContract(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    const id = await save.run(form);
    if (id) {
      setForm(EMPTY_CONTRACT);
      onCreated(id);
    }
  };

  const set =
    (k: keyof ContractForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal isOpen={open} onClose={close} title="New contract" width={560}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
        <Field
          label="Contract ID"
          htmlFor="ct-id"
          hint="Optional. Leave blank to generate one like CTR-2026-001."
          error={errors["contractId"]}
        >
          <Input
            id="ct-id"
            value={form.contractId}
            onChange={set("contractId")}
            placeholder="PRJ-SK-401"
            maxLength={50}
          />
        </Field>
        <Field label="Name" htmlFor="ct-name" required error={errors["name"]}>
          <Input
            id="ct-name"
            value={form.name}
            onChange={set("name")}
            maxLength={200}
            placeholder="Skyline Tower"
          />
        </Field>
        <Field label="Client" htmlFor="ct-client">
          <Input
            id="ct-client"
            value={form.client}
            onChange={set("client")}
            placeholder="Skyline Property Group"
          />
        </Field>
        <FormRow>
          <Field label="Type" htmlFor="ct-type" required>
            <Select
              id="ct-type"
              value={form.type}
              options={CONTRACT_TYPES}
              onChange={set("type")}
              style={{ width: "100%" }}
            />
          </Field>
          <Field label="Budget (USD)" htmlFor="ct-budget" required error={errors["budget"]}>
            <Input
              id="ct-budget"
              type="number"
              min={0}
              step="0.01"
              value={form.budget}
              onChange={set("budget")}
            />
          </Field>
          <Field label="Completion %" htmlFor="ct-completion" error={errors["completion"]}>
            <Input
              id="ct-completion"
              type="number"
              min={0}
              max={100}
              value={form.completion}
              onChange={set("completion")}
            />
          </Field>
        </FormRow>
        {save.error && <Banner>{save.error}</Banner>}
        <ModalActions onCancel={close} busy={save.busy} label="Create contract" />
      </form>
    </Modal>
  );
}

function EditContractModal({
  open,
  contract,
  onClose,
  onSaved,
}: {
  open: boolean;
  contract: ContractDetail;
  onClose: () => void;
  onSaved: (updated: ContractDetail) => void;
}) {
  const initial = (): ContractForm => ({
    contractId: contract.id,
    name: contract.name,
    client: contract.client ?? "",
    type: (CONTRACT_TYPES as readonly string[]).includes(contract.type)
      ? (contract.type as ContractType)
      : "Direct",
    budget: String(contract.budget),
    completion: String(contract.completion),
  });
  const [form, setForm] = useState<ContractForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    // Reset the form from the latest contract each time the modal opens.
    setLastOpen(open);
    if (open) {
      setForm(initial());
      setErrors({});
    }
  }

  const save = useAction(async (f: ContractForm) =>
    updateContract(contract.id, {
      name: f.name.trim(),
      client: f.client.trim(),
      type: f.type,
      budget: Number(f.budget),
      completion: Number(f.completion || 0),
    }),
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateContract(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    const updated = await save.run(form);
    if (updated) onSaved(updated);
  };

  const set =
    (k: keyof ContractForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal isOpen={open} onClose={onClose} title={`Edit ${contract.id}`} width={560}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
        <Field label="Name" htmlFor="ed-name" required error={errors["name"]}>
          <Input id="ed-name" value={form.name} onChange={set("name")} maxLength={200} />
        </Field>
        <Field label="Client" htmlFor="ed-client">
          <Input id="ed-client" value={form.client} onChange={set("client")} />
        </Field>
        <FormRow>
          <Field label="Type" htmlFor="ed-type">
            <Select
              id="ed-type"
              value={form.type}
              options={CONTRACT_TYPES}
              onChange={set("type")}
              style={{ width: "100%" }}
            />
          </Field>
          <Field
            label="Base budget (USD)"
            htmlFor="ed-budget"
            error={errors["budget"]}
            hint="Approved change orders are added on top."
          >
            <Input
              id="ed-budget"
              type="number"
              min={0}
              step="0.01"
              value={form.budget}
              onChange={set("budget")}
            />
          </Field>
          <Field label="Completion %" htmlFor="ed-completion" error={errors["completion"]}>
            <Input
              id="ed-completion"
              type="number"
              min={0}
              max={100}
              value={form.completion}
              onChange={set("completion")}
            />
          </Field>
        </FormRow>
        {save.error && <Banner>{save.error}</Banner>}
        <ModalActions onCancel={onClose} busy={save.busy} label="Save changes" />
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------------------------------ */

const ENTRY_TYPES: Array<{ value: EntryType; label: string }> = [
  { value: "line_item", label: "Line item" },
  { value: "invoice", label: "Invoice" },
  { value: "change_order", label: "Change order" },
  { value: "expense", label: "Expense" },
];

function AddEntryModal({
  open,
  contractId,
  onClose,
  onAdded,
}: {
  open: boolean;
  contractId: string;
  onClose: () => void;
  onAdded: (message: string) => void;
}) {
  const [form, setForm] = useState<EntryForm>(EMPTY_ENTRY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction((entry: ContractEntryInput) => addContractEntry(contractId, entry));

  const close = () => {
    setForm(EMPTY_ENTRY);
    setErrors({});
    save.setError(null);
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { entry, errors: v } = buildEntry(form);
    setErrors(v);
    if (!entry) return;
    const created = await save.run(entry);
    if (created) {
      const label = ENTRY_TYPES.find((t) => t.value === form.entryType)?.label ?? "Entry";
      setForm(EMPTY_ENTRY);
      setErrors({});
      const pending = form.entryType === "change_order" || form.entryType === "expense";
      onAdded(`${label} ${created.id} added${pending ? " and sent for approval" : ""}.`);
    }
  };

  const set =
    (k: keyof EntryForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const t = form.entryType;
  const money = (
    key: "budgeted" | "spent" | "billed" | "amount",
    label: string,
    required = false,
  ) => (
    <Field label={label} htmlFor={`en-${key}`} required={required} error={errors[key]}>
      <Input
        id={`en-${key}`}
        type="number"
        min={0}
        step="0.01"
        value={form[key]}
        onChange={set(key)}
      />
    </Field>
  );

  return (
    <Modal isOpen={open} onClose={close} title="Add entry" width={560}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
        <Field label="Entry type" htmlFor="en-type">
          <Select
            id="en-type"
            value={t}
            options={ENTRY_TYPES}
            style={{ width: "100%" }}
            onChange={(e) => {
              setForm((f) => ({ ...f, entryType: e.target.value as EntryType }));
              setErrors({});
            }}
          />
        </Field>
        <Field
          label="Description"
          htmlFor="en-description"
          required={t === "line_item"}
          error={errors["description"]}
        >
          <Input id="en-description" value={form.description} onChange={set("description")} />
        </Field>

        {t === "line_item" && (
          <FormRow>
            {money("budgeted", "Budgeted")}
            {money("spent", "Spent")}
            {money("billed", "Billed")}
          </FormRow>
        )}

        {t !== "line_item" && (
          <FormRow>
            {money("amount", "Amount (USD)", true)}
            {(t === "invoice" || t === "expense") && (
              <Field label="Date" htmlFor="en-date" hint="Defaults to today.">
                <Input id="en-date" type="date" value={form.date} onChange={set("date")} />
              </Field>
            )}
            {t === "invoice" && (
              <Field label="Status" htmlFor="en-status">
                <Select
                  id="en-status"
                  value={form.status}
                  options={["Draft", "Pending", "Paid"]}
                  onChange={set("status")}
                  style={{ width: "100%" }}
                />
              </Field>
            )}
          </FormRow>
        )}

        {(t === "change_order" || t === "expense") && (
          <p style={{ margin: 0, fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
            {t === "change_order" ? "Change orders" : "Expenses"} start as Pending Approval and
            appear in the approvals queue.
          </p>
        )}

        {save.error && <Banner>{save.error}</Banner>}
        <ModalActions onCancel={close} busy={save.busy} label="Add entry" />
      </form>
    </Modal>
  );
}

function ModalActions({
  onCancel,
  busy,
  label,
}: {
  onCancel: () => void;
  busy: boolean;
  label: string;
}) {
  return (
    <div
      style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.25rem" }}
    >
      <Button onClick={onCancel}>Cancel</Button>
      <Button type="submit" variant="primary" busy={busy}>
        {label}
      </Button>
    </div>
  );
}
