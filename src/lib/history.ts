import "server-only";
import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { buildSnapshot } from "@/lib/capacity";
import { fetchAll } from "@/lib/data";
import { todayISO } from "@/lib/report-range";

/**
 * Grava a fotografia do dia de todas as carteiras (substitui a de hoje, se já existir).
 * Chamada depois de cada alteração; o valor gravado vale até a próxima fotografia.
 */
export async function recordDailySnapshot(): Promise<void> {
  const day = todayISO();
  const [all, portfolios] = await Promise.all([fetchAll(), db.select({ id: schema.portfolios.id }).from(schema.portfolios)]);

  const portfolioRows: (typeof schema.portfolioDaily.$inferInsert)[] = [];
  const collaboratorRows: (typeof schema.collaboratorDaily.$inferInsert)[] = [];
  for (const { id } of portfolios) {
    const snap = buildSnapshot({
      settings: all.settings,
      clusters: all.clusters,
      collaborators: all.collaborators.filter((c) => c.portfolioId === id),
      clients: all.clients.filter((c) => c.portfolioId === id),
    });
    const t = snap.team;
    portfolioRows.push({
      day,
      portfolioId: id,
      clients: t.clientCount,
      assignedClients: t.clientCount - t.unassignedCount,
      demandHours: t.demand,
      headcount: t.headcount,
      capacityHours: t.capacity,
      headcountHealthy: t.headcountHealthy,
    });
    for (const c of snap.collaborators) {
      collaboratorRows.push({
        day,
        collaboratorId: c.id,
        portfolioId: id,
        name: c.name,
        role: c.role,
        clients: c.clientCount,
        allocatedHours: c.allocated,
        capacityHours: c.capacity,
      });
    }
  }

  // Tudo numa transação: quem lê nunca vê o dia pela metade.
  await db.batch([
    db.delete(schema.collaboratorDaily).where(eq(schema.collaboratorDaily.day, day)),
    db.delete(schema.portfolioDaily).where(eq(schema.portfolioDaily.day, day)),
    ...(portfolioRows.length ? [db.insert(schema.portfolioDaily).values(portfolioRows)] : []),
    ...(collaboratorRows.length ? [db.insert(schema.collaboratorDaily).values(collaboratorRows)] : []),
  ] as unknown as Parameters<typeof db.batch>[0]);
}

/** Versão segura para usar depois de uma Server Action: falhas no histórico não quebram a alteração. */
export async function recordDailySnapshotSafe(): Promise<void> {
  try {
    await recordDailySnapshot();
  } catch (e) {
    console.error("[histórico] falha ao gravar a fotografia do dia", e);
  }
}

export type PortfolioDay = typeof schema.portfolioDaily.$inferSelect;
export type CollaboratorDay = typeof schema.collaboratorDaily.$inferSelect;

/** Todas as fotografias até `to` das carteiras informadas (o histórico é pequeno: dias × carteiras). */
export async function loadHistory(portfolioIds: number[], to: string): Promise<{ portfolios: PortfolioDay[]; collaborators: CollaboratorDay[] }> {
  if (!portfolioIds.length) return { portfolios: [], collaborators: [] };
  const [portfolios, collaborators] = await db.batch([
    db
      .select()
      .from(schema.portfolioDaily)
      .where(and(inArray(schema.portfolioDaily.portfolioId, portfolioIds), lte(schema.portfolioDaily.day, to)))
      .orderBy(asc(schema.portfolioDaily.day)),
    db
      .select()
      .from(schema.collaboratorDaily)
      .where(and(inArray(schema.collaboratorDaily.portfolioId, portfolioIds), lte(schema.collaboratorDaily.day, to)))
      .orderBy(asc(schema.collaboratorDaily.day), asc(schema.collaboratorDaily.name)),
  ]);
  return { portfolios, collaborators };
}
