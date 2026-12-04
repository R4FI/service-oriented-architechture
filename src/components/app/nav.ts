import {
  Home,
  FolderKanban,
  ListChecks,
  CheckSquare,
  Users,
  Building2,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { title: string; to: string; icon: LucideIcon };
export type NavGroup = { title: string; icon: LucideIcon; items: NavItem[] };

export const navGroups: NavGroup[] = [
  {
    title: "Navigation",
    icon: LayoutGrid,
    items: [
      { title: "Dashboard", to: "/", icon: Home },
      { title: "Projects", to: "/projects", icon: FolderKanban },
      { title: "Work Orders", to: "/work-orders", icon: ListChecks },
      { title: "Assignments", to: "/assignments", icon: CheckSquare },
      { title: "Workers", to: "/workers", icon: Users },
      { title: "Organizations", to: "/organizations", icon: Building2 },
    ],
  },
];
