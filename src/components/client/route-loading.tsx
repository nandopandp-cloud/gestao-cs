"use client";

import { usePathname } from "next/navigation";
import { BrandLoader } from "@/components/brand-loader";
import { NAV, isActive } from "./nav-items";

/**
 * Tela de carregamento entre páginas: barra fina no topo, esqueleto com o
 * formato da página e, se a espera passar de meio segundo, o loading da marca.
 */
export function RouteLoading() {
  const pathname = usePathname();
  const page = NAV.find((n) => isActive(pathname, n.href));
  const label = page ? `Carregando ${page.label === "Painel" ? "o painel" : page.label}` : "Carregando";

  return (
    <div className="no-rise relative" aria-busy>
      <div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden bg-brand-100/60">
        <span
          className="block h-full w-full origin-left bg-gradient-to-r from-brand-400 via-brand-600 to-fuchsia-400"
          style={{ animation: "progress-indeterminate 1.2s cubic-bezier(0.65,0,0.35,1) infinite" }}
        />
      </div>

      <div className="opacity-80">
        <div className="mb-6 space-y-3 sm:mb-8">
          <div className="skeleton h-3 w-40" />
          <div className="skeleton h-8 w-64 max-w-full" />
          <div className="skeleton h-4 w-[28rem] max-w-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card space-y-3 p-4 sm:p-5">
              <div className="skeleton size-6 rounded-lg" />
              <div className="skeleton h-3 w-24" />
              <div className="skeleton h-7 w-20" />
            </div>
          ))}
        </div>
        <div className="mt-5 grid gap-5 sm:mt-6 sm:gap-6 xl:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="card space-y-4 p-5 sm:p-6">
              <div className="skeleton h-5 w-48" />
              <div className="skeleton h-3 w-72 max-w-full" />
              <div className="skeleton h-36 w-full" />
            </div>
          ))}
        </div>
      </div>

      {/* Só aparece se a espera for longa, para não piscar em navegações rápidas. */}
      <div className="pointer-events-none absolute inset-x-0 top-28 flex justify-center sm:top-40" style={{ animation: "fade-in 0.35s ease-out 0.45s both" }}>
        <div className="rounded-3xl border border-white/70 bg-white/80 px-10 py-7 shadow-2xl shadow-brand-900/10 backdrop-blur-md">
          <BrandLoader label={label} />
        </div>
      </div>
    </div>
  );
}
