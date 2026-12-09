import "server-only";
import { cache } from "react";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  buildSnapshot,
  type Client,
  type Cluster,
  type Collaborator,
  DEFAULT_SETTINGS,
  type Settings,
  type Snapshot,
  type TeamStats,
} from "@/lib/capacity";
import { getScope, type Portfolio, type Scope } from "@/lib/session";

export async function getSettings(): Promise<Settings> {
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  if (!row) return DEFAULT_SETTINGS;
  return {
    hoursPerDay: row.hoursPerDay,
    daysPerWeek: row.daysPerWeek,
    weeksPerMonth: row.weeksPerMonth,
    greenMax: row.greenMax,
    yellowMax: row.yellowMax,
  };
}

/** Linhas brutas de todas as carteiras (uso interno: sempre filtrar pelo escopo antes de expor). */
const loadAll = cache(async () => {
  const [settings, clusterRows, collaboratorRows, clientRows] = await Promise.all([
    getSettings(),
    db.select().from(schema.clusters).orderBy(asc(schema.clusters.sortOrder), asc(schema.clusters.weeklyHours)),
    // Não carrega a imagem do avatar aqui: só se ela existe e quando mudou.
    db
      .select({
        id: schema.collaborators.id,
        portfolioId: schema.collaborators.portfolioId,
        name: schema.collaborators.name,
        email: schema.collaborators.email,
        role: schema.collaborators.role,
        hoursPerDay: schema.collaborators.hoursPerDay,
        daysPerWeek: schema.collaborators.daysPerWeek,
        hasAvatar: sql<boolean>`${schema.collaborators.avatar} is not null`,
        avatarUpdatedAt: schema.collaborators.avatarUpdatedAt,
      })
      .from(schema.collaborators)
      .orderBy(asc(schema.collaborators.name), asc(schema.collaborators.createdAt)),
    // Desempate estável: clientes com o mesmo nome não trocam de lugar após uma edição.
    db.select().from(schema.clients).orderBy(asc(schema.clients.name), asc(schema.clients.createdAt), asc(schema.clients.id)),
  ]);
  const clusters: Cluster[] = clusterRows.map((c) => ({
    id: c.id,
    name: c.name,
    weeklyHours: c.weeklyHours,
    color: c.color,
    sortOrder: c.sortOrder,
  }));
  const collaborators: Collaborator[] = collaboratorRows.map((c) => ({
    id: c.id,
    portfolioId: c.portfolioId,
    name: c.name,
    email: c.email,
    role: c.role,
    hoursPerDay: c.hoursPerDay,
    daysPerWeek: c.daysPerWeek,
    avatarUrl: c.hasAvatar ? `/api/avatar/${c.id}?v=${c.avatarUpdatedAt?.getTime() ?? 0}` : null,
  }));
  const clients: Client[] = clientRows.map((c) => ({
    id: c.id,
    portfolioId: c.portfolioId,
    name: c.name,
    clusterId: c.clusterId,
    collaboratorId: c.collaboratorId,
    weeklyHoursOverride: c.weeklyHoursOverride,
    subportfolio: c.subportfolio,
    notes: c.notes,
  }));
  return { settings, clusters, collaborators, clients };
});

/** Carteiras que a pessoa pode ver no escopo atual. */
function visiblePortfolioIds(scope: Scope): Set<number> {
  if (scope.portfolioId != null) return new Set([scope.portfolioId]);
  if (scope.isAdmin) return new Set(scope.portfolios.map((p) => p.id));
  return new Set(); // gestora sem carteira atribuída não vê nada
}

export type ScopedSnapshot = Snapshot & { scope: Scope };

/** Estado da operação no escopo atual (carteira da gestora, carteira escolhida pelo admin ou consolidado). */
export const getSnapshot = cache(async (): Promise<ScopedSnapshot> => {
  const [scope, all] = await Promise.all([getScope(), loadAll()]);
  const visible = visiblePortfolioIds(scope);
  return {
    ...buildSnapshot({
      settings: all.settings,
      clusters: all.clusters,
      collaborators: all.collaborators.filter((c) => visible.has(c.portfolioId)),
      clients: all.clients.filter((c) => visible.has(c.portfolioId)),
    }),
    scope,
  };
});

export type PortfolioBreakdown = { portfolio: Portfolio; team: TeamStats }[];

/** Indicadores por carteira — somente para o admin na visão consolidada. */
export async function getPortfolioBreakdown(): Promise<PortfolioBreakdown> {
  const [scope, all] = await Promise.all([getScope(), loadAll()]);
  if (!scope.isAdmin) return [];
  return scope.portfolios.map((portfolio) => ({
    portfolio,
    team: buildSnapshot({
      settings: all.settings,
      clusters: all.clusters,
      collaborators: all.collaborators.filter((c) => c.portfolioId === portfolio.id),
      clients: all.clients.filter((c) => c.portfolioId === portfolio.id),
    }).team,
  }));
}

export type ActivityItem = {
  id: number;
  actorName: string | null;
  actorEmail: string;
  action: string;
  description: string;
  createdAt: string;
  portfolioName: string | null;
};

export async function getRecentActivity(limit = 8): Promise<ActivityItem[]> {
  const scope = await getScope();
  const visible = visiblePortfolioIds(scope);
  if (!visible.size) return [];
  const base = db
    .select({
      id: schema.activityLog.id,
      actorName: schema.activityLog.actorName,
      actorEmail: schema.activityLog.actorEmail,
      action: schema.activityLog.action,
      description: schema.activityLog.description,
      createdAt: schema.activityLog.createdAt,
      portfolioName: schema.portfolios.name,
    })
    .from(schema.activityLog)
    .leftJoin(schema.portfolios, eq(schema.activityLog.portfolioId, schema.portfolios.id));
  const rows = await (scope.portfolioId != null ? base.where(eq(schema.activityLog.portfolioId, scope.portfolioId)) : base)
    .orderBy(desc(schema.activityLog.createdAt))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}
