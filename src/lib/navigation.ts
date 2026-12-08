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

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Development stage in which the module becomes functional */
  stage: number;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, stage: 1 },
  { href: "/office", label: "AI Office", icon: Building2, stage: 1 },
  { href: "/agents", label: "Agents", icon: Bot, stage: 1 },
  { href: "/products", label: "Product Research", icon: PackageSearch, stage: 5 },
  { href: "/market", label: "Market Intelligence", icon: Radar, stage: 5 },
  { href: "/suppliers", label: "Suppliers", icon: Truck, stage: 5 },
  { href: "/advertising", label: "Advertising", icon: Megaphone, stage: 5 },
  { href: "/profit", label: "Profit Analytics", icon: Calculator, stage: 5 },
  { href: "/store", label: "Store Management", icon: Store, stage: 5 },
  { href: "/tasks", label: "Tasks & Reports", icon: ListChecks, stage: 2 },
  { href: "/approvals", label: "Approval Center", icon: ShieldCheck, stage: 6 },
  { href: "/statistics", label: "Statistics", icon: ChartColumn, stage: 6 },
  { href: "/settings", label: "Settings", icon: Settings, stage: 1 },
];

export const APP_VERSION = "0.1.0";
export const CURRENT_STAGE = 1;

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
