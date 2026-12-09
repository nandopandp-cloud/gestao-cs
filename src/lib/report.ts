import "server-only";
import { after } from "next/server";
import { clientHours, type Settings, type TeamStats, utilizationOf, type Zone, zoneFor } from "@/lib/capacity";
import { getSnapshot, visiblePortfolioIds } from "@/lib/data";
import { type CollaboratorDay, loadHistory, type PortfolioDay, recordDailySnapshotSafe } from "@/lib/history";
import { daysBetween, eachDay, type ReportRange, todayISO } from "@/lib/report-range";
import { portfolioLabel } from "@/lib/scope";

/** Paleta categórica validada (ordem fixa: a ordem é o que garante a distinção para daltonismo). */
export const SERIES_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

/** Acima disso, os gráficos passam a mostrar um ponto por semana. */
const DAILY_LIMIT = 120;

type Num = number | null;

export type ReportCollaborator = {
  id: string;
  name: string;
  role: string;
  portfolioName: string | null;
  /** Cor fixa da colaboradora nos gráficos (null = além das 8 cores; só aparece na tabela). */
  color: string | null;
  utilization: Num[];
  clients: Num[];
  allocated: Num[];
  capacity: Num[];
  /** Situação no último dia do período (null = não estava no time). */
  end: { clients: number; allocated: number; capacity: number; utilization: number; zone: Zone } | null;
  startClients: number | null;
  avgUtilization: number | null;
  peakUtilization: number | null;
};

export type ReportClient = { name: string; cluster: string; clusterColor: string; hours: number; subportfolio: string | null; portfolioName: string | null };

export type ReportData = {
  scopeLabel: string;
  consolidated: boolean;
  range: ReportRange;
  /** Primeira fotografia registrada no escopo (o histórico começa aqui). */
  historyStart: string;
  /** Dias plotados (diários ou semanais) dentro do período. */
  days: string[];
  weekly: boolean;
  generatedAt: string;
  generatedBy: string;
  settings: Settings;
  team: {
    clients: number[];
    served: number[];
    demand: number[];
    capacity: number[];
    headcount: number[];
    healthy: number[];
    utilization: Num[];
  };
  collaborators: ReportCollaborator[];
  /** Estado atual (hoje), igual ao restante da plataforma. */
  live: TeamStats;
  clientsByCollaborator: { id: string | null; name: string; role: string | null; portfolioName: string | null; allocated: number; capacity: number; utilization: number; zone: Zone | null; clients: ReportClient[] }[];
};

type TeamPoint = { clients: number; served: number; demand: number; capacity: number; headcount: number; healthy: number };
type CollabPoint = { name: string; role: string; portfolioId: number; clients: number; allocated: number; capacity: number };

function finite(n: number): Num {
  return Number.isFinite(n) ? n : null;
}

function sampleDays(from: string, to: string): { days: string[]; weekly: boolean } {
  if (from > to) return { days: [], weekly: false };
  const all = eachDay(from, to);
  if (all.length <= DAILY_LIMIT) return { days: all, weekly: false };
  // Um ponto por semana, ancorado no último dia do período.
  const days: string[] = [];
  for (let i = all.length - 1; i >= 0; i -= 7) days.unshift(all[i]);
  if (days[0] !== from) days.unshift(from);
  return { days, weekly: true };
}

export async function getReport(range: ReportRange): Promise<ReportData> {
  const snap = await getSnapshot();
  const { scope, settings } = snap;
  const visible = [...visiblePortfolioIds(scope)];
  const today = todayISO();
  const history = await loadHistory(visible, range.to);
  const portfolioName = new Map(scope.portfolios.map((p) => [p.id, p.name]));
  const consolidated = scope.isAdmin && scope.portfolioId == null;

  // Agrupa as fotografias por dia gravado.
  const recorded = new Map<string, { team: PortfolioDay[]; people: CollaboratorDay[] }>();
  for (const r of history.portfolios) {
    if (!recorded.has(r.day)) recorded.set(r.day, { team: [], people: [] });
    recorded.get(r.day)!.team.push(r);
  }
  for (const r of history.collaborators) recorded.get(r.day)?.people.push(r);
  const recordedDays = [...recorded.keys()].sort();
  // Garante a fotografia de hoje mesmo em dias sem alterações (primeiro acesso do dia).
  if (range.to === today && !recorded.has(today)) after(recordDailySnapshotSafe);

  // Hoje vem sempre do estado ao vivo: os números batem com o restante da plataforma.
  const liveTeam: TeamPoint = {
    clients: snap.team.clientCount,
    served: snap.team.clientCount - snap.team.unassignedCount,
    demand: snap.team.demand,
    capacity: snap.team.capacity,
    headcount: snap.team.headcount,
    healthy: snap.team.headcountHealthy,
  };
  const livePeople = new Map<string, CollabPoint>(
    snap.collaborators.map((c) => [
      c.id,
      { name: c.name, role: c.role, portfolioId: c.portfolioId, clients: c.clientCount, allocated: c.allocated, capacity: c.capacity },
    ]),
  );

  const historyStart = recordedDays[0] && recordedDays[0] < today ? recordedDays[0] : today;
  const from = range.from < historyStart ? historyStart : range.from;
  const { days, weekly } = sampleDays(from, range.to);

  // Valor de um dia = última fotografia gravada até ele (vale até a próxima alteração).
  let cursor = -1;
  const pointFor = (day: string): { team: TeamPoint; people: Map<string, CollabPoint> } | null => {
    if (day === today) return { team: liveTeam, people: livePeople };
    while (cursor + 1 < recordedDays.length && recordedDays[cursor + 1] <= day) cursor++;
    if (cursor < 0) return null;
    const rec = recorded.get(recordedDays[cursor])!;
    return {
      team: rec.team.reduce<TeamPoint>(
        (acc, r) => ({
          clients: acc.clients + r.clients,
          served: acc.served + r.assignedClients,
          demand: acc.demand + r.demandHours,
          capacity: acc.capacity + r.capacityHours,
          headcount: acc.headcount + r.headcount,
          healthy: acc.healthy + r.headcountHealthy,
        }),
        { clients: 0, served: 0, demand: 0, capacity: 0, headcount: 0, healthy: 0 },
      ),
      people: new Map(
        rec.people.map((p) => [
          p.collaboratorId,
          { name: p.name, role: p.role, portfolioId: p.portfolioId, clients: p.clients, allocated: p.allocatedHours, capacity: p.capacityHours },
        ]),
      ),
    };
  };
  const points = days.map(pointFor);

  // O time ideal no consolidado é a soma das carteiras (cada carteira dimensiona o próprio time).
  const team: ReportData["team"] = { clients: [], served: [], demand: [], capacity: [], headcount: [], healthy: [], utilization: [] };
  for (const p of points) {
    const t = p?.team ?? { clients: 0, served: 0, demand: 0, capacity: 0, headcount: 0, healthy: 0 };
    team.clients.push(t.clients);
    team.served.push(t.served);
    team.demand.push(t.demand);
    team.capacity.push(t.capacity);
    team.headcount.push(t.headcount);
    team.healthy.push(t.healthy);
    team.utilization.push(finite(utilizationOf(t.demand, t.capacity)));
  }

  // Ordem estável das colaboradoras (primeira aparição no histórico, depois nome): a cor segue a pessoa.
  const firstSeen = new Map<string, { day: string; name: string }>();
  for (const r of history.collaborators) if (!firstSeen.has(r.collaboratorId)) firstSeen.set(r.collaboratorId, { day: r.day, name: r.name });
  for (const [id, c] of livePeople) if (!firstSeen.has(id)) firstSeen.set(id, { day: today, name: c.name });
  const order = [...firstSeen.entries()]
    .sort((a, b) => a[1].day.localeCompare(b[1].day) || a[1].name.localeCompare(b[1].name, "pt-BR"))
    .map(([id]) => id);
  const colorOf = new Map(order.map((id, i) => [id, i < SERIES_COLORS.length ? SERIES_COLORS[i] : null]));

  const inPeriod = order.filter((id) => points.some((p) => p?.people.has(id)));
  const collaborators: ReportCollaborator[] = inPeriod.map((id) => {
    const series = points.map((p) => p?.people.get(id) ?? null);
    const last = [...series].reverse().find(Boolean) ?? livePeople.get(id)!;
    const endPoint = series[series.length - 1];
    const utils = series.map((s) => (s ? finite(utilizationOf(s.allocated, s.capacity)) : null));
    const defined = utils.filter((u): u is number => u != null);
    const firstDefined = series.find(Boolean);
    return {
      id,
      name: last.name,
      role: last.role,
      portfolioName: portfolioName.get(last.portfolioId) ?? null,
      color: colorOf.get(id) ?? null,
      utilization: utils,
      clients: series.map((s) => s?.clients ?? null),
      allocated: series.map((s) => s?.allocated ?? null),
      capacity: series.map((s) => s?.capacity ?? null),
      end: endPoint
        ? (() => {
            const u = utilizationOf(endPoint.allocated, endPoint.capacity);
            return { clients: endPoint.clients, allocated: endPoint.allocated, capacity: endPoint.capacity, utilization: u, zone: zoneFor(u, settings) };
          })()
        : null,
      startClients: firstDefined?.clients ?? null,
      avgUtilization: defined.length ? defined.reduce((a, b) => a + b, 0) / defined.length : null,
      peakUtilization: defined.length ? Math.max(...defined) : null,
    };
  });

  // Carteira de clientes atual, agrupada por responsável.
  const clusterById = new Map(snap.clusters.map((c) => [c.id, c]));
  const toClient = (c: (typeof snap.clients)[number]): ReportClient => {
    const cluster = clusterById.get(c.clusterId);
    return {
      name: c.name,
      cluster: cluster?.name ?? "—",
      clusterColor: cluster?.color ?? "#7a7393",
      hours: clientHours(c, clusterById),
      subportfolio: c.subportfolio,
      portfolioName: portfolioName.get(c.portfolioId) ?? null,
    };
  };
  const byCollaborator = [...snap.collaborators]
    .sort((a, b) => b.utilization - a.utilization || a.name.localeCompare(b.name, "pt-BR"))
    .map((c) => ({
      id: c.id as string | null,
      name: c.name,
      role: c.role as string | null,
      portfolioName: portfolioName.get(c.portfolioId) ?? null,
      allocated: c.allocated,
      capacity: c.capacity,
      utilization: c.utilization,
      zone: c.zone as Zone | null,
      clients: snap.clients.filter((cl) => cl.collaboratorId === c.id).map(toClient),
    }));
  const teamIds = new Set(snap.collaborators.map((c) => c.id));
  const orphan = snap.clients.filter((cl) => !cl.collaboratorId || !teamIds.has(cl.collaboratorId)).map(toClient);
  if (orphan.length) {
    byCollaborator.push({
      id: null,
      name: "Sem responsável",
      role: null,
      portfolioName: null,
      allocated: orphan.reduce((s, c) => s + c.hours, 0),
      capacity: 0,
      utilization: 0,
      zone: null,
      clients: orphan,
    });
  }

  return {
    scopeLabel: portfolioLabel(scope.portfolio),
    consolidated,
    range,
    historyStart,
    days,
    weekly,
    generatedAt: new Date().toISOString(),
    generatedBy: scope.user.name,
    settings,
    team,
    collaborators,
    live: snap.team,
    clientsByCollaborator: byCollaborator,
  };
}

/** Variação entre o primeiro e o último ponto do período. */
export function periodDelta(values: (number | null)[]): number | null {
  const defined = values.filter((v): v is number => v != null);
  if (defined.length < 2) return null;
  return defined[defined.length - 1] - defined[0];
}

export function spanDays(data: Pick<ReportData, "days">): number {
  return data.days.length > 1 ? daysBetween(data.days[0], data.days[data.days.length - 1]) : 0;
}
