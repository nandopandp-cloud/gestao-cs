"use client";

import clsx from "clsx";
import { ArrowRight, Minus, Plus, RotateCcw, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import {
  type Client,
  clientHours,
  type ClusterStats,
  type CollaboratorStats,
  fmtHours,
  fmtNum,
  fmtPct,
  planDistribution,
  type Settings,
  type TeamStats,
  utilizationOf,
  zoneFor,
  ZONE_META,
} from "@/lib/capacity";
import { ClusterBadge, UtilBar, UtilPct, ZONE_STYLES, ZoneBadge, ZoneIcon } from "@/components/ui";

const EPS = 1e-9;

function Stepper({ value, onChange, min = 0, max = 999 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-line bg-white">
      <button type="button" className="p-2 text-muted hover:text-brand-700 disabled:opacity-30" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Diminuir">
        <Minus className="size-4" />
      </button>
      <input
        inputMode="numeric"
        className="w-12 bg-transparent text-center text-sm font-extrabold tabular-nums outline-none"
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, "") || "0", 10);
          onChange(Math.min(max, Math.max(min, n)));
        }}
      />
      <button type="button" className="p-2 text-muted hover:text-brand-700 disabled:opacity-30" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Aumentar">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function Simulator({
  clusters,
  collaborators,
  clients,
  settings,
  team,
}: {
  clusters: ClusterStats[];
  collaborators: CollaboratorStats[];
  clients: Client[];
  settings: Settings;
  team: TeamStats;
}) {
  const [newClients, setNewClients] = useState<Record<number, number>>({});
  const [hires, setHires] = useState(0);
  const [includeUnassigned, setIncludeUnassigned] = useState(true);

  const clusterById = useMemo(() => new Map(clusters.map((c) => [c.id, c])), [clusters]);
  const std = settings.hoursPerDay * settings.daysPerWeek;
  const healthy = (std * settings.greenMax) / 100;

  const sim = useMemo(() => {
    const addedHours = clusters.reduce((s, c) => s + (newClients[c.id] ?? 0) * c.weeklyHours, 0);
    const addedCount = clusters.reduce((s, c) => s + (newClients[c.id] ?? 0), 0);
    const demand = team.demand + addedHours;
    const capacity = team.capacity + hires * std;
    const utilization = utilizationOf(demand, capacity);
    const headcount = team.headcount + hires;
    const headcountHealthy = healthy > 0 ? Math.ceil(demand / healthy - EPS) : 0;

    // Distribuição projetada (novos + opcionalmente os sem responsável)
    const pending = [
      ...clusters.flatMap((c) => Array.from({ length: newClients[c.id] ?? 0 }, (_, i) => ({ id: `new:${c.id}:${i}`, hours: c.weeklyHours }))),
      ...(includeUnassigned ? clients.filter((c) => !c.collaboratorId).map((c) => ({ id: c.id, hours: clientHours(c, clusterById) })) : []),
    ];
    const teamLoad = [
      ...collaborators.map((c) => ({ id: c.id, capacity: c.capacity, allocated: c.allocated })),
      ...Array.from({ length: hires }, (_, i) => ({ id: `hire:${i}`, capacity: std, allocated: 0 })),
    ];
    const plan = planDistribution(pending, teamLoad, settings.greenMax);
    const hoursById = new Map(pending.map((p) => [p.id, p.hours]));
    const leftoverHours = plan.leftover.reduce((s, id) => s + (hoursById.get(id) ?? 0), 0);
    const extraNeeded = leftoverHours > 0 ? Math.ceil(leftoverHours / healthy - EPS) : 0;

    return {
      addedHours,
      addedCount,
      demand,
      capacity,
      utilization,
      zone: zoneFor(utilization, settings),
      headcount,
      headcountHealthy,
      gap: headcountHealthy - headcount,
      plan,
      pendingCount: pending.length,
      leftoverHours,
      extraNeeded,
      teamLoad,
    };
  }, [clusters, newClients, hires, includeUnassigned, team, std, healthy, clients, clusterById, collaborators, settings]);

  const reset = () => {
    setNewClients({});
    setHires(0);
  };
  const dirty = hires > 0 || Object.values(newClients).some(Boolean);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        {/* Entradas */}
        <section className="card h-fit p-6 xl:sticky xl:top-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Cenário</h2>
            {dirty && (
              <button className="btn btn-ghost btn-sm" onClick={reset}>
                <RotateCcw className="size-3.5" /> Limpar
              </button>
            )}
          </div>

          <p className="mt-5 label">Novos clientes</p>
          <div className="space-y-2.5">
            {clusters.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3">
                <div>
                  <ClusterBadge name={c.name} color={c.color} />
                  <span className="ml-2 text-xs text-muted">{fmtHours(c.weeklyHours)}/sem</span>
                </div>
                <Stepper value={newClients[c.id] ?? 0} onChange={(n) => setNewClients((s) => ({ ...s, [c.id]: n }))} />
              </div>
            ))}
          </div>

          <p className="mt-6 label">Novas contratações</p>
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm text-ink-soft">
              <UserPlus className="size-4 text-brand-500" /> Colaboradoras ({fmtHours(std)}/sem cada)
            </span>
            <Stepper value={hires} onChange={setHires} max={50} />
          </div>

          <label className="mt-6 flex cursor-pointer items-start gap-2 rounded-xl bg-canvas p-3 text-sm text-ink-soft">
            <input type="checkbox" className="mt-0.5 size-4 accent-brand-600" checked={includeUnassigned} onChange={(e) => setIncludeUnassigned(e.target.checked)} />
            Incluir na distribuição os {team.unassignedCount} cliente(s) atualmente sem responsável
          </label>

          {sim.addedCount > 0 && (
            <p className="mt-4 text-xs text-muted">
              +{sim.addedCount} cliente(s) = +{fmtHours(sim.addedHours)}/sem (+{fmtHours(sim.addedHours * settings.weeksPerMonth)}/mês)
            </p>
          )}
        </section>

        {/* Resultado */}
        <div className="space-y-6">
          <section className={clsx("card overflow-hidden", sim.gap > 0 && "border-rose-200")}>
            <div className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <Compare label="Demanda semanal" before={fmtHours(team.demand)} after={fmtHours(sim.demand)} changed={sim.addedHours !== 0} />
              <Compare label="Capacidade do time" before={fmtHours(team.capacity)} after={fmtHours(sim.capacity)} changed={hires > 0} />
              <Compare
                label="Utilização geral"
                before={<UtilPct utilization={team.utilization} zone={team.zone} />}
                after={<UtilPct utilization={sim.utilization} zone={sim.zone} />}
                changed={dirty}
              />
            </div>
            <div className={clsx("flex flex-col gap-4 p-6 sm:flex-row sm:items-center", sim.gap > 0 ? "bg-rose-50" : "bg-emerald-50/60")}>
              <div className="flex-1">
                <p className={clsx("text-xs font-bold tracking-wide uppercase", sim.gap > 0 ? "text-rose-600" : "text-emerald-700")}>Veredito</p>
                <p className="mt-1 text-lg leading-snug font-extrabold">
                  {sim.gap > 0 ? (
                    <>
                      Para operar na Zona Verde, o time precisa de <span className="text-rose-600">{sim.headcountHealthy} colaboradoras</span> — faltam{" "}
                      <span className="text-rose-600">{sim.gap}</span>.
                    </>
                  ) : (
                    <>
                      O time de <span className="text-emerald-700">{sim.headcount}</span> colaboradora{sim.headcount === 1 ? "" : "s"} cobre a demanda na
                      Zona Verde{sim.gap < 0 ? ` com folga de ${-sim.gap}` : ""}.
                    </>
                  )}
                </p>
                <p className="mt-1 text-sm text-muted">{ZONE_META[sim.zone].action}</p>
              </div>
              <ZoneBadge zone={sim.zone} size="md" />
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-extrabold">Distribuição projetada</h2>
            <p className="mt-0.5 text-sm text-muted">
              {sim.pendingCount === 0
                ? "Adicione clientes no cenário para ver como eles seriam distribuídos."
                : `${sim.plan.assignments.length} de ${sim.pendingCount} cliente(s) cabem no time mantendo todos na Zona Verde.`}
            </p>

            {sim.plan.leftover.length > 0 && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                <b>
                  {sim.plan.leftover.length} cliente(s) sem espaço ({fmtHours(sim.leftoverHours)}/sem).
                </b>{" "}
                Seriam necessárias mais <b>{sim.extraNeeded}</b> colaboradora(s) para absorvê-los de forma adequada.
                <button className="ml-2 font-bold underline" onClick={() => setHires((h) => h + sim.extraNeeded)}>
                  Simular contratação
                </button>
              </div>
            )}

            <ul className="mt-5 space-y-3.5">
              {sim.teamLoad.map((t) => {
                const col = collaborators.find((c) => c.id === t.id);
                const before = utilizationOf(t.allocated, t.capacity);
                const afterLoad = sim.plan.load.get(t.id) ?? t.allocated;
                const after = utilizationOf(afterLoad, t.capacity);
                const za = zoneFor(after, settings);
                const received = sim.plan.assignments.filter((a) => a.collaboratorId === t.id).length;
                return (
                  <li key={t.id} className="grid items-center gap-3 sm:grid-cols-[180px_1fr_150px]">
                    <div className="truncate text-sm font-bold">
                      {col?.name ?? <span className="text-brand-600">Nova contratação {Number(t.id.split(":")[1]) + 1}</span>}
                      {received > 0 && <span className="ml-1.5 chip bg-brand-50 px-1.5 text-[10px] text-brand-700">+{received}</span>}
                    </div>
                    <UtilBar
                      utilization={before}
                      zone={zoneFor(before, settings)}
                      settings={settings}
                      preview={after !== before ? { utilization: after, zone: za } : null}
                    />
                    <div className="flex items-center justify-end gap-1.5 text-xs">
                      <span className="text-muted tabular-nums">{fmtPct(before)}</span>
                      {after !== before && (
                        <>
                          <ArrowRight className="size-3 text-muted" />
                          <span className={clsx("inline-flex items-center gap-1 font-extrabold tabular-nums", ZONE_STYLES[za].text)}>
                            <ZoneIcon zone={za} />
                            {fmtPct(after)}
                          </span>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>

      <PortfolioBuilder clusters={clusters} settings={settings} />
    </div>
  );
}

function Compare({ label, before, after, changed }: { label: string; before: React.ReactNode; after: React.ReactNode; changed: boolean }) {
  return (
    <div className="p-5">
      <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{label}</p>
      <div className="mt-1.5 flex items-baseline gap-2 text-xl font-extrabold tabular-nums">
        {changed ? (
          <>
            <span className="text-base text-muted line-through decoration-1">{before}</span>
            <ArrowRight className="size-4 self-center text-muted" />
            <span>{after}</span>
          </>
        ) : (
          <span>{before}</span>
        )}
      </div>
    </div>
  );
}

/** Monta o mix de clusters de uma carteira individual e mostra a zona resultante. */
function PortfolioBuilder({ clusters, settings }: { clusters: ClusterStats[]; settings: Settings }) {
  const [mix, setMix] = useState<Record<number, number>>({});
  const [hpd, setHpd] = useState(settings.hoursPerDay);
  const capacity = hpd * settings.daysPerWeek;
  const hours = clusters.reduce((s, c) => s + (mix[c.id] ?? 0) * c.weeklyHours, 0);
  const count = clusters.reduce((s, c) => s + (mix[c.id] ?? 0), 0);
  const util = utilizationOf(hours, capacity);
  const zone = zoneFor(util, settings);
  const greenRoom = (capacity * settings.greenMax) / 100 - hours;

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold">Montar carteira de uma colaboradora</h2>
          <p className="mt-0.5 text-sm text-muted">Combine clusters e veja se a carteira fica adequada antes de atribuir.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          Jornada
          <select className="input w-auto py-1.5" value={hpd} onChange={(e) => setHpd(Number(e.target.value))}>
            {[4, 5, 6, 7, 8].map((h) => (
              <option key={h} value={h}>
                {h}h/dia ({fmtHours(h * settings.daysPerWeek)}/sem)
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="grid gap-3 sm:grid-cols-2">
          {clusters.map((c) => {
            const canAdd = Math.max(0, Math.floor(greenRoom / c.weeklyHours + EPS));
            return (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3.5">
                <div>
                  <ClusterBadge name={c.name} color={c.color} />
                  <p className="mt-1 text-xs text-muted">
                    {fmtHours(c.weeklyHours)}/sem · {canAdd > 0 ? `ainda cabem +${canAdd} na verde` : "sem espaço na verde"}
                  </p>
                </div>
                <Stepper value={mix[c.id] ?? 0} onChange={(n) => setMix((s) => ({ ...s, [c.id]: n }))} max={40} />
              </div>
            );
          })}
        </div>
        <div className={clsx("rounded-2xl border-2 p-5", ZONE_STYLES[zone].border, ZONE_STYLES[zone].bg)}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-ink-soft">{count} cliente(s)</span>
            <ZoneBadge zone={zone} />
          </div>
          <p className={clsx("mt-3 text-4xl font-extrabold tabular-nums", ZONE_STYLES[zone].text)}>{fmtPct(util)}</p>
          <p className="text-sm text-muted">
            {fmtHours(hours)} de {fmtHours(capacity)} por semana · {fmtNum(hours * settings.weeksPerMonth)}h/mês
          </p>
          <UtilBar utilization={util} zone={zone} settings={settings} className="mt-4 h-3 bg-white" />
          <p className="mt-3 text-xs text-ink-soft">{ZONE_META[zone].action}</p>
        </div>
      </div>
    </section>
  );
}
