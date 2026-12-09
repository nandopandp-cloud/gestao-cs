"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Calculator, Columns3, FolderOpen, LayoutDashboard, LogOut, Settings, ShieldCheck, Users } from "lucide-react";
import { useTransition, type ReactNode } from "react";
import { selectPortfolio } from "@/app/actions";
import type { Role } from "@/lib/allowlist";
import { portfolioLabel, type ScopeInfo } from "@/lib/scope";
import { useToast } from "./toast";

const NAV = [
  { href: "/", label: "Painel", icon: LayoutDashboard },
  { href: "/distribuicao", label: "Distribuição", icon: Columns3 },
  { href: "/equipe", label: "Equipe", icon: Users },
  { href: "/carteira", label: "Carteira", icon: Building2 },
  { href: "/simulador", label: "Simulador", icon: Calculator },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function PortfolioSwitcher({ scope, dark = true }: { scope: ScopeInfo; dark?: boolean }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const current = scope.portfolios.find((p) => p.id === scope.portfolioId) ?? null;

  if (!scope.isAdmin) {
    return (
      <div className={clsx("flex items-center gap-2 rounded-xl px-3 py-2.5", dark ? "bg-white/8 text-white" : "bg-white/10 text-white")}>
        <FolderOpen className="size-4 shrink-0 text-sun" />
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold">{current?.name ?? "Sem carteira"}</p>
          {current?.managerName && <p className="truncate text-[11px] text-brand-300">Gestora: {current.managerName}</p>}
        </div>
      </div>
    );
  }

  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-bold tracking-[0.16em] text-brand-400 uppercase">
        <ShieldCheck className="size-3" /> Visão do admin
      </span>
      <select
        aria-label="Carteira em foco"
        value={scope.portfolioId ?? ""}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.value ? Number(e.target.value) : null;
          start(async () => {
            const r = await selectPortfolio(v);
            if (!r.ok) toast.result(r);
          });
        }}
        className={clsx(
          "input border-white/10 bg-white/8 py-2 text-sm font-bold text-white focus:border-brand-400 focus:ring-brand-500/30 [&>option]:text-ink",
          pending && "animate-pulse",
        )}
      >
        <option value="">Todas as carteiras</option>
        {scope.portfolios.map((p) => (
          <option key={p.id} value={p.id}>
            {portfolioLabel(p)}
          </option>
        ))}
      </select>
      <span className="sr-only">{portfolioLabel(current)}</span>
    </label>
  );
}

export function Sidebar({
  user,
  scope,
  overloaded,
  unassigned,
  signOutAction,
}: {
  user: { name: string; email: string; image: string | null; role: Role };
  scope: ScopeInfo;
  overloaded: number;
  unassigned: number;
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();

  const badge = (href: string): ReactNode => {
    if (href === "/equipe" && overloaded > 0)
      return (
        <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white" title="Colaboradoras em sobrecarga">
          {overloaded}
        </span>
      );
    if (href === "/distribuicao" && unassigned > 0)
      return (
        <span className="ml-auto rounded-full bg-sun px-2 py-0.5 text-[10px] font-bold text-brand-950" title="Clientes sem responsável">
          {unassigned}
        </span>
      );
    return null;
  };

  return (
    <>
      {/* Desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-gradient-to-b from-brand-950 via-brand-900 to-[#3b1f74] text-brand-100 lg:flex">
        <div className="px-4 pt-5 pb-4">
          <Link href="/" className="block">
            <Image src="/logo-jovens-genios.png" alt="Jovens Gênios" width={318} height={178} priority className="-my-6 -ml-3 h-auto w-48" />
          </Link>
          <p className="mt-1 pl-1 text-[11px] font-bold tracking-[0.2em] text-brand-400 uppercase">Gestão de CS</p>
        </div>

        <div className="px-3 pb-3">
          <PortfolioSwitcher scope={scope} />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={clsx(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                  active ? "bg-white text-brand-900 shadow-lg shadow-black/20" : "text-brand-200 hover:bg-white/8 hover:text-white",
                )}
              >
                <Icon className={clsx("size-[18px]", active ? "text-brand-600" : "text-brand-400 group-hover:text-brand-200")} />
                {label}
                {badge(href)}
              </Link>
            );
          })}
        </nav>

        <div className="m-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-3">
            {user.image ? (
              <Image src={user.image} alt="" width={36} height={36} className="size-9 rounded-full" unoptimized />
            ) : (
              <span className="flex size-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                {user.name[0]?.toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-brand-300">{user.role === "admin" ? "Administrador" : "Gestora"} · {user.email}</p>
            </div>
            <form action={signOutAction}>
              <button type="submit" className="rounded-lg p-2 text-brand-300 transition hover:bg-white/10 hover:text-white" title="Sair">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Mobile */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-950 text-white lg:hidden">
        <div className="flex items-center justify-between px-4 py-2">
          <Link href="/" className="flex items-center gap-2">
            <Image src="/icon-jg.png" alt="" width={32} height={32} className="rounded-lg" />
            <span className="text-sm font-extrabold">Gestão de CS</span>
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="rounded-lg p-2 text-brand-300 hover:bg-white/10" title="Sair">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
        <div className="px-3 pb-2">
          <PortfolioSwitcher scope={scope} />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 scrollbar-thin">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold",
                isActive(pathname, href) ? "bg-white text-brand-900" : "text-brand-200",
              )}
            >
              <Icon className="size-3.5" />
              {label}
              {badge(href)}
            </Link>
          ))}
        </nav>
      </header>
    </>
  );
}
