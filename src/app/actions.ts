"use server";

import { and, eq, inArray, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { clientHours, planDistribution, weeklyCapacity } from "@/lib/capacity";
import { getSettings } from "@/lib/data";
import { recordDailySnapshotSafe } from "@/lib/history";
import { isAdminEmail } from "@/lib/allowlist";
import { ROLES } from "@/lib/roles";
import { getScope, PORTFOLIO_COOKIE, type Scope } from "@/lib/session";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });
const DENIED = "Você não tem permissão para alterar esta carteira.";

function logEntry(scope: Scope, portfolioId: number | null, action: string, description: string) {
  return db.insert(schema.activityLog).values({
    portfolioId,
    actorEmail: scope.user.email,
    actorName: scope.user.name,
    action,
    description,
  });
}

/** Conclui uma alteração: atualiza as telas e, depois da resposta, grava a fotografia do dia para o histórico. */
function done(message?: string, { record = true }: { record?: boolean } = {}): ActionResult {
  revalidatePath("/", "layout");
  if (record) after(recordDailySnapshotSafe);
  return { ok: true, message };
}

function firstIssue(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Dados inválidos.";
}

function canEdit(scope: Scope, portfolioId: number): boolean {
  return scope.isAdmin || scope.user.ownPortfolioId === portfolioId;
}

/** Carteira onde um novo registro deve ser criado. */
function targetPortfolio(scope: Scope, requested: number | null | undefined): number | string {
  if (!scope.isAdmin) return scope.user.ownPortfolioId ?? "Sua conta ainda não está vinculada a uma carteira.";
  const id = requested ?? scope.portfolioId;
  if (id == null) return "Selecione a carteira.";
  if (!scope.portfolios.some((p) => p.id === id)) return "Carteira inválida.";
  return id;
}

const hours = (label: string, max: number) =>
  z.number({ error: `${label} inválido.` }).min(0, `${label} não pode ser negativo.`).max(max, `${label} acima do permitido.`);

/* ───────────────────────── Carteira em foco (admin) ───────────────────────── */

export async function selectPortfolio(portfolioId: number | null): Promise<ActionResult> {
  const scope = await getScope();
  if (!scope.isAdmin) return fail(DENIED);
  const jar = await cookies();
  if (portfolioId == null) jar.delete(PORTFOLIO_COOKIE);
  else if (scope.portfolios.some((p) => p.id === portfolioId)) {
    jar.set(PORTFOLIO_COOKIE, String(portfolioId), { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 365 });
  } else return fail("Carteira inválida.");
  return done(undefined, { record: false });
}

/* ───────────────────────── Colaboradoras ───────────────────────── */

const collaboratorInput = z.object({
  portfolioId: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(2, "Informe o nome da colaboradora.").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160)
    .refine((v) => v === "" || z.email().safeParse(v).success, "E-mail inválido.")
    .transform((v) => (v === "" ? null : v)),
  role: z.enum(ROLES, { error: "Selecione o cargo." }),
  /** undefined = manter, null = remover, string = nova foto (data URL já redimensionada no navegador). */
  avatar: z
    .string()
    .max(400_000, "A foto ficou grande demais. Tente outra imagem.")
    .regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, "Formato de imagem inválido.")
    .nullable()
    .optional(),
});
export type CollaboratorInput = z.input<typeof collaboratorInput>;

export async function createCollaborator(input: CollaboratorInput): Promise<ActionResult> {
  const scope = await getScope();
  const parsed = collaboratorInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { portfolioId: requested, avatar, ...data } = parsed.data;
  const portfolioId = targetPortfolio(scope, requested);
  if (typeof portfolioId === "string") return fail(portfolioId);
  // Jornada é a padrão do time (Configurações), igual para todas as colaboradoras.
  const { hoursPerDay, daysPerWeek } = await getSettings();
  await db.batch([
    db.insert(schema.collaborators).values({
      ...data,
      hoursPerDay,
      daysPerWeek,
      portfolioId,
      avatar: avatar ?? null,
      avatarUpdatedAt: avatar ? new Date() : null,
    }),
    logEntry(scope, portfolioId, "colaboradora.criada", `Adicionou ${data.name} ao time (${weeklyCapacity({ hoursPerDay, daysPerWeek })}h/semana).`),
  ]);
  return done(`${data.name} foi adicionada ao time.`);
}

export async function updateCollaborator(id: string, input: CollaboratorInput): Promise<ActionResult> {
  const scope = await getScope();
  const parsed = collaboratorInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { portfolioId: _ignored, avatar, ...data } = parsed.data;
  const [current] = await db
    .select({ portfolioId: schema.collaborators.portfolioId })
    .from(schema.collaborators)
    .where(eq(schema.collaborators.id, id));
  if (!current) return fail("Colaboradora não encontrada.");
  if (!canEdit(scope, current.portfolioId)) return fail(DENIED);
  const avatarPatch = avatar === undefined ? {} : { avatar, avatarUpdatedAt: avatar ? new Date() : null };
  await db.batch([
    db.update(schema.collaborators).set({ ...data, ...avatarPatch }).where(eq(schema.collaborators.id, id)),
    logEntry(scope, current.portfolioId, "colaboradora.editada", `Atualizou os dados de ${data.name}.`),
  ]);
  return done("Dados atualizados.");
}

export async function deleteCollaborator(id: string): Promise<ActionResult> {
  const scope = await getScope();
  const [col] = await db
    .select({ name: schema.collaborators.name, portfolioId: schema.collaborators.portfolioId })
    .from(schema.collaborators)
    .where(eq(schema.collaborators.id, id));
  if (!col) return fail("Colaboradora não encontrada.");
  if (!canEdit(scope, col.portfolioId)) return fail(DENIED);
  const [freed] = await db.batch([
    db
      .update(schema.clients)
      .set({ collaboratorId: null, updatedAt: new Date() })
      .where(eq(schema.clients.collaboratorId, id))
      .returning({ id: schema.clients.id }),
    db.delete(schema.collaborators).where(eq(schema.collaborators.id, id)),
  ]);
  await logEntry(scope, col.portfolioId, "colaboradora.removida", `Removeu ${col.name} do time. ${freed.length} cliente(s) ficaram sem responsável.`);
  return done(`${col.name} foi removida. ${freed.length} cliente(s) aguardam redistribuição.`);
}

/* ───────────────────────── Clientes ───────────────────────── */

const clientInput = z.object({
  portfolioId: z.number().int().positive().nullable().optional(),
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

/** Confere que a responsável existe e é da mesma carteira do cliente. Retorna o nome dela. */
async function checkOwner(collaboratorId: string | null, portfolioId: number): Promise<{ name: string } | string> {
  if (!collaboratorId) return { name: "sem responsável" };
  const [c] = await db
    .select({ name: schema.collaborators.name, portfolioId: schema.collaborators.portfolioId })
    .from(schema.collaborators)
    .where(eq(schema.collaborators.id, collaboratorId));
  if (!c) return "Colaboradora não encontrada.";
  if (c.portfolioId !== portfolioId) return "A responsável precisa ser da mesma carteira do cliente.";
  return { name: c.name };
}

export async function createClient(input: ClientInput): Promise<ActionResult> {
  const scope = await getScope();
  const parsed = clientInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { portfolioId: requested, ...data } = parsed.data;
  const portfolioId = targetPortfolio(scope, requested);
  if (typeof portfolioId === "string") return fail(portfolioId);
  const owner = await checkOwner(data.collaboratorId, portfolioId);
  if (typeof owner === "string") return fail(owner);
  await db.batch([
    db.insert(schema.clients).values({ ...data, portfolioId }),
    logEntry(scope, portfolioId, "cliente.criado", `Cadastrou o cliente ${data.name} (${owner.name}).`),
  ]);
  return done(`Cliente ${data.name} cadastrado.`);
}

export async function updateClient(id: string, input: ClientInput): Promise<ActionResult> {
  const scope = await getScope();
  const parsed = clientInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { portfolioId: requested, ...data } = parsed.data;
  const [current] = await db.select().from(schema.clients).where(eq(schema.clients.id, id));
  if (!current) return fail("Cliente não encontrado.");
  if (!canEdit(scope, current.portfolioId)) return fail(DENIED);

  // Só o admin pode mudar o cliente de carteira; nesse caso ele fica sem responsável se ela for de outra carteira.
  let portfolioId = current.portfolioId;
  if (scope.isAdmin && requested && requested !== current.portfolioId) {
    if (!scope.portfolios.some((p) => p.id === requested)) return fail("Carteira inválida.");
    portfolioId = requested;
  }
  let collaboratorId = data.collaboratorId;
  const owner = await checkOwner(collaboratorId, portfolioId);
  if (typeof owner === "string") {
    if (portfolioId === current.portfolioId) return fail(owner);
    collaboratorId = null;
  }
  const moved = portfolioId !== current.portfolioId;
  const portfolioName = scope.portfolios.find((p) => p.id === portfolioId)?.name;
  await db.batch([
    db
      .update(schema.clients)
      .set({ ...data, collaboratorId, portfolioId, updatedAt: new Date() })
      .where(eq(schema.clients.id, id)),
    logEntry(
      scope,
      portfolioId,
      moved ? "cliente.transferido" : "cliente.editado",
      moved ? `Transferiu o cliente ${data.name} para a ${portfolioName}.` : `Atualizou o cliente ${data.name}.`,
    ),
  ]);
  return done(moved ? `Cliente transferido para a ${portfolioName}.` : "Cliente atualizado.");
}

export async function deleteClient(id: string): Promise<ActionResult> {
  const scope = await getScope();
  const [current] = await db.select().from(schema.clients).where(eq(schema.clients.id, id));
  if (!current) return fail("Cliente não encontrado.");
  if (!canEdit(scope, current.portfolioId)) return fail(DENIED);
  await db.batch([
    db.delete(schema.clients).where(eq(schema.clients.id, id)),
    logEntry(scope, current.portfolioId, "cliente.removido", `Removeu o cliente ${current.name} da carteira.`),
  ]);
  return done(`Cliente ${current.name} removido.`);
}

export async function assignClient(clientId: string, collaboratorId: string | null): Promise<ActionResult> {
  const scope = await getScope();
  const ids = z.object({ clientId: z.uuid(), collaboratorId: z.uuid().nullable() }).safeParse({ clientId, collaboratorId });
  if (!ids.success) return fail("Dados inválidos.");

  // Uma única ida ao banco para ler o cliente e as duas colaboradoras envolvidas.
  const [clientRows, collabRows] = await db.batch([
    db.select().from(schema.clients).where(eq(schema.clients.id, clientId)),
    db
      .select({ id: schema.collaborators.id, name: schema.collaborators.name, portfolioId: schema.collaborators.portfolioId })
      .from(schema.collaborators)
      .where(
        or(
          sql`${schema.collaborators.id} = (select ${schema.clients.collaboratorId} from ${schema.clients} where ${schema.clients.id} = ${clientId})`,
          collaboratorId ? eq(schema.collaborators.id, collaboratorId) : undefined,
        ),
      ),
  ]);
  const client = clientRows[0];
  if (!client) return fail("Cliente não encontrado.");
  if (!canEdit(scope, client.portfolioId)) return fail(DENIED);
  if (client.collaboratorId === collaboratorId) return { ok: true };
  const nameOf = (id: string | null) => (id ? (collabRows.find((c) => c.id === id)?.name ?? "colaboradora removida") : "sem responsável");
  if (collaboratorId) {
    const target = collabRows.find((c) => c.id === collaboratorId);
    if (!target) return fail("Colaboradora não encontrada.");
    if (target.portfolioId !== client.portfolioId) return fail("A responsável precisa ser da mesma carteira do cliente.");
  }
  const from = nameOf(client.collaboratorId);
  const to = nameOf(collaboratorId);
  await db.batch([
    db.update(schema.clients).set({ collaboratorId, updatedAt: new Date() }).where(eq(schema.clients.id, clientId)),
    logEntry(scope, client.portfolioId, "cliente.realocado", `Realocou ${client.name}: ${from} → ${to}.`),
  ]);
  return done(`${client.name} agora está com ${to}.`);
}

/**
 * Edição rápida direto na tabela: troca de cluster ou de horas semanais.
 * Ao trocar o cluster, as horas voltam a seguir o padrão do novo cluster.
 * Horas iguais ao padrão do cluster removem a personalização.
 */
export async function quickUpdateClient(
  clientId: string,
  patch: { clusterId?: number; weeklyHours?: number | null },
): Promise<ActionResult> {
  const scope = await getScope();
  const parsed = z
    .object({
      clientId: z.uuid(),
      clusterId: z.number().int().positive().optional(),
      weeklyHours: hours("Horas semanais", 168).nullable().optional(),
    })
    .safeParse({ clientId, ...patch });
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const [[client], clusterRows] = await db.batch([
    db.select().from(schema.clients).where(eq(schema.clients.id, clientId)),
    db.select().from(schema.clusters),
  ]);
  if (!client) return fail("Cliente não encontrado.");
  if (!canEdit(scope, client.portfolioId)) return fail(DENIED);
  const clusterById = new Map(clusterRows.map((c) => [c.id, c]));
  const fmt = (n: number) => `${Math.round(n * 100) / 100}h`.replace(".", ",");

  let set: { clusterId?: number; weeklyHoursOverride: number | null };
  let description: string;
  if (parsed.data.clusterId !== undefined) {
    const next = clusterById.get(parsed.data.clusterId);
    if (!next) return fail("Cluster inválido.");
    if (next.id === client.clusterId) return { ok: true };
    set = { clusterId: next.id, weeklyHoursOverride: null };
    description = `Alterou o cluster de ${client.name}: ${clusterById.get(client.clusterId)?.name ?? "—"} → ${next.name} (${fmt(next.weeklyHours)}/semana).`;
  } else if (parsed.data.weeklyHours !== undefined) {
    const standard = clusterById.get(client.clusterId)?.weeklyHours ?? 0;
    const value = parsed.data.weeklyHours;
    const override = value == null || Math.abs(value - standard) < 1e-9 ? null : Math.round(value * 100) / 100;
    if (override === client.weeklyHoursOverride) return { ok: true };
    const before = client.weeklyHoursOverride ?? standard;
    set = { weeklyHoursOverride: override };
    description =
      override == null
        ? `Voltou as horas de ${client.name} ao padrão do cluster (${fmt(standard)}/semana).`
        : `Alterou as horas de ${client.name}: ${fmt(before)} → ${fmt(override)}/semana.`;
  } else {
    return fail("Nada para alterar.");
  }

  await db.batch([
    db
      .update(schema.clients)
      .set({ ...set, updatedAt: new Date() })
      .where(eq(schema.clients.id, clientId)),
    logEntry(scope, client.portfolioId, "cliente.editado", description),
  ]);
  return done(description.replace(/^Alterou/, "Alterado:").replace(/^Voltou/, "Restaurado:"));
}

/**
 * Importação em lote. Uma linha por cliente:
 *   Nome do cliente; Cluster; Responsável (opcional); Subcarteira (opcional)
 * Aceita ";" , "," ou TAB como separador.
 */
export async function importClients(text: string, requestedPortfolio?: number | null): Promise<ActionResult> {
  const scope = await getScope();
  if (typeof text !== "string" || text.length > 200_000) return fail("Conteúdo inválido.");
  const portfolioId = targetPortfolio(scope, requestedPortfolio);
  if (typeof portfolioId === "string") return fail(portfolioId);
  const [clusterRows, collabRows] = await db.batch([
    db.select().from(schema.clusters),
    db
      .select({ id: schema.collaborators.id, name: schema.collaborators.name, email: schema.collaborators.email })
      .from(schema.collaborators)
      .where(eq(schema.collaborators.portfolioId, portfolioId)),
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
      if (!collaboratorId) return errors.push(`Linha ${n}: responsável "${owner}" não encontrada nesta carteira.`);
    }
    rows.push({ portfolioId, name: name.slice(0, 160), clusterId, collaboratorId, subportfolio: sub ? sub.slice(0, 80) : null });
  });

  if (errors.length) return fail(errors.slice(0, 6).join("\n") + (errors.length > 6 ? `\n…e mais ${errors.length - 6}.` : ""));
  if (!rows.length) return fail("Nenhuma linha para importar.");
  if (rows.length > 2000) return fail("Importe no máximo 2.000 clientes por vez.");

  await db.batch([
    db.insert(schema.clients).values(rows),
    logEntry(scope, portfolioId, "cliente.importado", `Importou ${rows.length} cliente(s) em lote.`),
  ]);
  return done(`${rows.length} cliente(s) importado(s).`);
}

/** Distribui automaticamente os clientes sem responsável, sem tirar ninguém da Zona Verde. Cada carteira usa só o próprio time. */
export async function autoDistributeUnassigned(): Promise<ActionResult> {
  const scope = await getScope();
  const visible = scope.portfolioId != null ? [scope.portfolioId] : scope.isAdmin ? scope.portfolios.map((p) => p.id) : [];
  if (!visible.length) return fail(DENIED);
  const [settings, [clusterRows, collabRows, clientRows]] = await Promise.all([
    getSettings(),
    db.batch([
      db.select().from(schema.clusters),
      db
        .select({
          id: schema.collaborators.id,
          portfolioId: schema.collaborators.portfolioId,
          hoursPerDay: schema.collaborators.hoursPerDay,
          daysPerWeek: schema.collaborators.daysPerWeek,
        })
        .from(schema.collaborators)
        .where(inArray(schema.collaborators.portfolioId, visible)),
      db.select().from(schema.clients).where(inArray(schema.clients.portfolioId, visible)),
    ]),
  ]);
  if (!collabRows.length) return fail("Cadastre colaboradoras antes de distribuir.");
  const clusterById = new Map(clusterRows.map((c) => [c.id, c]));

  const assignments: { clientId: string; collaboratorId: string }[] = [];
  let leftover = 0;
  for (const portfolioId of visible) {
    const team = collabRows
      .filter((c) => c.portfolioId === portfolioId)
      .map((c) => ({
        id: c.id,
        capacity: weeklyCapacity(c),
        allocated: clientRows.filter((cl) => cl.collaboratorId === c.id).reduce((s, cl) => s + clientHours(cl, clusterById), 0),
      }));
    const pending = clientRows
      .filter((cl) => cl.portfolioId === portfolioId && !cl.collaboratorId)
      .map((cl) => ({ id: cl.id, hours: clientHours(cl, clusterById) }));
    if (!pending.length) continue;
    const plan = planDistribution(pending, team, settings.greenMax);
    assignments.push(...plan.assignments);
    leftover += plan.leftover.length;
  }
  if (!assignments.length && !leftover) return fail("Não há clientes sem responsável.");
  if (!assignments.length) {
    return fail("Nenhuma colaboradora tem folga na Zona Verde para receber esses clientes. Considere reforçar o time.");
  }

  const byCollaborator = new Map<string, string[]>();
  for (const a of assignments) byCollaborator.set(a.collaboratorId, [...(byCollaborator.get(a.collaboratorId) ?? []), a.clientId]);
  const msg = `Distribuiu ${assignments.length} cliente(s) automaticamente.` + (leftover ? ` ${leftover} não couberam na Zona Verde.` : "");
  const updates = [...byCollaborator.entries()].map(([collaboratorId, ids]) =>
    db.update(schema.clients).set({ collaboratorId, updatedAt: sql`now()` }).where(inArray(schema.clients.id, ids)),
  );
  await db.batch([logEntry(scope, scope.portfolioId, "cliente.distribuido", msg), ...updates]);
  return done(msg);
}

/* ───────────────────────── Configurações (somente admin) ───────────────────────── */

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

const ADMIN_ONLY = "Somente o administrador pode alterar as configurações gerais.";

export async function updateSettings(input: SettingsInput): Promise<ActionResult> {
  const scope = await getScope();
  if (!scope.isAdmin) return fail(ADMIN_ONLY);
  const parsed = settingsInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  await db.batch([
    db
      .insert(schema.settings)
      .values({ id: 1, ...parsed.data, updatedAt: new Date() })
      .onConflictDoUpdate({ target: schema.settings.id, set: { ...parsed.data, updatedAt: new Date() } }),
    // A jornada padrão vale para todas as colaboradoras.
    db.update(schema.collaborators).set({ hoursPerDay: parsed.data.hoursPerDay, daysPerWeek: parsed.data.daysPerWeek }),
    logEntry(
      scope,
      null,
      "configuracao.editada",
      `Atualizou parâmetros: ${parsed.data.hoursPerDay}h/dia, ${parsed.data.daysPerWeek} dias/semana, verde ≤ ${parsed.data.greenMax}%, amarela ≤ ${parsed.data.yellowMax}%.`,
    ),
  ]);
  return done("Parâmetros salvos.");
}

const clusterInput = z.object({
  name: z.string().trim().min(2, "Informe o nome do cluster.").max(40),
  weeklyHours: hours("Horas semanais", 168).refine((v) => v > 0, "Horas semanais deve ser maior que zero."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
});
export type ClusterInput = z.input<typeof clusterInput>;

export async function saveCluster(id: number | null, input: ClusterInput): Promise<ActionResult> {
  const scope = await getScope();
  if (!scope.isAdmin) return fail(ADMIN_ONLY);
  const parsed = clusterInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    if (id) {
      const [before] = await db.select().from(schema.clusters).where(eq(schema.clusters.id, id));
      if (!before) return fail("Cluster não encontrado.");
      await db.batch([
        db.update(schema.clusters).set(parsed.data).where(eq(schema.clusters.id, id)),
        logEntry(scope, null, "cluster.editado", `Cluster ${parsed.data.name}: ${before.weeklyHours}h → ${parsed.data.weeklyHours}h semanais.`),
      ]);
    } else {
      await db.batch([
        db.insert(schema.clusters).values({
          ...parsed.data,
          sortOrder: sql`(select coalesce(max(${schema.clusters.sortOrder}), 0) + 1 from ${schema.clusters})`,
        }),
        logEntry(scope, null, "cluster.criado", `Criou o cluster ${parsed.data.name} (${parsed.data.weeklyHours}h semanais).`),
      ]);
    }
  } catch (e) {
    if (String(e).includes("unique")) return fail("Já existe um cluster com esse nome.");
    throw e;
  }
  return done("Cluster salvo.");
}

export async function deleteCluster(id: number): Promise<ActionResult> {
  const scope = await getScope();
  if (!scope.isAdmin) return fail(ADMIN_ONLY);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.clients)
    .where(eq(schema.clients.clusterId, id));
  if (count > 0) return fail(`Há ${count} cliente(s) neste cluster. Mova-os antes de excluir.`);
  const [removed] = await db.delete(schema.clusters).where(eq(schema.clusters.id, id)).returning({ name: schema.clusters.name });
  if (!removed) return fail("Cluster não encontrado.");
  await logEntry(scope, null, "cluster.removido", `Excluiu o cluster ${removed.name}.`);
  return done("Cluster excluído.");
}

const managerEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(160)
  .refine((v) => z.email().safeParse(v).success, { error: (i) => `E-mail inválido: ${String(i.input)}.` })
  .refine((v) => !isAdminEmail(v), { error: (i) => `${String(i.input)} é administrador e já vê todas as carteiras.` });

const portfolioInput = z.object({
  name: z.string().trim().min(2, "Informe o nome da carteira.").max(60),
  managerName: z
    .string()
    .trim()
    .max(120)
    .transform((v) => v || null),
  managerEmails: z
    .array(managerEmail)
    .max(20, "Máximo de 20 e-mails por carteira.")
    .transform((list) => [...new Set(list)]),
});
export type PortfolioInput = z.input<typeof portfolioInput>;

export async function savePortfolio(id: number | null, input: PortfolioInput): Promise<ActionResult> {
  const scope = await getScope();
  if (!scope.isAdmin) return fail(ADMIN_ONLY);
  const parsed = portfolioInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { name, managerName, managerEmails } = parsed.data;

  // Cada e-mail só pode gerir uma carteira.
  if (managerEmails.length) {
    const taken = await db
      .select({ email: schema.portfolioManagers.email, portfolio: schema.portfolios.name })
      .from(schema.portfolioManagers)
      .innerJoin(schema.portfolios, eq(schema.portfolios.id, schema.portfolioManagers.portfolioId))
      .where(
        id
          ? and(inArray(schema.portfolioManagers.email, managerEmails), ne(schema.portfolioManagers.portfolioId, id))
          : inArray(schema.portfolioManagers.email, managerEmails),
      )
      .limit(1);
    if (taken[0]) return fail(`${taken[0].email} já está vinculado à ${taken[0].portfolio}. Remova de lá antes.`);
  }

  const emailsText = managerEmails.length ? managerEmails.join(", ") : "nenhum e-mail";
  // Insere os e-mails pelo nome da carteira para funcionar também na criação (mesma transação).
  const portfolioIdSql = id ?? sql<number>`(select ${schema.portfolios.id} from ${schema.portfolios} where ${schema.portfolios.name} = ${name})`;
  const insertManagers = managerEmails.length
    ? [db.insert(schema.portfolioManagers).values(managerEmails.map((email) => ({ email, portfolioId: portfolioIdSql })))]
    : [];
  try {
    if (id) {
      await db.batch([
        db.update(schema.portfolios).set({ name, managerName }).where(eq(schema.portfolios.id, id)),
        db.delete(schema.portfolioManagers).where(eq(schema.portfolioManagers.portfolioId, id)),
        ...insertManagers,
        logEntry(scope, id, "carteira.editada", `Atualizou a ${name} (gestora: ${managerName ?? "—"}; acesso: ${emailsText}).`),
      ]);
    } else {
      await db.batch([
        db.insert(schema.portfolios).values({
          name,
          managerName,
          sortOrder: sql`(select coalesce(max(${schema.portfolios.sortOrder}), 0) + 1 from ${schema.portfolios})`,
        }),
        ...insertManagers,
        logEntry(scope, null, "carteira.criada", `Criou a ${name} (acesso: ${emailsText}).`),
      ]);
    }
  } catch (e) {
    if (String(e).includes("unique") || String(e).includes("duplicate")) return fail("Já existe uma carteira com esse nome ou um desses e-mails já está em outra carteira.");
    throw e;
  }
  return done("Carteira salva.");
}
