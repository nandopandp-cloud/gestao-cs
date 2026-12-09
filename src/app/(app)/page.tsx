import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChartNoAxesColumnIncreasing, Goal, Layers, Siren, UserPlus, Users, Zap } from "lucide-react";
import { getPortfolioBreakdown, getSnapshot, type PortfolioBreakdown } from "@/lib/data";
import { portfolioLabel } from "@/lib/scope";
import { fmtHours, fmtNum, fmtPct, type Zone, ZONE_META, zoneRule } from "@/lib/capacity";
import { Avatar, ClusterBadge, EmptyState, PageHeader, PanelHeader, UtilBar, UtilPct, ZONE_STYLES, ZoneBadge } from "@/components/ui";

export const metadata = { title: "Painel" };

type Snapshot = Awaited<ReturnType<typeof getSnapshot>>;

export default async function DashboardPage() {
  const [snap, breakdown] = await Promise.all([getSnapshot(), getPortfolioBreakdown()]);
  const { team, settings, clusters, scope } = snap;
  const consolidated = scope.isAdmin && scope.portfolioId == null;
  const overloaded = snap.collaborators.filter((c) => c.zone === "vermelha");
  const ranking = [...snap.collaborators].sort((a, b) => b.utilization - a.utilization);
  const today = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${today} · ${portfolioLabel(scope.portfolio)}`}
        title={`Olá, ${scope.user.firstName}!`}
        description="Visão consolidada da capacidade do time de Sucesso do Cliente e da cobertura da carteira."
        actions={
          <>
            <Link href="/distribuicao" className="btn btn-secondary shadow-sm">
              Distribuir clientes
            </Link>
            <Link href="/simulador" className="btn btn-primary">
              Simular cenário <ArrowRight className="size-4" />
            </Link>
          </>
        }
      />

      {overloaded.length > 0 && (
        <div
          role="alert"
          className="flex flex-col gap-4 rounded-2xl border border-rose-200/70 bg-gradient-to-r from-rose-50 to-rose-100/60 p-5 sm:flex-row sm:items-center"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-rose-500 text-white shadow-sm shadow-rose-500/30">
            <Siren className="size-6" strokeWidth={1.8} />
          </span>
          <div className="flex-1">
            <p className="text-base font-bold text-rose-700">
              Sobrecarga: {overloaded.length} colaboradora{overloaded.length > 1 ? "s" : ""} na Zona Vermelha
            </p>
            <p className="mt-0.5 text-sm text-ink-soft">
              <span className="text-rose-600">{overloaded.map((c) => `${c.name} (${fmtPct(c.utilization)})`).join(", ")}</span>.{" "}
              {ZONE_META.vermelha.action}
            </p>
          </div>
          <Link href="/equipe?zona=vermelha" className="btn shrink-0 border border-rose-200 bg-white text-rose-700 shadow-sm hover:bg-rose-50">
            Ver detalhes
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={<Users />}
          label="Clientes na carteira"
          value={team.clientCount}
          hint={
            team.unassignedCount > 0 ? (
              <Link href="/distribuicao" className="text-amber-600 hover:underline">
                {team.unassignedCount} sem responsável ({fmtHours(team.unassignedHours)}/sem)
              </Link>
            ) : (
              "Todos com responsável"
            )
          }
        />
        <Kpi
          icon={<Layers />}
          label="Demanda da carteira"
          value={fmtHours(team.demand)}
          unit="/sem"
          hint={`${fmtNum(team.demandMonthly)}h por mês (${fmtNum(settings.weeksPerMonth)} semanas)`}
        />
        <Kpi
          icon={<Zap />}
          label="Capacidade do time"
          value={fmtHours(team.capacity)}
          unit="/sem"
          hint={
            <>
              Utilização geral <span className="font-bold text-brand-600 tabular-nums">{fmtPct(team.utilization)}</span>
            </>
          }
        />
        <Kpi
          highlight
          icon={<Goal />}
          label="Time ideal (Zona Verde)"
          value={team.headcountHealthy}
          unit={team.headcountHealthy === 1 ? "pessoa" : "pessoas"}
          hint={
            team.gap > 0
              ? `${team.gap === 1 ? "Falta" : "Faltam"} ${team.gap} para operar com saúde`
              : team.gap < 0
                ? `Folga de ${-team.gap} pessoa${team.gap === -1 ? "" : "s"} na operação`
                : "Time exatamente dimensionado"
          }
        />
      </div>

      <Coverage snap={snap} />

      {consolidated && <BreakdownTable breakdown={breakdown} settings={settings} />}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="card p-6">
          <PanelHeader
            icon={<ChartNoAxesColumnIncreasing />}
            title="Utilização por colaboradora"
            description={`Capacidade padrão: ${settings.hoursPerDay}h/dia × ${settings.daysPerWeek} dias = ${fmtHours(team.standardCapacity)} por semana.`}
            actions={
              <Link href="/equipe" className="mt-1 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                Ver equipe <ArrowRight className="size-3.5" />
              </Link>
            }
          />
          <div className="mt-5 border-t border-line pt-5">
            {ranking.length === 0 ? (
              <EmptyState
                icon={<UserPlus className="size-6" />}
                title="Nenhuma colaboradora cadastrada"
                text="Cadastre o time para acompanhar a utilização de cada pessoa."
                action={
                  <Link href="/equipe" className="btn btn-primary">
                    Cadastrar equipe
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-5">
                {ranking.map((c) => (
                  <li key={c.id}>
                    <Link href={`/equipe/${c.id}`} className="group flex items-center gap-4">
                      <Avatar name={c.name} src={c.avatarUrl} size="md" className="size-9" />
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex items-baseline justify-between gap-2">
                          <span className="truncate text-[15px] font-semibold text-ink group-hover:text-brand-700">{c.name}</span>
                          <span className="shrink-0 text-sm text-muted tabular-nums">
                            {fmtHours(c.allocated)} / {fmtHours(c.capacity)} ·{" "}
                            <UtilPct utilization={c.utilization} zone={c.zone} className="font-bold" />
                          </span>
                        </div>
                        <UtilBar utilization={c.utilization} zone={c.zone} settings={settings} tone="brand" className="h-2" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="card p-6">
          <PanelHeader icon={<Layers />} title="Faixas de governança" description="Rubrica de decisão para novos contratos." />
          <div className="mt-5 space-y-2.5">
            {(["verde", "amarela", "vermelha"] as Zone[]).map((z) => {
              const count = team.zoneCounts[z];
              const alert = z === "vermelha" && count > 0;
              return (
                <Link
                  key={z}
                  href={`/equipe?zona=${z}`}
                  title={ZONE_META[z].action}
                  className={clsx(
                    "flex items-center gap-3.5 rounded-xl px-4 py-3 transition",
                    alert ? "bg-rose-50 hover:bg-rose-100/70" : "bg-canvas hover:bg-brand-50",
                  )}
                >
                  <span className={clsx("size-2 rounded-full", ZONE_STYLES[z].dot)} />
                  <span className="flex-1 text-sm">
                    <span className="font-semibold text-ink">{ZONE_META[z].label}</span>{" "}
                    <span className="text-muted">({zoneRule(z, settings)})</span>
                  </span>
                  <span className={clsx("text-lg font-bold tabular-nums", alert ? "text-rose-600" : "text-ink")}>{count}</span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      <section className="card p-6">
        <PanelHeader
          icon={<Layers />}
          title="Capacidade por cluster"
          description={`Quantos clientes de cada cluster uma colaboradora de ${fmtHours(team.standardCapacity)}/semana consegue atender.`}
        />
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="text-xs font-semibold text-ink-soft">
                <Th first>Cluster</Th>
                <Th>Horas/semana</Th>
                <Th>Horas/mês</Th>
                <Th>Clientes</Th>
                <Th>Demanda/sem</Th>
                <Th>Peso na demanda</Th>
                <Th>
                  Por colaboradora
                  <br />
                  (Verde)
                </Th>
                <Th last>
                  Por colaboradora
                  <br />
                  (100%)
                </Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {clusters.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-3.5">
                    <ClusterBadge name={c.name} color={c.color} />
                  </td>
                  <td className="px-3 py-3.5 text-center font-semibold tabular-nums">{fmtHours(c.weeklyHours)}</td>
                  <td className="px-3 py-3.5 text-center text-ink-soft tabular-nums">{fmtHours(c.monthlyHours)}</td>
                  <td className="px-3 py-3.5 text-center font-semibold tabular-nums">{c.clientCount}</td>
                  <td className="px-3 py-3.5 text-center text-ink-soft tabular-nums">{fmtHours(c.totalWeeklyHours)}</td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center justify-center gap-3">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full" style={{ width: `${c.share}%`, backgroundColor: c.color }} />
                      </div>
                      <span className="w-9 text-right text-xs text-muted tabular-nums">{fmtPct(c.share)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <span className="chip bg-emerald-50 font-medium text-emerald-700">
                      {c.fitHealthy} cliente{c.fitHealthy === 1 ? "" : "s"}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-center text-ink-soft tabular-nums">
                    {c.fitMax} cliente{c.fitMax === 1 ? "" : "s"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  unit,
  hint,
  highlight,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={clsx(
        "rounded-2xl border p-5",
        highlight ? "border-brand-200 bg-gradient-to-br from-brand-50 to-brand-100/70 shadow-sm shadow-brand-200/40" : "card",
      )}
    >
      <span className="text-brand-600 [&>svg]:size-6 [&>svg]:stroke-[1.6]">{icon}</span>
      <p className="mt-3 text-sm font-medium text-ink-soft">{label}</p>
      <p className="mt-1.5 text-3xl font-bold tracking-tight text-ink tabular-nums">
        {value}
        {unit && <span className={clsx("text-xl text-ink-soft", unit.startsWith("/") ? "font-medium" : "ml-1.5 font-bold")}>{unit}</span>}
      </p>
      {hint && <div className="mt-1.5 text-sm text-muted">{hint}</div>}
    </div>
  );
}

function Th({ children, first, last }: { children: ReactNode; first?: boolean; last?: boolean }) {
  return (
    <th
      className={clsx(
        "bg-canvas px-3 py-3 leading-tight font-semibold",
        first ? "rounded-l-xl text-left" : "text-center",
        last && "rounded-r-xl",
      )}
    >
      {children}
    </th>
  );
}

function BreakdownTable({ breakdown, settings }: { breakdown: PortfolioBreakdown; settings: Snapshot["settings"] }) {
  return (
    <section className="card p-6">
      <PanelHeader
        icon={<Layers />}
        title="Comparativo entre carteiras"
        description="Cobertura e saúde de cada carteira. Use o seletor no menu para entrar em uma delas."
      />
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="text-xs font-semibold text-ink-soft">
              <Th first>Carteira</Th>
              <Th>Clientes</Th>
              <Th>Demanda/sem</Th>
              <Th>Colaboradoras</Th>
              <Th>Capacidade/sem</Th>
              <Th>Utilização</Th>
              <Th last>Time ideal (Verde)</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {breakdown.map(({ portfolio, team }) => (
              <tr key={portfolio.id}>
                <td className="px-3 py-3.5">
                  <p className="font-semibold">{portfolio.name}</p>
                  <p className="text-xs text-muted">{portfolio.managerName ?? "Sem gestora"}</p>
                </td>
                <td className="px-3 py-3.5 text-center tabular-nums">
                  {team.clientCount}
                  {team.unassignedCount > 0 && <span className="block text-[11px] text-amber-600">{team.unassignedCount} sem responsável</span>}
                </td>
                <td className="px-3 py-3.5 text-center font-semibold tabular-nums">{fmtHours(team.demand)}</td>
                <td className="px-3 py-3.5 text-center tabular-nums">
                  {team.headcount}
                  {team.zoneCounts.vermelha > 0 && <span className="block text-[11px] text-rose-600">{team.zoneCounts.vermelha} em sobrecarga</span>}
                </td>
                <td className="px-3 py-3.5 text-center text-ink-soft tabular-nums">{fmtHours(team.capacity)}</td>
                <td className="px-3 py-3.5">
                  {team.capacity > 0 ? (
                    <div className="flex min-w-40 items-center gap-3">
                      <UtilBar
                        utilization={team.utilization}
                        zone={team.zone}
                        settings={settings}
                        tone="brand"
                        className="h-2 flex-1"
                        showMarkers={false}
                      />
                      <UtilPct utilization={team.utilization} zone={team.zone} className="w-12 text-right text-xs font-bold" />
                    </div>
                  ) : (
                    <span className="block text-center text-xs text-muted">{team.demand > 0 ? "Sem time cadastrado" : "—"}</span>
                  )}
                </td>
                <td className="px-3 py-3.5 text-center">
                  <span className="font-bold tabular-nums">{team.headcountHealthy}</span>
                  {team.gap > 0 ? (
                    <span className="ml-2 chip bg-rose-50 font-medium text-rose-600">faltam {team.gap}</span>
                  ) : team.demand > 0 ? (
                    <span className="ml-2 chip bg-emerald-50 font-medium text-emerald-700">coberta</span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Coverage({ snap }: { snap: Snapshot }) {
  const { team, settings } = snap;
  const total = Math.max(team.headcount, team.headcountHealthy, 1);
  const people = Array.from({ length: total }, (_, i) => {
    if (i < Math.min(team.headcount, team.headcountHealthy)) return "ok";
    if (i < team.headcount) return "extra";
    return "missing";
  });

  return (
    <section className="card p-6 sm:p-7">
      <PanelHeader icon={<Layers />} title="Cobertura da carteira" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <p className="max-w-md text-xl leading-snug font-semibold text-ink">
            {team.demand === 0 ? (
              "Cadastre clientes para calcular quantas colaboradoras cobrem a carteira."
            ) : (
              <>
                Para atender <span className="font-bold text-brand-600">{fmtHours(team.demand)}/semana</span> com saúde, o time precisa de{" "}
                <span className="font-bold text-brand-600">
                  {team.headcountHealthy} colaboradora{team.headcountHealthy === 1 ? "" : "s"}
                </span>
                .
              </>
            )}
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Metric label="Time atual" value={team.headcount} hint={`${fmtHours(team.capacity)}/sem`} />
            <Metric label="Mínimo a 100%" value={team.headcountMax} hint="Sem folga" />
            <Metric
              highlight
              label={`Saudável (≤${fmtNum(settings.greenMax)}%)`}
              value={team.headcountHealthy}
              hint={team.gap > 0 ? `${team.gap === 1 ? "Falta" : "Faltam"} ${team.gap}` : "Time coberto"}
            />
          </div>
        </div>

        <div className="lg:border-l lg:border-line lg:pl-8">
          <div className="flex flex-wrap gap-2.5">
            {people.map((kind, i) => (
              <span
                key={i}
                className={clsx(
                  "flex size-10 items-center justify-center rounded-full text-sm font-semibold",
                  kind === "ok" && "bg-brand-600 text-white shadow-sm shadow-brand-600/30",
                  kind === "extra" && "bg-brand-100 text-brand-700",
                  kind === "missing" && "border border-dashed border-rose-300 text-rose-400",
                )}
                title={kind === "ok" ? "Colaboradora necessária" : kind === "extra" ? "Folga" : "Vaga a contratar"}
              >
                {kind === "missing" ? "+" : i + 1}
              </span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-brand-600" /> Necessárias e já no time
            </span>
            {team.gap < 0 && (
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-brand-100" /> Folga para novos contratos
              </span>
            )}
            {team.gap > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full border border-dashed border-rose-400" /> Reforço recomendado
              </span>
            )}
          </div>
          <div className="mt-8">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink-soft">Utilização geral do time</span>
              {team.capacity > 0 && <ZoneBadge zone={team.zone} quiet />}
            </div>
            <UtilBar utilization={team.utilization} zone={team.zone} settings={settings} tone="brand" className="h-2" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value, hint, highlight }: { label: string; value: number; hint: string; highlight?: boolean }) {
  return (
    <div className={clsx("rounded-xl border p-4", highlight ? "border-brand-200 bg-brand-50" : "border-line bg-white")}>
      <p className={clsx("text-xs font-medium", highlight ? "text-brand-700" : "text-ink-soft")}>{label}</p>
      <p className={clsx("mt-1.5 text-2xl font-bold tabular-nums", highlight ? "text-brand-600" : "text-ink")}>{value}</p>
      <p className="mt-0.5 text-xs text-muted">{hint}</p>
    </div>
  );
}
