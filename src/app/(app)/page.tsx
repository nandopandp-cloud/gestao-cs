import clsx from "clsx";
import Link from "next/link";
import { ArrowRight, Building2, Clock, Gauge, History, Inbox, Siren, UserPlus, UsersRound } from "lucide-react";
import { getPortfolioBreakdown, getRecentActivity, getSnapshot, type PortfolioBreakdown } from "@/lib/data";
import { portfolioLabel } from "@/lib/scope";
import { fmtHours, fmtNum, fmtPct, type Zone, ZONE_META, zoneRule } from "@/lib/capacity";
import {
  Avatar,
  ClusterBadge,
  EmptyState,
  PageHeader,
  SectionTitle,
  StatCard,
  UtilBar,
  UtilPct,
  ZONE_STYLES,
  ZoneBadge,
  ZoneIcon,
} from "@/components/ui";

export const metadata = { title: "Painel" };

export default async function DashboardPage() {
  const [snap, activity, breakdown] = await Promise.all([getSnapshot(), getRecentActivity(), getPortfolioBreakdown()]);
  const { team, settings, clusters, scope } = snap;
  const user = scope.user;
  const consolidated = scope.isAdmin && scope.portfolioId == null;
  const overloaded = snap.collaborators.filter((c) => c.zone === "vermelha");
  const ranking = [...snap.collaborators].sort((a, b) => b.utilization - a.utilization);
  const today = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${today} · ${portfolioLabel(scope.portfolio)}`}
        title={`Olá, ${user.firstName}!`}
        description="Visão consolidada da capacidade do time de Sucesso do Cliente e da cobertura da carteira."
        actions={
          <>
            <Link href="/distribuicao" className="btn btn-secondary">
              Distribuir clientes
            </Link>
            <Link href="/simulador" className="btn btn-primary">
              Simular cenário <ArrowRight className="size-4" />
            </Link>
          </>
        }
      />

      {overloaded.length > 0 && (
        <div role="alert" className="relative overflow-hidden rounded-2xl border border-rose-300 bg-gradient-to-r from-rose-600 to-rose-500 p-5 text-white shadow-lg shadow-rose-600/20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="flex size-12 shrink-0 animate-pulse items-center justify-center rounded-2xl bg-white/20">
              <Siren className="size-6" />
            </span>
            <div className="flex-1">
              <p className="text-lg font-extrabold">
                Sobrecarga: {overloaded.length} colaboradora{overloaded.length > 1 ? "s" : ""} na Zona Vermelha
              </p>
              <p className="mt-0.5 text-sm text-rose-50">
                {overloaded.map((c) => `${c.name} (${fmtPct(c.utilization)})`).join(" · ")}. {ZONE_META.vermelha.action} O ideal é o
                time receber novas colaboradoras para distribuir a carteira de forma saudável.
              </p>
            </div>
            <Link href="/equipe?zona=vermelha" className="btn shrink-0 bg-white text-rose-700 hover:bg-rose-50">
              Ver detalhes
            </Link>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Clientes na carteira"
          value={team.clientCount}
          icon={<Building2 className="size-4" />}
          hint={
            team.unassignedCount > 0 ? (
              <Link href="/distribuicao" className="font-semibold text-amber-700 hover:underline">
                {team.unassignedCount} sem responsável ({fmtHours(team.unassignedHours)}/sem)
              </Link>
            ) : (
              "Todos com responsável"
            )
          }
        />
        <StatCard
          label="Demanda da carteira"
          value={
            <>
              {fmtNum(team.demand)}
              <span className="text-lg text-muted">h/sem</span>
            </>
          }
          icon={<Clock className="size-4" />}
          hint={`${fmtNum(team.demandMonthly)}h por mês (${fmtNum(settings.weeksPerMonth)} semanas)`}
        />
        <StatCard
          label="Capacidade do time"
          value={
            <>
              {fmtNum(team.capacity)}
              <span className="text-lg text-muted">h/sem</span>
            </>
          }
          icon={<Gauge className="size-4" />}
          hint={
            <span>
              Utilização geral <UtilPct utilization={team.utilization} zone={team.zone} /> · {team.headcount} colaboradora
              {team.headcount === 1 ? "" : "s"}
            </span>
          }
        />
        <StatCard
          tone="brand"
          label="Time ideal (zona verde)"
          value={
            <>
              {team.headcountHealthy}
              <span className="text-lg text-brand-300"> pessoas</span>
            </>
          }
          icon={<UsersRound className="size-4" />}
          hint={
            team.gap > 0
              ? `Faltam ${team.gap} para operar com saúde`
              : team.gap < 0
                ? `Folga de ${-team.gap} pessoa${team.gap === -1 ? "" : "s"} na operação`
                : "Time exatamente dimensionado"
          }
        />
      </div>

      <Coverage snap={snap} />

      {consolidated && <BreakdownTable breakdown={breakdown} settings={settings} />}

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card p-6">
          <SectionTitle
            title="Utilização por colaboradora"
            description={`Capacidade padrão: ${settings.hoursPerDay}h/dia × ${settings.daysPerWeek} dias = ${fmtHours(team.standardCapacity)} por semana.`}
            actions={
              <Link href="/equipe" className="btn btn-ghost btn-sm">
                Ver equipe <ArrowRight className="size-3.5" />
              </Link>
            }
          />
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
            <ul className="space-y-4">
              {ranking.map((c) => (
                <li key={c.id}>
                  <Link href={`/equipe/${c.id}`} className="group flex items-center gap-3">
                    <Avatar name={c.name} src={c.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-bold group-hover:text-brand-700">{c.name}</span>
                        <span className="shrink-0 text-xs text-muted">
                          {fmtHours(c.allocated)} / {fmtHours(c.capacity)} · <UtilPct utilization={c.utilization} zone={c.zone} />
                        </span>
                      </div>
                      <UtilBar utilization={c.utilization} zone={c.zone} settings={settings} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-6">
          <SectionTitle title="Faixas de governança" description="Rubrica de decisão para novos contratos." />
          <div className="space-y-3">
            {(["verde", "amarela", "vermelha"] as Zone[]).map((z) => (
              <Link
                key={z}
                href={`/equipe?zona=${z}`}
                className={clsx(
                  "flex items-start gap-3 rounded-xl border p-4 transition hover:shadow-md",
                  ZONE_STYLES[z].border,
                  ZONE_STYLES[z].bg,
                )}
              >
                <span className={clsx("mt-0.5 rounded-lg bg-white p-1.5", ZONE_STYLES[z].text)}>
                  <ZoneIcon zone={z} className="size-4" />
                </span>
                <div className="flex-1">
                  <div className="flex items-baseline justify-between">
                    <p className={clsx("font-extrabold", ZONE_STYLES[z].text)}>
                      {ZONE_META[z].label} <span className="text-xs font-semibold opacity-80">({zoneRule(z, settings)})</span>
                    </p>
                    <span className={clsx("text-2xl font-extrabold tabular-nums", ZONE_STYLES[z].text)}>{team.zoneCounts[z]}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-soft">{ZONE_META[z].action}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="p-6 pb-2">
          <SectionTitle
            title="Capacidade por cluster"
            description={`Quantos clientes de cada cluster uma colaboradora de ${fmtHours(team.standardCapacity)}/semana consegue atender.`}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-y border-line bg-canvas/60 text-left text-xs font-bold tracking-wide text-muted uppercase">
                <th className="px-6 py-3">Cluster</th>
                <th className="px-4 py-3 text-right">Horas/semana</th>
                <th className="px-4 py-3 text-right">Horas/mês</th>
                <th className="px-4 py-3 text-right">Clientes</th>
                <th className="px-4 py-3 text-right">Demanda/sem</th>
                <th className="px-4 py-3">Peso na demanda</th>
                <th className="px-4 py-3 text-right">Por colaboradora (verde)</th>
                <th className="px-6 py-3 text-right">Por colaboradora (100%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {clusters.map((c) => (
                <tr key={c.id} className="hover:bg-brand-50/40">
                  <td className="px-6 py-3.5">
                    <ClusterBadge name={c.name} color={c.color} />
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums">{fmtHours(c.weeklyHours)}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-ink-soft">{fmtHours(c.monthlyHours)}</td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums">{c.clientCount}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums">{fmtHours(c.totalWeeklyHours)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-brand-50">
                        <div className="h-full rounded-full" style={{ width: `${c.share}%`, backgroundColor: c.color }} />
                      </div>
                      <span className="text-xs text-muted tabular-nums">{fmtPct(c.share)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <span className="chip bg-emerald-50 text-emerald-700">
                      {c.fitHealthy} cliente{c.fitHealthy === 1 ? "" : "s"}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right text-ink-soft tabular-nums">
                    {c.fitMax} cliente{c.fitMax === 1 ? "" : "s"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-6">
        <SectionTitle title="Atividade recente" description="Últimas alterações feitas na plataforma." />
        {activity.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl bg-canvas p-4 text-sm text-muted">
            <Inbox className="size-4" /> Nenhuma alteração registrada ainda.
          </div>
        ) : (
          <ol className="relative space-y-4 border-l border-line pl-5">
            {activity.map((a) => (
              <li key={a.id} className="relative">
                <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-white bg-brand-400" />
                <p className="text-sm text-ink">{a.description}</p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                  <History className="size-3" />
                  {a.actorName ?? a.actorEmail}
                  {consolidated && a.portfolioName ? ` · ${a.portfolioName}` : ""} ·{" "}
                  {new Date(a.createdAt).toLocaleString("pt-BR", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "America/Sao_Paulo",
                  })}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function BreakdownTable({ breakdown, settings }: { breakdown: PortfolioBreakdown; settings: Awaited<ReturnType<typeof getSnapshot>>["settings"] }) {
  return (
    <section className="card overflow-hidden">
      <div className="p-6 pb-2">
        <SectionTitle title="Comparativo entre carteiras" description="Cobertura e saúde de cada carteira. Use o seletor no menu para entrar em uma delas." />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-y border-line bg-canvas/60 text-left text-xs font-bold tracking-wide text-muted uppercase">
              <th className="px-6 py-3">Carteira</th>
              <th className="px-4 py-3 text-right">Clientes</th>
              <th className="px-4 py-3 text-right">Demanda/sem</th>
              <th className="px-4 py-3 text-right">Colaboradoras</th>
              <th className="px-4 py-3 text-right">Capacidade/sem</th>
              <th className="px-4 py-3">Utilização</th>
              <th className="px-6 py-3 text-right">Time ideal (verde)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {breakdown.map(({ portfolio, team }) => (
              <tr key={portfolio.id} className="hover:bg-brand-50/40">
                <td className="px-6 py-3.5">
                  <p className="font-bold">{portfolio.name}</p>
                  <p className="text-xs text-muted">{portfolio.managerName ?? "Sem gestora"}</p>
                </td>
                <td className="px-4 py-3.5 text-right tabular-nums">
                  {team.clientCount}
                  {team.unassignedCount > 0 && <span className="block text-[11px] text-amber-700">{team.unassignedCount} sem responsável</span>}
                </td>
                <td className="px-4 py-3.5 text-right font-semibold tabular-nums">{fmtHours(team.demand)}</td>
                <td className="px-4 py-3.5 text-right tabular-nums">
                  {team.headcount}
                  {team.zoneCounts.vermelha > 0 && <span className="block text-[11px] font-bold text-rose-600">{team.zoneCounts.vermelha} em sobrecarga</span>}
                </td>
                <td className="px-4 py-3.5 text-right tabular-nums">{fmtHours(team.capacity)}</td>
                <td className="px-4 py-3.5">
                  {team.capacity > 0 ? (
                    <div className="flex min-w-40 items-center gap-2">
                      <UtilBar utilization={team.utilization} zone={team.zone} settings={settings} className="flex-1" showMarkers={false} />
                      <UtilPct utilization={team.utilization} zone={team.zone} className="w-12 text-right text-xs" />
                    </div>
                  ) : (
                    <span className="text-xs text-muted">{team.demand > 0 ? "Sem time cadastrado" : "—"}</span>
                  )}
                </td>
                <td className="px-6 py-3.5 text-right">
                  <span className="font-extrabold tabular-nums">{team.headcountHealthy}</span>
                  {team.gap > 0 ? (
                    <span className="ml-2 chip bg-rose-50 text-rose-700">faltam {team.gap}</span>
                  ) : team.demand > 0 ? (
                    <span className="ml-2 chip bg-emerald-50 text-emerald-700">coberta</span>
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

function Coverage({ snap }: { snap: Awaited<ReturnType<typeof getSnapshot>> }) {
  const { team, settings } = snap;
  const total = Math.max(team.headcount, team.headcountHealthy, 1);
  const people = Array.from({ length: total }, (_, i) => {
    if (i < Math.min(team.headcount, team.headcountHealthy)) return "ok";
    if (i < team.headcount) return "extra";
    return "missing";
  });

  return (
    <section className="card relative overflow-hidden p-6 sm:p-8">
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-brand-100/60 blur-3xl" />
      <div className="relative grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-brand-500 uppercase">Cobertura da carteira</p>
          <h2 className="mt-2 text-2xl leading-snug font-extrabold text-ink">
            {team.demand === 0 ? (
              "Cadastre clientes para calcular quantas colaboradoras cobrem a carteira."
            ) : (
              <>
                Para atender <span className="text-brand-600">{fmtHours(team.demand)}/semana</span> com saúde, o time precisa de{" "}
                <span className="text-brand-600">{team.headcountHealthy} colaboradora{team.headcountHealthy === 1 ? "" : "s"}</span>.
              </>
            )}
          </h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Metric label="Time atual" value={team.headcount} hint={`${fmtHours(team.capacity)}/sem`} />
            <Metric label={`Mínimo a 100%`} value={team.headcountMax} hint="sem folga nenhuma" />
            <Metric
              label={`Saudável (≤ ${fmtNum(settings.greenMax)}%)`}
              value={team.headcountHealthy}
              hint={team.gap > 0 ? `faltam ${team.gap}` : "time coberto"}
              highlight={team.gap > 0 ? "vermelha" : "verde"}
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap gap-2">
            {people.map((kind, i) => (
              <span
                key={i}
                className={clsx(
                  "flex size-10 items-center justify-center rounded-xl text-xs font-bold",
                  kind === "ok" && "bg-brand-600 text-white",
                  kind === "extra" && "bg-emerald-100 text-emerald-700",
                  kind === "missing" && "border-2 border-dashed border-rose-300 bg-rose-50 text-rose-500",
                )}
                title={kind === "ok" ? "Colaboradora necessária" : kind === "extra" ? "Folga" : "Vaga a contratar"}
              >
                {kind === "missing" ? "+" : i + 1}
              </span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded bg-brand-600" /> Necessárias e já no time
            </span>
            {team.gap < 0 && (
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-emerald-100" /> Folga para absorver novos contratos
              </span>
            )}
            {team.gap > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded border-2 border-dashed border-rose-300" /> Reforço recomendado
              </span>
            )}
          </div>
          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="font-semibold text-ink-soft">Utilização geral do time</span>
              <ZoneBadge zone={team.zone} />
            </div>
            <UtilBar utilization={team.utilization} zone={team.zone} settings={settings} className="h-3" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value, hint, highlight }: { label: string; value: number; hint: string; highlight?: Zone }) {
  return (
    <div
      className={clsx(
        "rounded-xl border p-3.5",
        highlight ? clsx(ZONE_STYLES[highlight].border, ZONE_STYLES[highlight].bg) : "border-line bg-canvas/50",
      )}
    >
      <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{label}</p>
      <p className={clsx("mt-1 text-2xl font-extrabold tabular-nums", highlight && ZONE_STYLES[highlight].text)}>{value}</p>
      <p className="text-xs text-muted">{hint}</p>
    </div>
  );
}
