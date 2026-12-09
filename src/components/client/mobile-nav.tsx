"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronDown, ChevronRight, FolderOpen, LogOut, MoreHorizontal, ShieldCheck, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { selectPortfolio } from "@/app/actions";
import type { Role } from "@/lib/allowlist";
import { portfolioLabel, type ScopeInfo } from "@/lib/scope";
import { isActive, NAV, navFor } from "./nav-items";
import { useToast } from "./toast";

type Props = {
  user: { name: string; email: string; image: string | null; role: Role };
  scope: ScopeInfo;
  overloaded: number;
  unassigned: number;
  signOutAction: () => Promise<void>;
};

/** Celular: barra superior compacta + abas fixas embaixo + folha "Mais". */
export function MobileNav({ user, scope, overloaded, unassigned, signOutAction }: Props) {
  const pathname = usePathname();
  const [sheet, setSheet] = useState(false);
  const current = scope.portfolios.find((p) => p.id === scope.portfolioId) ?? null;
  const page = NAV.find((n) => isActive(pathname, n.href));
  const secondaryActive = NAV.some((n) => !n.primary && isActive(pathname, n.href));
  const primaryNav = NAV.filter((n) => n.primary);
  const primaryIndex = primaryNav.findIndex((n) => isActive(pathname, n.href));
  const tabIndex = primaryIndex >= 0 ? primaryIndex : secondaryActive ? primaryNav.length : -1;

  // Fecha a folha ao navegar.
  useEffect(() => setSheet(false), [pathname]);

  const count = (href: string) => (href === "/equipe" ? overloaded : href === "/distribuicao" ? unassigned : 0);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-950/95 pt-[env(safe-area-inset-top)] text-white backdrop-blur-md lg:hidden">
        <div className="flex h-14 items-center gap-3 px-4">
          <Link href="/" aria-label="Painel" className="shrink-0">
            <Image src="/icon-jg.png" alt="" width={34} height={34} className="size-[34px] rounded-[10px]" priority />
          </Link>
          <button type="button" onClick={() => setSheet(true)} className="min-w-0 flex-1 text-left" aria-label="Abrir menu e trocar de carteira">
            <p className="truncate text-[15px] leading-tight font-bold">{page?.label ?? "Gestão de CS"}</p>
            <p className="flex items-center gap-1 truncate text-[11.5px] text-brand-300">
              <span className="truncate">{scope.isAdmin ? portfolioLabel(current) : (current?.name ?? "Sem carteira")}</span>
              {scope.isAdmin && <ChevronDown className="size-3 shrink-0" />}
            </p>
          </button>
          <button type="button" onClick={() => setSheet(true)} aria-label="Abrir menu" className="shrink-0 rounded-full ring-2 ring-white/15">
            <UserAvatar user={user} size={32} />
          </button>
        </div>
      </header>

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgb(29_22_54/0.06)] backdrop-blur-md lg:hidden"
      >
        <ul className="relative grid grid-cols-5">
          {/* Indicador que desliza até a aba atual. */}
          {tabIndex >= 0 && (
            <li aria-hidden className="pointer-events-none absolute top-2 left-0 flex w-1/5 justify-center transition-transform duration-[450ms] ease-[cubic-bezier(0.34,1.4,0.64,1)]" style={{ transform: `translateX(${tabIndex * 100}%)` }}>
              <span className="h-7 w-12 rounded-full bg-brand-100" />
            </li>
          )}
          {primaryNav.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            const n = count(href);
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} className="group flex flex-col items-center gap-1 pt-2 pb-1.5">
                  <span className={clsx("relative flex h-7 w-12 items-center justify-center rounded-full transition duration-200 group-active:scale-90", active ? "text-brand-700" : "text-muted")}>
                    <Icon className="size-[19px]" strokeWidth={active ? 2.2 : 1.8} />
                    {n > 0 && (
                      <span
                        className={clsx(
                          "absolute -top-1 right-1 min-w-4 rounded-full px-1 text-center text-[9.5px] leading-4 font-bold ring-2 ring-white",
                          href === "/equipe" ? "bg-rose-500 text-white" : "bg-sun text-brand-950",
                        )}
                      >
                        {n}
                      </span>
                    )}
                  </span>
                  <span className={clsx("text-[10.5px] leading-none", active ? "font-bold text-brand-800" : "font-medium text-muted")}>{label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setSheet(true)} aria-expanded={sheet} className="group flex w-full flex-col items-center gap-1 pt-2 pb-1.5">
              <span className={clsx("flex h-7 w-12 items-center justify-center rounded-full transition duration-200 group-active:scale-90", secondaryActive ? "text-brand-700" : "text-muted")}>
                <MoreHorizontal className="size-5" />
              </span>
              <span className={clsx("text-[10.5px] leading-none", secondaryActive ? "font-bold text-brand-800" : "font-medium text-muted")}>Mais</span>
            </button>
          </li>
        </ul>
      </nav>

      <MoreSheet open={sheet} onClose={() => setSheet(false)} user={user} scope={scope} pathname={pathname} signOutAction={signOutAction} />
    </>
  );
}

function MoreSheet({
  open,
  onClose,
  user,
  scope,
  pathname,
  signOutAction,
}: {
  open: boolean;
  onClose: () => void;
  user: Props["user"];
  scope: ScopeInfo;
  pathname: string;
  signOutAction: () => Promise<void>;
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const current = scope.portfolios.find((p) => p.id === scope.portfolioId) ?? null;

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const choose = (id: number | null) =>
    start(async () => {
      const r = await selectPortfolio(id);
      if (!r.ok) toast.result(r);
      else onClose();
    });

  return (
    <div className={clsx("fixed inset-0 z-50 lg:hidden", !open && "pointer-events-none")} aria-hidden={!open}>
      <div className={clsx("absolute inset-0 bg-brand-950/45 backdrop-blur-[2px] transition-opacity duration-200", open ? "opacity-100" : "opacity-0")} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={clsx(
          "absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-white pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-2xl transition-transform duration-300 ease-out",
          open ? "translate-y-0" : "translate-y-full",
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-white/95 px-5 pt-3 pb-2 backdrop-blur">
          <span className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-line" aria-hidden />
          <div className="mt-3 flex min-w-0 items-center gap-3">
            <UserAvatar user={user} size={40} />
            <div className="min-w-0">
              <p className="truncate font-bold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">
                {user.role === "admin" ? "Administrador" : "Gestora"} · {user.email}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="mt-3 rounded-full p-2 text-muted hover:bg-canvas" aria-label="Fechar menu">
            <X className="size-5" />
          </button>
        </div>

        <div className="space-y-5 px-5 pt-3">
          <section>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
              {scope.isAdmin ? (
                <>
                  <ShieldCheck className="size-3.5" /> Carteira em foco
                </>
              ) : (
                "Sua carteira"
              )}
            </p>
            {scope.isAdmin ? (
              <ul className={clsx("overflow-hidden rounded-2xl border border-line", pending && "opacity-60")}>
                {[{ id: null as number | null, label: "Todas as carteiras" }, ...scope.portfolios.map((p) => ({ id: p.id as number | null, label: portfolioLabel(p) }))].map(
                  (o, i) => {
                    const selected = (scope.portfolioId ?? null) === o.id;
                    return (
                      <li key={o.id ?? "all"} className={clsx(i > 0 && "border-t border-line")}>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => (selected ? onClose() : choose(o.id))}
                          className={clsx("flex w-full items-center gap-3 px-4 py-3 text-left text-sm", selected ? "bg-brand-50 font-bold text-brand-800" : "text-ink")}
                        >
                          <FolderOpen className={clsx("size-4 shrink-0", selected ? "text-brand-600" : "text-muted")} />
                          <span className="flex-1 truncate">{o.label}</span>
                          {selected && <Check className="size-4 text-brand-600" />}
                        </button>
                      </li>
                    );
                  },
                )}
              </ul>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-brand-50/60 px-4 py-3">
                <FolderOpen className="size-4 text-brand-600" />
                <div className="min-w-0">
                  <p className="text-sm font-bold">{current?.name ?? "Sem carteira"}</p>
                  {current?.managerName && <p className="text-xs text-muted">Gestora: {current.managerName}</p>}
                </div>
              </div>
            )}
          </section>

          <section>
            <p className="mb-2 text-[11px] font-bold tracking-[0.14em] text-muted uppercase">Mais opções</p>
            <ul className="overflow-hidden rounded-2xl border border-line">
              {navFor(scope.isAdmin)
                .filter((n) => !n.primary)
                .map(({ href, label, icon: Icon }, i) => {
                const active = isActive(pathname, href);
                return (
                  <li key={href} className={clsx(i > 0 && "border-t border-line")}>
                    <Link href={href} onClick={onClose} className={clsx("flex items-center gap-3 px-4 py-3.5 text-sm", active ? "bg-brand-50 font-bold text-brand-800" : "font-medium text-ink")}>
                      <span className={clsx("rounded-lg p-1.5", active ? "bg-brand-100 text-brand-700" : "bg-canvas text-brand-600")}>
                        <Icon className="size-4" />
                      </span>
                      <span className="flex-1">{label}</span>
                      <ChevronRight className="size-4 text-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <form action={signOutAction}>
            <button type="submit" className="btn w-full border border-line bg-white text-rose-600 hover:bg-rose-50">
              <LogOut className="size-4" /> Sair da conta
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function UserAvatar({ user, size }: { user: Props["user"]; size: number }) {
  return user.image ? (
    <Image src={user.image} alt="" width={size} height={size} className="rounded-full" style={{ width: size, height: size }} unoptimized />
  ) : (
    <span className="flex items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white" style={{ width: size, height: size }}>
      {user.name[0]?.toUpperCase()}
    </span>
  );
}
