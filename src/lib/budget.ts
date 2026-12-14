/**
 * Budget / Contracts API (NEW_API_FRONTENDS.md §3). ADMIN only.
 * Amounts are raw numbers (format with `formatMoney`); `stats` and approval `amount` strings are
 * already formatted by the backend.
 */
import { api, type Pagination } from "./api";

export const CONTRACT_TYPES = ["Direct", "Partner", "Subcontractor"] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];

export const BUDGET_FILTERS = ["All", ...CONTRACT_TYPES] as const;
export type BudgetFilter = (typeof BUDGET_FILTERS)[number];

export const BUDGET_DATE_RANGES = [
  "All Time",
  "This Month",
  "Last 3 Months",
  "Year to Date",
] as const;
export type BudgetDateRange = (typeof BUDGET_DATE_RANGES)[number];

export interface ContractSummary {
  id: string;
  name: string;
  budget: number;
  cost: number;
  billed: number;
  margin: number;
  completion: number;
  type: ContractType | string;
}

export interface CashFlowPoint {
  month: string;
  revenue: number;
  cost: number;
}

export type ApprovalItemType = "change_order" | "expense" | "invoice";

export interface ApprovalQueueItem {
  itemType: ApprovalItemType;
  itemId: string;
  contractId?: string;
  title: string;
  /** Already formatted, e.g. "+$4,850.00". */
  amount: string;
  description?: string;
  status: string;
}

export interface BudgetStats {
  totalContractWip: string;
  grossMargin: string;
  pendingReceivables: string;
  partnerShare: string;
  mtdDirectCosts: string;
}

export interface BudgetDashboard {
  contracts: ContractSummary[];
  cashFlowData: CashFlowPoint[];
  approvalsQueue: ApprovalQueueItem[];
  stats: BudgetStats;
  pagination: Pagination;
}

export interface LineItem {
  id: string;
  description: string;
  budgeted: number;
  spent: number;
  billed: number;
  margin: number;
}

export interface Invoice {
  id: string;
  amount: number;
  date: string;
  status: string;
}

export interface ChangeOrder {
  id: string;
  description: string;
  amount: number;
  status: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  date: string;
  status: string;
}

export interface ContractDetail {
  id: string;
  name: string;
  client: string | null;
  type: ContractType | string;
  budget: number;
  spent: number;
  billed: number;
  margin: number;
  completion: number;
  lineItems: LineItem[];
  invoices: Invoice[];
  changeOrders: ChangeOrder[];
  expenses: Expense[];
}

export interface BudgetQuery {
  filter?: BudgetFilter;
  dateRange?: BudgetDateRange;
  page?: number;
  limit?: number;
}

export function getBudgetDashboard(query: BudgetQuery = {}, signal?: AbortSignal) {
  return api<BudgetDashboard>("/budget", {
    query: { ...query },
    ...(signal ? { signal } : {}),
  });
}

export function getContract(contractId: string, signal?: AbortSignal) {
  return api<ContractDetail>(`/budget/${encodeURIComponent(contractId)}`, {
    ...(signal ? { signal } : {}),
  });
}

export interface CreateContractInput {
  contractId?: string;
  name: string;
  client?: string;
  type: ContractType;
  budget: number;
  completion?: number;
}

export function createContract(input: CreateContractInput) {
  return api<{ id: string }>("/budget", { method: "POST", body: input });
}

export type UpdateContractInput = Partial<
  Pick<CreateContractInput, "name" | "client" | "type" | "budget" | "completion">
>;

/** Returns the full contract detail (same body as GET /budget/:contractId). */
export function updateContract(contractId: string, patch: UpdateContractInput) {
  return api<ContractDetail>(`/budget/${encodeURIComponent(contractId)}`, {
    method: "PATCH",
    body: patch,
  });
}

export type EntryType = "line_item" | "invoice" | "change_order" | "expense";

export type ContractEntryInput =
  | {
      entryType: "line_item";
      description?: string;
      budgeted?: number;
      spent?: number;
      billed?: number;
    }
  | {
      entryType: "invoice";
      amount: number;
      date?: string;
      status?: "Draft" | "Pending" | "Paid";
      description?: string;
    }
  | { entryType: "change_order"; amount: number; description?: string }
  | { entryType: "expense"; amount: number; description?: string; date?: string };

export function addContractEntry(contractId: string, entry: ContractEntryInput) {
  return api<Record<string, unknown> & { id: string; entryType: EntryType }>(
    `/budget/${encodeURIComponent(contractId)}/entries`,
    { method: "POST", body: entry },
  );
}

export interface ApprovalInput {
  itemType: ApprovalItemType;
  itemId: string;
  action: "approve" | "reject";
  approverComments?: string;
  approverName?: string;
  contractId?: string;
}

export interface ApprovalResult {
  itemId: string;
  contractId: string;
  previousStatus: string;
  newStatus: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
}

export function decideApproval(input: ApprovalInput) {
  return api<ApprovalResult>("/budget/approval", { method: "POST", body: input });
}

/** Pill tone for any budget status string (invoice, change order, expense). */
export function statusTone(status: string): "success" | "warning" | "danger" | "info" | "muted" {
  switch (status.toLowerCase()) {
    case "paid":
    case "approved":
      return "success";
    case "pending":
    case "pending approval":
    case "invoiced":
      return "warning";
    case "rejected":
      return "danger";
    case "draft":
      return "muted";
    default:
      return "info";
  }
}

export function typeTone(type: string): "brand" | "info" | "warning" | "muted" {
  if (type === "Direct") return "brand";
  if (type === "Partner") return "info";
  if (type === "Subcontractor") return "warning";
  return "muted";
}

/* ------------------------------------------------------------------------------------------ */
/* Entry form → request body                                                                   */
/* ------------------------------------------------------------------------------------------ */

/** Empty string → undefined; otherwise a number (NaN if not numeric; callers validate). */
function num(value: string): number | undefined {
  return value.trim() === "" ? undefined : Number(value);
}

export interface EntryForm {
  entryType: EntryType;
  description: string;
  budgeted: string;
  spent: string;
  billed: string;
  amount: string;
  date: string;
  status: "Draft" | "Pending" | "Paid";
}

export const EMPTY_ENTRY: EntryForm = {
  entryType: "line_item",
  description: "",
  budgeted: "",
  spent: "",
  billed: "",
  amount: "",
  date: "",
  status: "Draft",
};

/** Builds the request body for the selected entry type, or returns field errors. */
export function buildEntry(f: EntryForm): {
  entry?: ContractEntryInput;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const description = f.description.trim();
  const nonNeg = (key: "budgeted" | "spent" | "billed" | "amount") => {
    const v = num(f[key]);
    if (v !== undefined && (!Number.isFinite(v) || v < 0)) errors[key] = "Must be 0 or more.";
    return v;
  };
  const withDesc = description ? { description } : {};
  const withDate = f.date ? { date: new Date(`${f.date}T00:00:00`).toISOString() } : {};

  if (f.entryType === "line_item") {
    const budgeted = nonNeg("budgeted");
    const spent = nonNeg("spent");
    const billed = nonNeg("billed");
    if (!description) errors["description"] = "Describe the line item.";
    if (Object.keys(errors).length) return { errors };
    return {
      errors,
      entry: {
        entryType: "line_item",
        ...withDesc,
        ...(budgeted !== undefined ? { budgeted } : {}),
        ...(spent !== undefined ? { spent } : {}),
        ...(billed !== undefined ? { billed } : {}),
      },
    };
  }

  const amount = nonNeg("amount");
  if (amount === undefined) errors["amount"] = "Amount is required.";
  if (Object.keys(errors).length || amount === undefined) return { errors };

  switch (f.entryType) {
    case "invoice":
      return {
        errors,
        entry: { entryType: "invoice", amount, status: f.status, ...withDesc, ...withDate },
      };
    case "change_order":
      return { errors, entry: { entryType: "change_order", amount, ...withDesc } };
    case "expense":
      return { errors, entry: { entryType: "expense", amount, ...withDesc, ...withDate } };
  }
}
