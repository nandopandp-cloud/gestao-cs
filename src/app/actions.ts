"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { clientHours, planDistribution, weeklyCapacity } from "@/lib/capacity";
import { getSettings } from "@/lib/data";
import { requireUser, type CurrentUser } from "@/lib/session";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });

async function log(user: CurrentUser, action: string, description: string) {
  await db.insert(schema.activityLog).values({
    actorEmail: user.email,
    actorName: user.name,
    action,
    description,
  });
}

function done(message?: string): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true, message };
}

function firstIssue(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Dados inválidos.";
}

const hours = (label: string, max: number) =>
  z.number({ error: `${label} inválido.` }).min(0, `${label} não pode ser negativo.`).max(max, `${label} acima do permitido.`);

/* ───────────────────────── Colaboradoras ───────────────────────── */

const collaboratorInput = z.object({
  name: z.string().trim().min(2, "Informe o nome da colaboradora.").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160)
    .refine((v) => v === "" || z.email().safeParse(v).success, "E-mail inválido.")
    .transform((v) => (v === "" ? null : v)),
  role: z.string().trim().min(2, "Informe o cargo.").max(80),
  hoursPerDay: hours("Horas por dia", 24).refine((v) => v > 0, "Horas por dia deve ser maior que zero."),
  daysPerWeek: hours("Dias por semana", 7).refine((v) => v > 0, "Dias por semana deve ser maior que zero."),
});
export type CollaboratorInput = z.input<typeof collaboratorInput>;

export async function createCollaborator(input: CollaboratorInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = collaboratorInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  await db.insert(schema.collaborators).values(parsed.data);
  await log(user, "colaboradora.criada", `Adicionou ${parsed.data.name} ao time (${weeklyCapacity(parsed.data)}h/semana).`);
  return done(`${parsed.data.name} foi adicionada ao time.`);
}

export async function updateCollaborator(id: string, input: CollaboratorInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = collaboratorInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const updated = await db
    .update(schema.collaborators)
    .set(parsed.data)
    .where(eq(schema.collaborators.id, id))
    .returning({ id: schema.collaborators.id });
  if (!updated.length) return fail("Colaboradora não encontrada.");
  await log(user, "colaboradora.editada", `Atualizou os dados de ${parsed.data.name} (${weeklyCapacity(parsed.data)}h/semana).`);
  return done("Dados atualizados.");
}

export async function deleteCollaborator(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const [col] = await db.select().from(schema.collaborators).where(eq(schema.collaborators.id, id));
  if (!col) return fail("Colaboradora não encontrada.");
  const freed = await db
    .update(schema.clients)
    .set({ collaboratorId: null, updatedAt: new Date() })
    .where(eq(schema.clients.collaboratorId, id))
    .returning({ id: schema.clients.id });
  await db.delete(schema.collaborators).where(eq(schema.collaborators.id, id));
  await log(
    user,
    "colaboradora.removida",
    `Removeu ${col.name} do time. ${freed.length} cliente(s) ficaram sem responsável.`,
  );
  return done(`${col.name} foi removida. ${freed.length} cliente(s) aguardam redistribuição.`);
}

/* ───────────────────────── Clientes ───────────────────────── */

const clientInput = z.object({
  name: z.string().trim().min(2, "Informe o nome do cliente.").max(160),
  clusterId: z.number({ error: "Selecione o cluster." }).int().positive("Selecione o cluster."),
  collaboratorId: z.uuid().nullable(),
  weeklyHoursOverride: hours("Horas semanais", 168).nullable(),
  subportfolio: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .transform((v) => (v ? v : null)),
  notes: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .transform((v) => (v ? v : null)),
});
export type ClientInput = z.input<typeof clientInput>;

async function collaboratorName(id: string | null): Promise<string> {
  if (!id) return "sem responsável";
  const [c] = await db.select({ name: schema.collaborators.name }).from(schema.collaborators).where(eq(schema.collaborators.id, id));
  return c?.name ?? "colaboradora removida";
}

export async function createClient(input: ClientInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = clientInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  await db.insert(schema.clients).values(parsed.data);
  const owner = await collaboratorName(parsed.data.collaboratorId);
  await log(user, "cliente.criado", `Cadastrou o cliente ${parsed.data.name} (${owner}).`);
  return done(`Cliente ${parsed.data.name} cadastrado.`);
}

export async function updateClient(id: string, input: ClientInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = clientInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const updated = await db
    .update(schema.clients)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(schema.clients.id, id))
    .returning({ id: schema.clients.id });
  if (!updated.length) return fail("Cliente não encontrado.");
  await log(user, "cliente.editado", `Atualizou o cliente ${parsed.data.name}.`);
  return done("Cliente atualizado.");
}

export async function deleteClient(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const [removed] = await db.delete(schema.clients).where(eq(schema.clients.id, id)).returning({ name: schema.clients.name });
  if (!removed) return fail("Cliente não encontrado.");
  await log(user, "cliente.removido", `Removeu o cliente ${removed.name} da carteira.`);
  return done(`Cliente ${removed.name} removido.`);
}

export async function assignClient(clientId: string, collaboratorId: string | null): Promise<ActionResult> {
  const user = await requireUser();
  const ids = z.object({ clientId: z.uuid(), collaboratorId: z.uuid().nullable() }).safeParse({ clientId, collaboratorId });
  if (!ids.success) return fail("Dados inválidos.");
  const [client] = await db.select().from(schema.clients).where(eq(schema.clients.id, clientId));
  if (!client) return fail("Cliente não encontrado.");
  if (client.collaboratorId === collaboratorId) return { ok: true };
  const [from, to] = await Promise.all([collaboratorName(client.collaboratorId), collaboratorName(collaboratorId)]);
  await db.update(schema.clients).set({ collaboratorId, updatedAt: new Date() }).where(eq(schema.clients.id, clientId));
  await log(user, "cliente.realocado", `Realocou ${client.name}: ${from} → ${to}.`);
  return done(`${client.name} agora está com ${to}.`);
}

/**
 * Importação em lote. Uma linha por cliente:
 *   Nome do cliente; Cluster; Responsável (opcional); Subcarteira (opcional)
 * Aceita ";" , "," ou TAB como separador.
 */
export async function importClients(text: string): Promise<ActionResult> {
  const user = await requireUser();
  if (typeof text !== "string" || text.length > 200_000) return fail("Conteúdo inválido.");
  const [clusterRows, collabRows] = await Promise.all([
    db.select().from(schema.clusters),
    db.select().from(schema.collaborators),
  ]);
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .trim()
      .toLowerCase();
  const clusterByName = new Map(clusterRows.map((c) => [norm(c.name), c.id]));
  const collabByKey = new Map<string, string>();
  for (const c of collabRows) {
    collabByKey.set(norm(c.name), c.id);
    collabByKey.set(norm(c.name.split(" ")[0]), c.id);
    if (c.email) collabByKey.set(norm(c.email), c.id);
  }

  const rows: (typeof schema.clients.$inferInsert)[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  lines.forEach((line, i) => {
    const sep = line.includes(";") ? ";" : line.includes("\t") ? "\t" : ",";
    const [name, cluster, owner, sub] = line.split(sep).map((p) => p?.trim() ?? "");
    const n = i + 1;
    if (!name || name.length < 2) return errors.push(`Linha ${n}: nome ausente.`);
    const clusterId = clusterByName.get(norm(cluster ?? ""));
    if (!clusterId) return errors.push(`Linha ${n}: cluster "${cluster ?? ""}" não existe.`);
    let collaboratorId: string | null = null;
    if (owner) {
      collaboratorId = collabByKey.get(norm(owner)) ?? null;
      if (!collaboratorId) return errors.push(`Linha ${n}: responsável "${owner}" não encontrada.`);
    }
    rows.push({ name: name.slice(0, 160), clusterId, collaboratorId, subportfolio: sub ? sub.slice(0, 80) : null });
  });

  if (errors.length) return fail(errors.slice(0, 6).join("\n") + (errors.length > 6 ? `\n…e mais ${errors.length - 6}.` : ""));
  if (!rows.length) return fail("Nenhuma linha para importar.");
  if (rows.length > 2000) return fail("Importe no máximo 2.000 clientes por vez.");

  await db.insert(schema.clients).values(rows);
  await log(user, "cliente.importado", `Importou ${rows.length} cliente(s) em lote.`);
  return done(`${rows.length} cliente(s) importado(s).`);
}

/** Distribui automaticamente os clientes sem responsável, sem tirar ninguém da Zona Verde. */
export async function autoDistributeUnassigned(): Promise<ActionResult> {
  const user = await requireUser();
  const [settings, clusterRows, collabRows, clientRows] = await Promise.all([
    getSettings(),
    db.select().from(schema.clusters),
    db.select().from(schema.collaborators),
    db.select().from(schema.clients),
  ]);
  if (!collabRows.length) return fail("Cadastre colaboradoras antes de distribuir.");
  const clusterById = new Map(clusterRows.map((c) => [c.id, c]));
  const team = collabRows.map((c) => ({
    id: c.id,
    capacity: weeklyCapacity(c),
    allocated: clientRows
      .filter((cl) => cl.collaboratorId === c.id)
      .reduce((s, cl) => s + clientHours(cl, clusterById), 0),
  }));
  const pending = clientRows
    .filter((cl) => !cl.collaboratorId)
    .map((cl) => ({ id: cl.id, hours: clientHours(cl, clusterById) }));
  if (!pending.length) return fail("Não há clientes sem responsável.");

  const plan = planDistribution(pending, team, settings.greenMax);
  if (!plan.assignments.length) {
    return fail("Nenhuma colaboradora tem folga na Zona Verde para receber esses clientes. Considere reforçar o time.");
  }

  const byCollaborator = new Map<string, string[]>();
  for (const a of plan.assignments) {
    byCollaborator.set(a.collaboratorId, [...(byCollaborator.get(a.collaboratorId) ?? []), a.clientId]);
  }
  const updates = [...byCollaborator.entries()].map(([collaboratorId, ids]) =>
    db.update(schema.clients).set({ collaboratorId, updatedAt: sql`now()` }).where(inArray(schema.clients.id, ids)),
  );
  const [first, ...rest] = updates;
  await db.batch([first, ...rest]);

  const msg =
    `Distribuiu ${plan.assignments.length} cliente(s) automaticamente.` +
    (plan.leftover.length ? ` ${plan.leftover.length} não couberam na Zona Verde.` : "");
  await log(user, "cliente.distribuido", msg);
  return done(msg);
}

/* ───────────────────────── Configurações ───────────────────────── */

const settingsInput = z
  .object({
    hoursPerDay: hours("Horas por dia", 24).refine((v) => v > 0, "Horas por dia deve ser maior que zero."),
    daysPerWeek: hours("Dias por semana", 7).refine((v) => v > 0, "Dias por semana deve ser maior que zero."),
    weeksPerMonth: hours("Semanas por mês", 5).refine((v) => v > 0, "Semanas por mês deve ser maior que zero."),
    greenMax: hours("Limite da Zona Verde", 200),
    yellowMax: hours("Limite da Zona Amarela", 300),
  })
  .refine((s) => s.yellowMax > s.greenMax, "O limite da Zona Amarela deve ser maior que o da Zona Verde.");
export type SettingsInput = z.input<typeof settingsInput>;

export async function updateSettings(input: SettingsInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = settingsInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  await db
    .insert(schema.settings)
    .values({ id: 1, ...parsed.data, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.settings.id, set: { ...parsed.data, updatedAt: new Date() } });
  await log(
    user,
    "configuracao.editada",
    `Atualizou parâmetros: ${parsed.data.hoursPerDay}h/dia, ${parsed.data.daysPerWeek} dias/semana, verde ≤ ${parsed.data.greenMax}%, amarela ≤ ${parsed.data.yellowMax}%.`,
  );
  return done("Parâmetros salvos.");
}

const clusterInput = z.object({
  name: z.string().trim().min(2, "Informe o nome do cluster.").max(40),
  weeklyHours: hours("Horas semanais", 168).refine((v) => v > 0, "Horas semanais deve ser maior que zero."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
});
export type ClusterInput = z.input<typeof clusterInput>;

export async function saveCluster(id: number | null, input: ClusterInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = clusterInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    if (id) {
      const [before] = await db.select().from(schema.clusters).where(eq(schema.clusters.id, id));
      if (!before) return fail("Cluster não encontrado.");
      await db.update(schema.clusters).set(parsed.data).where(eq(schema.clusters.id, id));
      await log(
        user,
        "cluster.editado",
        `Cluster ${parsed.data.name}: ${before.weeklyHours}h → ${parsed.data.weeklyHours}h semanais.`,
      );
    } else {
      const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${schema.clusters.sortOrder}), 0)` }).from(schema.clusters);
      await db.insert(schema.clusters).values({ ...parsed.data, sortOrder: Number(max) + 1 });
      await log(user, "cluster.criado", `Criou o cluster ${parsed.data.name} (${parsed.data.weeklyHours}h semanais).`);
    }
  } catch (e) {
    if (String(e).includes("unique")) return fail("Já existe um cluster com esse nome.");
    throw e;
  }
  return done("Cluster salvo.");
}

export async function deleteCluster(id: number): Promise<ActionResult> {
  const user = await requireUser();
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.clients)
    .where(eq(schema.clients.clusterId, id));
  if (count > 0) return fail(`Há ${count} cliente(s) neste cluster. Mova-os antes de excluir.`);
  const [removed] = await db.delete(schema.clusters).where(eq(schema.clusters.id, id)).returning({ name: schema.clusters.name });
  if (!removed) return fail("Cluster não encontrado.");
  await log(user, "cluster.removido", `Excluiu o cluster ${removed.name}.`);
  return done("Cluster excluído.");
}
