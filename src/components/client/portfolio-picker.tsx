"use client";

import { ArrowRight, FolderOpen } from "lucide-react";
import { useTransition } from "react";
import { selectPortfolio } from "@/app/actions";
import type { Portfolio } from "@/lib/scope";
import { useToast } from "./toast";

/** Cartões para o admin entrar em uma carteira (usado onde a visão consolidada não se aplica). */
export function PortfolioPicker({ portfolios, stats }: { portfolios: Portfolio[]; stats: Record<number, string> }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {portfolios.map((p) => (
        <button
          key={p.id}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await selectPortfolio(p.id);
              if (!r.ok) toast.result(r);
            })
          }
          className="card group flex items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg disabled:opacity-60"
        >
          <span className="rounded-xl bg-brand-50 p-3 text-brand-600">
            <FolderOpen className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">{p.name}</span>
            <span className="block truncate text-xs text-muted">{p.managerName ?? "Sem gestora"} · {stats[p.id]}</span>
          </span>
          <ArrowRight className="size-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
        </button>
      ))}
    </div>
  );
}
