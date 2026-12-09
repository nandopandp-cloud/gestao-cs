import "server-only";
import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { buildSnapshot, DEFAULT_SETTINGS, type Settings, type Snapshot } from "@/lib/capacity";
import { requireUser } from "@/lib/session";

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

/** Carrega todo o estado da operação já com os indicadores calculados. */
export const getSnapshot = cache(async (): Promise<Snapshot> => {
  await requireUser();
  const [settings, clusters, collaborators, clients] = await Promise.all([
    getSettings(),
    db.select().from(schema.clusters).orderBy(asc(schema.clusters.sortOrder), asc(schema.clusters.weeklyHours)),
    db.select().from(schema.collaborators).orderBy(asc(schema.collaborators.name)),
    db.select().from(schema.clients).orderBy(asc(schema.clients.name)),
  ]);

  return buildSnapshot({
    settings,
    clusters: clusters.map((c) => ({
      id: c.id,
      name: c.name,
      weeklyHours: c.weeklyHours,
      color: c.color,
      sortOrder: c.sortOrder,
    })),
    collaborators: collaborators.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      role: c.role,
      hoursPerDay: c.hoursPerDay,
      daysPerWeek: c.daysPerWeek,
    })),
    clients: clients.map((c) => ({
      id: c.id,
      name: c.name,
      clusterId: c.clusterId,
      collaboratorId: c.collaboratorId,
      weeklyHoursOverride: c.weeklyHoursOverride,
      subportfolio: c.subportfolio,
      notes: c.notes,
    })),
  });
});

export type ActivityItem = {
  id: number;
  actorName: string | null;
  actorEmail: string;
  action: string;
  description: string;
  createdAt: string;
};

export async function getRecentActivity(limit = 8): Promise<ActivityItem[]> {
  await requireUser();
  const rows = await db.select().from(schema.activityLog).orderBy(desc(schema.activityLog.createdAt)).limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}
