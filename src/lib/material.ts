/** Material / inventory API (NEW_API_FRONTENDS.md section 1). */
import { api, type Pagination } from "./api";

export type StatusTone = "success" | "warning" | "danger";

export const STOCK_LEVELS = ["All", "In Stock", "Low Stock", "Out of Stock"] as const;
export type StockLevel = (typeof STOCK_LEVELS)[number];

export const SORT_OPTIONS = ["Most Critical", "Available", "Value", "SKU"] as const;
export type SortBy = (typeof SORT_OPTIONS)[number];

/** List row. Quantities and status are pre-formatted strings ("42 coils"). */
export interface MaterialItem {
  id: number;
  name: string;
  sku: string;
  category: string;
  depot: string;
  onHand: string;
  staged: string;
  /** Issued to workers through approved inventory requests, not yet returned or written off. */
  checkedOut?: string;
  /** onHand − staged − checkedOut. */
  available: string;
  location: string;
  status: string;
  statusTone: StatusTone;
}

export interface MaterialStats {
  totalInventoryValuation: string;
  activeSKUs: number;
  reservedAllocated: string;
  checkedOutToWorkers?: string;
  lowStockReorders: number;
  inboundPoPipeline: string;
}

export interface MaterialList {
  items: MaterialItem[];
  stats: MaterialStats;
  pagination: Pagination;
}

export type MovementType = "Received" | "Staged" | "Issued" | "Returned" | "Lost" | "Damaged";

export interface MaterialMovement {
  date: string;
  type: MovementType | string;
  quantity: string;
  poNumber?: string;
  project?: string;
  toLocation?: string;
  /** Shown to admins, and to a worker only on their own movements. */
  workerId?: string;
  note?: string;
}

/** ADMIN view: one entry per open request still holding this item. */
export interface MaterialHolder {
  workerId: string;
  workerName: string;
  quantity: string;
  requestId: string;
  assignmentId: string;
  since: string;
}

export interface MaterialDetail extends MaterialItem {
  unitCost: string;
  totalValue: string;
  reorderPoint: number;
  reorderQuantity: number;
  lastRestockDate: string | null;
  supplier: string | null;
  recentMovements: MaterialMovement[];
  /** ADMIN only. */
  heldBy?: MaterialHolder[];
  /** WORKER only: the caller's own outstanding quantity. */
  heldByMe?: { quantity: string; requestIds: string[] };
}

export interface MaterialFilters {
  depot?: string;
  category?: string;
  stockLevel?: StockLevel;
  search?: string;
  sortBy?: SortBy;
  page?: number;
  limit?: number;
}

/** "All" means no filter, so it is left out of the query along with empty values. */
const unlessAll = (v: string | undefined) => (v && v !== "All" ? v : undefined);

export function listMaterial(filters: MaterialFilters = {}, signal?: AbortSignal) {
  return api<MaterialList>("/material", {
    query: {
      depot: unlessAll(filters.depot),
      category: unlessAll(filters.category),
      stockLevel: unlessAll(filters.stockLevel),
      search: filters.search?.trim() || undefined,
      sortBy: filters.sortBy,
      page: filters.page,
      limit: filters.limit,
    },
    ...(signal ? { signal } : {}),
  });
}

export function getMaterial(id: number, signal?: AbortSignal) {
  return api<MaterialDetail>(`/material/${id}`, signal ? { signal } : {});
}

export interface CreateMaterialInput {
  name: string;
  sku: string;
  category: string;
  depot: string;
  location: string;
  unitCost: number;
  unit?: string;
  onHand?: number;
  reorderPoint?: number;
  reorderQuantity?: number;
  supplier?: string;
}

export function createMaterial(input: CreateMaterialInput) {
  return api<MaterialItem>("/material", { method: "POST", body: input });
}

export interface TransferInput {
  itemId: number;
  toLocation: string;
  quantity: number | string;
  fromLocation?: string;
  reason?: string;
  projectId?: string;
}

export interface TransferResult {
  itemId: number;
  newLocation: string;
  newOnHand: string;
  newStaged: string;
  newAvailable: string;
  transferId: string;
}

export function transferMaterial(input: TransferInput) {
  return api<TransferResult>("/material/transfer", { method: "POST", body: input });
}
