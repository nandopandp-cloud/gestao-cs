import { Building2, Calculator, ChartSpline, Columns3, LayoutDashboard, Settings, Users } from "lucide-react";

/** Itens do menu. `primary` = abas fixas no celular; o resto fica em "Mais". `adminOnly` = só o administrador vê. */
export const NAV = [
  { href: "/", label: "Painel", icon: LayoutDashboard, primary: true, adminOnly: false },
  { href: "/distribuicao", label: "Distribuição", icon: Columns3, primary: true, adminOnly: false },
  { href: "/equipe", label: "Equipe", icon: Users, primary: true, adminOnly: false },
  { href: "/carteira", label: "Carteira", icon: Building2, primary: true, adminOnly: false },
  { href: "/simulador", label: "Simulador", icon: Calculator, primary: false, adminOnly: false },
  { href: "/relatorios", label: "Relatórios", icon: ChartSpline, primary: false, adminOnly: false },
  { href: "/configuracoes", label: "Configurações", icon: Settings, primary: false, adminOnly: true },
] as const;

export function navFor(isAdmin: boolean) {
  return NAV.filter((n) => isAdmin || !n.adminOnly);
}

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
