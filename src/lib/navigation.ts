import {
  Bot,
  Building2,
  Calculator,
  ChartColumn,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  PackageSearch,
  Radar,
  Settings,
  ShieldCheck,
  Store,
  Truck,
  type LucideIcon,
} from "lucide-react";

export type NavGroup = "workspace" | "commerce" | "operations";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  group: NavGroup;
}

export const NAV_GROUP_LABEL: Record<NavGroup, string> = {
  workspace: "Workspace",
  commerce: "Commerce",
  operations: "Operations",
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, group: "workspace" },
  { href: "/office", label: "AI Office", icon: Building2, group: "workspace" },
  { href: "/agents", label: "Agents", icon: Bot, group: "workspace" },
  { href: "/products", label: "Product Research", icon: PackageSearch, group: "commerce" },
  { href: "/market", label: "Market Intelligence", icon: Radar, group: "commerce" },
  { href: "/suppliers", label: "Suppliers", icon: Truck, group: "commerce" },
  { href: "/advertising", label: "Advertising", icon: Megaphone, group: "commerce" },
  { href: "/profit", label: "Profit Analytics", icon: Calculator, group: "commerce" },
  { href: "/store", label: "Store Management", icon: Store, group: "commerce" },
  { href: "/tasks", label: "Tasks & Reports", icon: ListChecks, group: "operations" },
  { href: "/approvals", label: "Approval Center", icon: ShieldCheck, group: "operations" },
  { href: "/statistics", label: "Statistics", icon: ChartColumn, group: "operations" },
  { href: "/settings", label: "Settings", icon: Settings, group: "operations" },
];

export const APP_VERSION = "0.2.0";

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
