import {
  Home,
  FolderKanban,
  ListChecks,
  CheckSquare,
  Users,
  Building2,
  LayoutGrid,
  Package,
  ClipboardList,
  Wallet,
  Send,
  Boxes,
  PackageCheck,
  PackagePlus,
  type LucideIcon,
} from "lucide-react";

import type { Role } from "@/lib/auth";

/** `roles` limits an item to those roles; omit it to show the item to everyone. */
export type NavItem = { title: string; to: string; icon: LucideIcon; roles?: Role[] };
export type NavGroup = { title: string; icon: LucideIcon; items: NavItem[] };

export const navGroups: NavGroup[] = [
  {
    title: "Navigation",
    icon: LayoutGrid,
    items: [
      { title: "Dashboard", to: "/", icon: Home, roles: ["ADMIN"] },
      { title: "Projects", to: "/projects", icon: FolderKanban },
      { title: "Work Orders", to: "/work-orders", icon: ListChecks },
      { title: "Assignments", to: "/assignments-admin", icon: CheckSquare, roles: ["ADMIN"] },
      { title: "My Assignments", to: "/assignments", icon: CheckSquare, roles: ["WORKER"] },
      { title: "Workers", to: "/workers", icon: Users, roles: ["ADMIN"] },
      { title: "Organizations", to: "/organizations", icon: Building2, roles: ["ADMIN"] },
    ],
  },
  {
    title: "Operations",
    icon: Boxes,
    items: [
      { title: "Inventory", to: "/inventory", icon: Package },
      {
        title: "Inventory Requests",
        to: "/inventory-requests",
        icon: PackageCheck,
        roles: ["ADMIN"],
      },
      { title: "My Requests", to: "/my-requests", icon: PackagePlus, roles: ["WORKER"] },
      { title: "Purchase Orders", to: "/purchase-orders", icon: ClipboardList, roles: ["ADMIN"] },
      { title: "Budget", to: "/budget", icon: Wallet, roles: ["ADMIN"] },
      { title: "Dispatch", to: "/dispatch", icon: Send, roles: ["ADMIN"] },
    ],
  },
];
