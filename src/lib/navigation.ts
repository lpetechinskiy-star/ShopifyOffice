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
  workspace: "Работа",
  commerce: "Магазин",
  operations: "Процессы",
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Главная", icon: LayoutDashboard, group: "workspace" },
  { href: "/office", label: "Офис", icon: Building2, group: "workspace" },
  { href: "/agents", label: "Сотрудники", icon: Bot, group: "workspace" },
  { href: "/products", label: "Поиск товаров", icon: PackageSearch, group: "commerce" },
  { href: "/market", label: "Анализ рынка", icon: Radar, group: "commerce" },
  { href: "/suppliers", label: "Поставщики", icon: Truck, group: "commerce" },
  { href: "/advertising", label: "Реклама", icon: Megaphone, group: "commerce" },
  { href: "/profit", label: "Прибыль", icon: Calculator, group: "commerce" },
  { href: "/store", label: "Магазин", icon: Store, group: "commerce" },
  { href: "/tasks", label: "Задачи и отчёты", icon: ListChecks, group: "operations" },
  { href: "/approvals", label: "Ждут решения", icon: ShieldCheck, group: "operations" },
  { href: "/statistics", label: "Статистика", icon: ChartColumn, group: "operations" },
  { href: "/settings", label: "Настройки", icon: Settings, group: "operations" },
];

export const APP_VERSION = "0.2.0";

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
