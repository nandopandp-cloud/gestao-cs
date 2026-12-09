import clsx from "clsx";
import type { ReactNode } from "react";
import { ChartNoAxesColumnIncreasing, Gauge, Info, Users, UsersRound, Waypoints } from "lucide-react";
import { fmtHours, fmtNum, fmtPct, zoneFor } from "@/lib/capacity";
import { periodDelta, getReport, type ReportData } from "@/lib/report";
import { fmtDate, rangeLabel, resolveRange, todayISO } from "@/lib/report-range";
import { KpiCard, PageHeader, PanelHeader, UtilPct, ZoneBadge } from "@/components/ui";
import { LineChart } from "@/components/client/line-chart";
import { ExportActions, ReportShell } from "@/components/client/report-controls";

export const metadata = { title: "Relatórios" };

const BRAND = "#7444cc";
const NEUTRAL = "#9a92b3";

export default async function ReportsPage({ searchParams }: PageProps<"/relatorios">) {
  const today = todayISO();
  const range = resolveRange(await searchParams, today);
  const data = await getReport(range);
  const { team, days, settings } = data;
  const last = days.length - 1;
  const hasData = days.length > 0;

  const served = hasData ? team.served[last] : data.live.clientCount - data.live.unassignedCount;
  const headcount = hasData ? team.headcount[last] : data.live.headcount;
  const util = hasData ? team.utilization[last] : null;
  const perPerson = headcount > 0 ? served / headcount : null;
  const perPersonSeries = team.served.map((s, i) => (team.headcount[i] > 0 ? s / team.headcount[i] : null));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Relatórios · ${data.scopeLabel}`}
        title="Evolução da equipe"
        description="Alocação das colaboradoras e clientes atendidos ao longo do tempo."
        actions={<ExportActions range={range} />}
      />

      <ReportShell range={range} today={today}>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          <span className="font-semibold text-ink-soft">{rangeLabel(range)}</span>
          {range.from < data.historyStart && (
            <>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1.5">
                <Info className="size-3.5" /> Histórico registrado desde {fmtDate(data.historyStart)}; dias anteriores não têm registro.
              </span>
            </>
          )}
          {data.weekly && (
            <>
              <span aria-hidden>·</span> Um ponto por semana
            </>
          )}
        </p>

        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <KpiCard
            icon={<Users />}
            label="Clientes atendidos"
            value={served}
            hint={<Delta value={periodDelta(team.served)} fallback={`de ${hasData ? team.clients[last] : data.live.clientCount} na carteira`} />}
          />
          <KpiCard
            icon={<UsersRound />}
            label="Colaboradoras"
            value={headcount}
            hint={<Delta value={periodDelta(team.headcount)} fallback={`Time ideal: ${hasData ? team.healthy[last] : data.live.headcountHealthy}`} />}
          />
          <KpiCard
            icon={<Waypoints />}
            label="Clientes por colaboradora"
            value={perPerson == null ? "—" : fmtNum(perPerson)}
            hint={<Delta value={periodDelta(perPersonSeries)} digits={1} fallback="Média no fim do período" />}
          />
          <KpiCard
            highlight
            icon={<Gauge />}
            label="Utilização geral"
            value={util == null ? "—" : fmtPct(util)}
            hint={<Delta value={periodDelta(team.utilization)} unit=" p.p." invert fallback={util == null ? "Sem capacidade cadastrada" : zoneLabel(util, settings)} />}
          />
        </div>

        {!hasData ? (
          <section className="card flex flex-col items-center px-6 py-14 text-center">
            <ChartNoAxesColumnIncreasing className="size-8 text-brand-400" strokeWidth={1.6} />
            <h2 className="mt-3 font-bold text-ink">Sem registros neste período</h2>
            <p className="mt-1 max-w-md text-sm text-muted">O histórico da plataforma começa em {fmtDate(data.historyStart)}. Escolha um período a partir dessa data.</p>
          </section>
        ) : (
          <>
            <div className="grid gap-6 xl:grid-cols-2">
              <ChartCard title="Clientes atendidos pela equipe" description="Clientes com responsável e total da carteira, por dia.">
                <LineChart
                  ariaLabel="Clientes atendidos pela equipe ao longo do tempo"
                  days={days}
                  unit="count"
                  series={[
                    { id: "served", name: "Atendidos", color: BRAND, values: team.served, area: true, step: true },
                    { id: "clients", name: "Na carteira", color: NEUTRAL, values: team.clients, dashed: true, step: true },
                  ]}
                />
              </ChartCard>
              <ChartCard
                title="Colaboradoras × time ideal"
                description={`Pessoas no time e quantas a carteira pede na Zona Verde (≤ ${fmtNum(settings.greenMax)}%).`}
              >
                <LineChart
                  ariaLabel="Colaboradoras no time e time ideal ao longo do tempo"
                  days={days}
                  unit="count"
                  series={[
                    { id: "headcount", name: "No time", color: BRAND, values: team.headcount, step: true, area: true },
                    { id: "healthy", name: "Time ideal", color: NEUTRAL, values: team.healthy, dashed: true, step: true },
                  ]}
                />
              </ChartCard>
            </div>

            <ChartCard
              title="Utilização por colaboradora"
              description="Percentual da capacidade semanal ocupado por clientes. As linhas tracejadas marcam os limites das zonas."
            >
              {data.collaborators.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">Nenhuma colaboradora no período.</p>
              ) : (
                <>
                  <LineChart
                    ariaLabel="Utilização de cada colaboradora ao longo do tempo"
                    days={days}
                    unit="pct"
                    minMax={Math.max(120, settings.yellowMax + 20)}
                    height={300}
                    refLines={[
                      { value: settings.greenMax, label: `Zona Verde · ${fmtNum(settings.greenMax)}%` },
                      { value: settings.yellowMax, label: `Zona Amarela · ${fmtNum(settings.yellowMax)}%` },
                    ]}
                    series={data.collaborators
                      .filter((c) => c.color)
                      .map((c) => ({ id: c.id, name: c.name, color: c.color!, values: c.utilization, step: true }))}
                  />
                  {data.collaborators.some((c) => !c.color) && (
                    <p className="mt-3 text-xs text-muted">O gráfico mostra as 8 primeiras colaboradoras; todas aparecem na tabela abaixo.</p>
                  )}
                </>
              )}
            </ChartCard>

            <AllocationTable data={data} />
          </>
        )}
      </ReportShell>
    </div>
  );
}

function zoneLabel(util: number, settings: ReportData["settings"]): string {
  const z = zoneFor(util, settings);
  return z === "verde" ? "Zona Verde" : z === "amarela" ? "Zona Amarela" : "Zona Vermelha";
}

function Delta({ value, fallback, unit = "", digits = 0, invert }: { value: number | null; fallback: string; unit?: string; digits?: number; invert?: boolean }) {
  if (value == null || Math.abs(value) < 0.05) return <span>{value == null ? fallback : `Estável no período · ${fallback}`}</span>;
  const up = value > 0;
  // Mais clientes é bom; mais utilização (invert) pede atenção.
  const good = invert ? !up : up;
  return (
    <span>
      <span className={clsx("font-semibold", good ? "text-emerald-700" : "text-rose-600")}>
        {up ? "▲" : "▼"} {up ? "+" : "−"}
        {fmtNum(Math.abs(value), digits)}
        {unit}
      </span>{" "}
      no período
    </span>
  );
}

function ChartCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <PanelHeader icon={<ChartNoAxesColumnIncreasing />} title={title} description={description} />
      <div className="mt-5">{children}</div>
    </section>
  );
}

function AllocationTable({ data }: { data: ReportData }) {
  return (
    <section className="card p-5 sm:p-6">
      <PanelHeader
        icon={<UsersRound />}
        title="Alocação por colaboradora"
        description="Clientes atendidos e utilização de cada pessoa no período selecionado."
      />
      <ul className="mt-4 divide-y divide-line md:hidden">
        {data.collaborators.map((c) => (
          <li key={c.id} className="py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color ?? "#c9c2dc" }} aria-hidden />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{c.name}</p>
                  <p className="truncate text-xs text-muted">
                    {c.role}
                    {data.consolidated && c.portfolioName ? ` · ${c.portfolioName}` : ""}
                  </p>
                </div>
              </div>
              {c.end ? (
                <div className="flex shrink-0 items-center gap-2">
                  <UtilPct utilization={c.end.utilization} zone={c.end.zone} className="text-sm font-bold" />
                  <ZoneBadge zone={c.end.zone} quiet />
                </div>
              ) : (
                <p className="shrink-0 text-xs text-muted">Saiu do time</p>
              )}
            </div>
            <dl className="mt-2.5 grid grid-cols-4 gap-2 pl-5 text-xs">
              <div>
                <dt className="text-muted">Clientes</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {c.end ? c.end.clients : "—"}
                  {c.end && c.startClients != null && c.startClients !== c.end.clients && (
                    <span className="ml-1 font-normal text-muted">(era {c.startClients})</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Horas</dt>
                <dd className="font-semibold text-ink tabular-nums">{c.end ? fmtHours(c.end.allocated) : "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">Média</dt>
                <dd className="font-semibold text-ink tabular-nums">{c.avgUtilization == null ? "—" : fmtPct(c.avgUtilization)}</dd>
              </div>
              <div>
                <dt className="text-muted">Pico</dt>
                <dd className="font-semibold text-ink tabular-nums">{c.peakUtilization == null ? "—" : fmtPct(c.peakUtilization)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
      <div className="mt-5 hidden overflow-x-auto md:block">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="text-xs font-semibold text-ink-soft">
              <th className="rounded-l-xl bg-canvas px-3 py-3 text-left">Colaboradora</th>
              {data.consolidated && <th className="bg-canvas px-3 py-3 text-left">Carteira</th>}
              <th className="bg-canvas px-3 py-3 text-center">Clientes</th>
              <th className="bg-canvas px-3 py-3 text-center">Horas alocadas</th>
              <th className="bg-canvas px-3 py-3 text-center">Utilização média</th>
              <th className="bg-canvas px-3 py-3 text-center">Pico</th>
              <th className="rounded-r-xl bg-canvas px-3 py-3 text-right">No fim do período</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.collaborators.map((c) => (
              <tr key={c.id}>
                <td className="px-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color ?? "#c9c2dc" }} aria-hidden />
                    <div>
                      <p className="font-semibold text-ink">{c.name}</p>
                      <p className="text-xs text-muted">{c.role}</p>
                    </div>
                  </div>
                </td>
                {data.consolidated && <td className="px-3 py-3.5 text-ink-soft">{c.portfolioName ?? "—"}</td>}
                <td className="px-3 py-3.5 text-center tabular-nums">
                  {c.end ? (
                    <>
                      <span className="font-semibold text-ink">{c.end.clients}</span>
                      {c.startClients != null && c.startClients !== c.end.clients && (
                        <span className="ml-1.5 text-xs text-muted">(era {c.startClients})</span>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-3 py-3.5 text-center text-ink-soft tabular-nums">
                  {c.end ? `${fmtHours(c.end.allocated)} / ${fmtHours(c.end.capacity)}` : "—"}
                </td>
                <td className="px-3 py-3.5 text-center tabular-nums">{c.avgUtilization == null ? "—" : fmtPct(c.avgUtilization)}</td>
                <td className="px-3 py-3.5 text-center text-ink-soft tabular-nums">{c.peakUtilization == null ? "—" : fmtPct(c.peakUtilization)}</td>
                <td className="px-3 py-3.5">
                  {c.end ? (
                    <div className="flex items-center justify-end gap-3">
                      <UtilPct utilization={c.end.utilization} zone={c.end.zone} className="font-bold" />
                      <ZoneBadge zone={c.end.zone} quiet />
                    </div>
                  ) : (
                    <p className="text-right text-xs text-muted">Saiu do time no período</p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
