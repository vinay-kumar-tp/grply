import { Building2, CircleUserRound, House, Plus, Search, type LucideIcon } from "lucide-react";

export type NavItem = {
  href: "/home" | "/find" | "/ask" | "/community" | "/me";
  label: string;
  icon: LucideIcon;
  primary?: boolean;
};

export const navItems: NavItem[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/find", label: "Find", icon: Search },
  { href: "/ask", label: "Ask", icon: Plus, primary: true },
  { href: "/community", label: "Community", icon: Building2 },
  { href: "/me", label: "Me", icon: CircleUserRound },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
