import {
  Home,
  FolderKanban,
  ListChecks,
  CalendarDays,
  ClipboardList,
  Wallet,
  Package,
  Users,
  Wrench,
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
      { title: "Tasks", to: "/tasks", icon: ListChecks },
      { title: "Calendar", to: "/calendar", icon: CalendarDays },
      { title: "Site Reports", to: "/site-reports", icon: ClipboardList },
      { title: "Budget & Cost", to: "/budget", icon: Wallet },
    ],
  },
  {
    title: "Resources",
    icon: Package,
    items: [
      { title: "Material", to: "/material", icon: Package },
      { title: "Team", to: "/team", icon: Users },
      { title: "Equipment", to: "/equipment", icon: Wrench },
    ],
  },
];
