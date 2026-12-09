"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, FolderOpen, LogOut, ShieldCheck } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { preload } from "react-dom";
import { selectPortfolio } from "@/app/actions";
import type { Role } from "@/lib/allowlist";
import { portfolioLabel, type ScopeInfo } from "@/lib/scope";
import { SIDEBAR_COOKIE } from "@/lib/ui-prefs";
import { MobileNav } from "./mobile-nav";
import { isActive, navFor } from "./nav-items";
import { useToast } from "./toast";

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

export type SidebarProps = {
  user: { name: string; email: string; image: string | null; role: Role };
  scope: ScopeInfo;
  overloaded: number;
  unassigned: number;
  signOutAction: () => Promise<void>;
};

/** Menu lateral + área principal. O estado recolhido fica num cookie para a página já abrir do jeito certo. */
export function AppFrame({
  sidebar,
  initialCollapsed,
  mainClassName,
  children,
}: {
  sidebar: SidebarProps;
  initialCollapsed: boolean;
  mainClassName?: string;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "recolhido" : "aberto"}; path=/; max-age=31536000; samesite=lax`;
  };

  // Atalho Ctrl/⌘ + B, como nos editores.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        const t = e.target as HTMLElement | null;
        if (t?.closest("input, textarea, select, [contenteditable=true]")) return;
        e.preventDefault();
        document.getElementById("menu-toggle")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Deixa o mascote do loading já baixado para a primeira troca de página.
  preload("/icon-jg.png", { as: "image" });

  return (
    <>
      <Sidebar {...sidebar} collapsed={collapsed} onToggle={toggle} />
      <main
        className={clsx(
          "pb-[calc(4.5rem+env(safe-area-inset-bottom))] transition-[padding] duration-200 ease-out lg:pb-0",
          collapsed ? "lg:pl-[76px]" : "lg:pl-64",
          mainClassName,
        )}
        style={{ "--sidebar-w": collapsed ? "76px" : "16rem" } as React.CSSProperties}
      >{children}</main>
    </>
  );
}

export function Sidebar({
  user,
  scope,
  overloaded,
  unassigned,
  signOutAction,
  collapsed = false,
  onToggle,
}: SidebarProps & { collapsed?: boolean; onToggle?: () => void }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const pill = useSlidingPill(navRef, `${pathname}|${collapsed}`);

  const badge = (href: string, compact = false): ReactNode => {
    const place = compact ? "absolute top-1 right-2.5 min-w-4 px-1 py-px text-[9px] leading-[14px] ring-2 ring-brand-950" : "ml-auto px-2 py-0.5 text-[10px]";
    if (href === "/equipe" && overloaded > 0)
      return (
        <span className={clsx("rounded-full bg-rose-500 text-center font-bold text-white", place)} title="Colaboradoras em sobrecarga">
          {overloaded}
        </span>
      );
    if (href === "/distribuicao" && unassigned > 0)
      return (
        <span className={clsx("rounded-full bg-sun text-center font-bold text-brand-950", place)} title="Clientes sem responsável">
          {unassigned}
        </span>
      );
    return null;
  };
  const current = scope.portfolios.find((p) => p.id === scope.portfolioId) ?? null;

  return (
    <>
      {/* Desktop */}
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-40 hidden flex-col bg-gradient-to-b from-brand-950 via-brand-900 to-[#3b1f74] text-brand-100 transition-[width] duration-200 ease-out lg:flex",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <button
          id="menu-toggle"
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          aria-expanded={!collapsed}
          title={`${collapsed ? "Expandir" : "Recolher"} menu (Ctrl/⌘ + B)`}
          className="absolute top-[46px] -right-3 z-10 flex size-6 items-center justify-center rounded-full border border-line bg-white text-brand-700 shadow-md shadow-brand-950/20 transition hover:scale-110 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400"
        >
          {collapsed ? <ChevronRight className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
        </button>

        {collapsed ? (
          <div className="flex justify-center pt-5 pb-4">
            <Link href="/" title="Painel">
              <Image src="/icon-jg.png" alt="Jovens Gênios" width={40} height={40} priority className="size-10 rounded-xl" />
            </Link>
          </div>
        ) : (
          <div className="px-4 pt-5 pb-8">
            <Link href="/" className="block">
              <Image src="/logo-jovens-genios.png" alt="Jovens Gênios" width={318} height={178} priority className="-my-6 -ml-3 h-auto w-48" />
            </Link>
            {/* Recuo alinhado ao início do texto "Jovens Gênios" dentro do logo (x=122 de 318px, logo com 192px e -12px de margem). */}
            <p className="mt-1 pl-[65px] text-[11px] font-bold tracking-[0.2em] whitespace-nowrap text-brand-400 uppercase">Gestão de CS</p>
          </div>
        )}

        <div className="px-3 pb-3">
          {collapsed ? (
            <button
              type="button"
              onClick={scope.isAdmin ? onToggle : undefined}
              className={clsx(
                "group relative flex h-10 w-full items-center justify-center rounded-xl bg-white/8 text-sun",
                scope.isAdmin ? "cursor-pointer hover:bg-white/12" : "cursor-default",
              )}
              aria-label={`${portfolioLabel(current)}${scope.isAdmin ? " — expandir para trocar" : ""}`}
            >
              <FolderOpen className="size-[18px]" />
              <Tip>{portfolioLabel(current)}</Tip>
            </button>
          ) : (
            <PortfolioSwitcher scope={scope} />
          )}
        </div>

        <nav ref={navRef} className="relative flex-1 space-y-1 px-3 py-2">
          {/* Indicador da página atual: desliza até o item escolhido. */}
          <span
            aria-hidden
            className={clsx(
              "pointer-events-none absolute top-0 left-0 rounded-xl bg-white shadow-lg shadow-black/20",
              pill.animate && "transition-[transform,width,height] duration-[450ms] ease-[cubic-bezier(0.34,1.4,0.64,1)]",
              !pill.box && "opacity-0",
            )}
            style={pill.box ? { transform: `translate(${pill.box.x}px, ${pill.box.y}px)`, width: pill.box.w, height: pill.box.h } : undefined}
          />
          {navFor(scope.isAdmin).map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-label={collapsed ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "group relative flex items-center rounded-xl py-2.5 text-sm font-semibold transition duration-200 active:scale-[0.97]",
                  collapsed ? "justify-center px-0" : "gap-3 px-3",
                  active
                    ? clsx("text-brand-900", !pill.box && "bg-white shadow-lg shadow-black/20")
                    : "text-brand-200 hover:bg-white/8 hover:text-white",
                )}
              >
                <Icon
                  className={clsx(
                    "size-[18px] shrink-0 transition duration-300",
                    active ? "text-brand-600" : "text-brand-400 group-hover:scale-110 group-hover:text-brand-200",
                  )}
                />
                {collapsed ? (
                  <>
                    <Tip>{label}</Tip>
                    {badge(href, true)}
                  </>
                ) : (
                  <>
                    <span className="whitespace-nowrap">{label}</span>
                    {badge(href)}
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        <div className={clsx("m-3 rounded-2xl border border-white/10 bg-white/5", collapsed ? "p-2" : "p-3")}>
          <div className={clsx("flex items-center", collapsed ? "flex-col gap-2" : "gap-3")}>
            <span className="group relative">
              {user.image ? (
                <Image src={user.image} alt="" width={36} height={36} className="size-9 rounded-full" unoptimized />
              ) : (
                <span className="flex size-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                  {user.name[0]?.toUpperCase()}
                </span>
              )}
              {collapsed && <Tip>{user.name}</Tip>}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{user.name}</p>
                <p className="truncate text-[11px] text-brand-300">
                  {user.role === "admin" ? "Administrador" : "Gestora"} · {user.email}
                </p>
              </div>
            )}
            <form action={signOutAction}>
              <button type="submit" className="rounded-lg p-2 text-brand-300 transition hover:bg-white/10 hover:text-white" title="Sair" aria-label="Sair">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <MobileNav user={user} scope={scope} overloaded={overloaded} unassigned={unassigned} signOutAction={signOutAction} />
    </>
  );
}

/** Dica à direita do item quando o menu está recolhido. */
function Tip({ children }: { children: ReactNode }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute top-1/2 left-full z-50 ml-3 -translate-x-1 -translate-y-1/2 rounded-lg bg-brand-950 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-lg ring-1 ring-white/10 transition group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  );
}

/** Mede o item ativo do menu e devolve a caixa onde o indicador deve ficar. */
function useSlidingPill(ref: React.RefObject<HTMLElement | null>, key: string) {
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const measure = () => {
      const el = nav.querySelector<HTMLElement>('[aria-current="page"]');
      setBox(el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [ref, key]);

  // Só anima depois do primeiro posicionamento (evita o indicador "voar" ao abrir a página).
  useEffect(() => {
    if (box && !animate) {
      const id = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(id);
    }
  }, [box, animate]);

  return { box, animate };
}
