"use client";

import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flame, UserPlus } from "lucide-react";
import { useState } from "react";
import {
  type ClusterStats,
  type CollaboratorStats,
  fmtHours,
  type Settings,
  type Zone,
  ZONE_META,
  zoneRule,
} from "@/lib/capacity";
import { Avatar, ClusterBadge, EmptyState, UtilBar, UtilPct, ZONE_STYLES, ZoneBadge } from "@/components/ui";
import { CollaboratorDialog } from "./forms";
import type { ScopeInfo } from "@/lib/scope";

const EPS = 1e-9;

export function TeamView({
  collaborators,
  clusters,
  settings,
  initialZone,
  scope,
}: {
  collaborators: CollaboratorStats[];
  clusters: ClusterStats[];
  settings: Settings;
  initialZone: Zone | null;
  scope: ScopeInfo;
}) {
  const portfolioName = (id: number) => (scope.portfolioId == null ? scope.portfolios.find((p) => p.id === id)?.name : undefined);
  const [open, setOpen] = useState(false);
  const [zone, setZone] = useState<Zone | null>(initialZone);
  const router = useRouter();

  const list = [...collaborators]
    .filter((c) => !zone || c.zone === zone)
    .sort((a, b) => b.utilization - a.utilization);

  const setFilter = (z: Zone | null) => {
    setZone(z);
    router.replace(z ? `/equipe?zona=${z}` : "/equipe", { scroll: false });
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <FilterChip active={!zone} onClick={() => setFilter(null)}>
            Todas ({collaborators.length})
          </FilterChip>
          {(["verde", "amarela", "vermelha"] as Zone[]).map((z) => (
            <FilterChip key={z} active={zone === z} onClick={() => setFilter(z)} zone={z}>
              {ZONE_META[z].short} ({collaborators.filter((c) => c.zone === z).length})
            </FilterChip>
          ))}
        </div>
        <button className="btn btn-primary" onClick={() => setOpen(true)}>
          <UserPlus className="size-4" /> Nova colaboradora
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<UserPlus className="size-6" />}
          title={collaborators.length ? "Ninguém nesta faixa" : "Monte o seu time"}
          text={
            collaborators.length
              ? "Nenhuma colaboradora está nesta faixa de governança no momento."
              : "Adicione as colaboradoras do time de CS para começar a distribuir a carteira."
          }
          action={
            !collaborators.length && (
              <button className="btn btn-primary" onClick={() => setOpen(true)}>
                <UserPlus className="size-4" /> Adicionar colaboradora
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((c) => (
            <CollaboratorCard key={c.id} c={c} clusters={clusters} settings={settings} portfolioName={portfolioName(c.portfolioId)} />
          ))}
        </div>
      )}

      <CollaboratorDialog open={open} onClose={() => setOpen(false)} settings={settings} scope={scope} />
    </>
  );
}

function FilterChip({
  active,
  onClick,
  zone,
  children,
}: {
  active: boolean;
  onClick: () => void;
  zone?: Zone;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
        active ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white text-ink-soft hover:border-brand-300",
      )}
    >
      {zone && <span className={clsx("size-2 rounded-full", ZONE_STYLES[zone].dot)} />}
      {children}
    </button>
  );
}

function CollaboratorCard({
  c,
  clusters,
  settings,
  portfolioName,
}: {
  c: CollaboratorStats;
  clusters: ClusterStats[];
  settings: Settings;
  portfolioName?: string;
}) {
  const red = c.zone === "vermelha";
  return (
    <Link
      href={`/equipe/${c.id}`}
      className={clsx(
        "card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-900/5",
        red && "border-2 border-rose-300 bg-gradient-to-b from-rose-50/80 to-white",
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar name={c.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold group-hover:text-brand-700">{c.name}</p>
          <p className="truncate text-xs text-muted">
            {portfolioName && <span className="font-bold text-brand-600">{portfolioName} · </span>}
            {c.role} · {c.hoursPerDay}h/dia × {c.daysPerWeek} dias
          </p>
        </div>
        <ZoneBadge zone={c.zone} />
      </div>

      <div className="mt-5 flex items-end justify-between">
        <div>
          <UtilPct utilization={c.utilization} zone={c.zone} className="text-3xl" />
          <p className="text-xs text-muted">
            {fmtHours(c.allocated)} de {fmtHours(c.capacity)} por semana
          </p>
        </div>
        <div className="text-right">
          <p className={clsx("text-lg font-extrabold tabular-nums", c.available < 0 ? "text-rose-600" : "text-ink")}>
            {c.available < 0 ? `−${fmtHours(-c.available)}` : fmtHours(c.available)}
          </p>
          <p className="text-xs text-muted">{c.available < 0 ? "excedente" : "disponíveis"}</p>
        </div>
      </div>
      <UtilBar utilization={c.utilization} zone={c.zone} settings={settings} className="mt-3" />

      {red && (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-600 px-3.5 py-2.5 text-xs text-white">
          <Flame className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <b>Sobrecarga de {fmtHours(-c.available)}/semana.</b> Redistribua clientes ou abra business case para reforço do time.
          </span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {clusters
          .filter((cl) => c.clusterCounts[cl.id])
          .map((cl) => (
            <ClusterBadge key={cl.id} name={`${c.clusterCounts[cl.id]} ${cl.name}`} color={cl.color} />
          ))}
        {c.clientCount === 0 && <span className="text-xs text-muted">Sem clientes na carteira</span>}
      </div>

      <div className="mt-auto pt-4">
        <div className="rounded-xl border border-line bg-canvas/50 p-3">
          <p className="mb-2 text-[11px] font-bold tracking-wide text-muted uppercase">
            Ainda cabe na zona verde ({zoneRule("verde", settings)})
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {clusters.map((cl) => {
              const fit = c.greenRoom > 0 ? Math.floor(c.greenRoom / cl.weeklyHours + EPS) : 0;
              return (
                <div key={cl.id} className={clsx("rounded-lg px-2 py-1.5 text-center", fit > 0 ? "bg-white" : "bg-transparent opacity-50")}>
                  <p className="text-base font-extrabold tabular-nums" style={{ color: fit > 0 ? cl.color : undefined }}>
                    +{fit}
                  </p>
                  <p className="truncate text-[10px] font-semibold text-muted">{cl.name}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Link>
  );
}
