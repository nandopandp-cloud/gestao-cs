import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/** Parâmetros globais da operação (linha única, id = 1). */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  hoursPerDay: doublePrecision("hours_per_day").notNull().default(8),
  daysPerWeek: doublePrecision("days_per_week").notNull().default(5),
  weeksPerMonth: doublePrecision("weeks_per_month").notNull().default(4),
  /** Limite superior da Zona Verde (%). */
  greenMax: doublePrecision("green_max").notNull().default(85),
  /** Limite superior da Zona Amarela (%). Acima disso é Zona Vermelha. */
  yellowMax: doublePrecision("yellow_max").notNull().default(100),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Clusters de carteira (Piloto, Bronze, Prata, Ouro…). */
export const clusters = pgTable("clusters", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  weeklyHours: doublePrecision("weekly_hours").notNull(),
  color: text("color").notNull().default("#7c5cdb"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Carteiras: cada uma pertence a uma gestora (Carteira 1 = Amanda, Carteira 2 = Rayane, Carteira 3 = Rosana). */
export const portfolios = pgTable("portfolios", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  managerName: text("manager_name"),
  /** E-mail da gestora responsável. Ela vê e edita apenas esta carteira. */
  managerEmail: text("manager_email").unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Colaboradoras do time de Sucesso do Cliente. */
export const collaborators = pgTable("collaborators", {
  id: uuid("id").primaryKey().defaultRandom(),
  portfolioId: integer("portfolio_id")
    .notNull()
    .references(() => portfolios.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  email: text("email"),
  role: text("role").notNull().default("Consultora de CS"),
  hoursPerDay: doublePrecision("hours_per_day").notNull().default(8),
  daysPerWeek: doublePrecision("days_per_week").notNull().default(5),
  /** Foto (data URL, já redimensionada no navegador para 256×256). Servida por /api/avatar/[id]. */
  avatar: text("avatar"),
  avatarUpdatedAt: timestamp("avatar_updated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Clientes da carteira. Cada cliente pertence a um cluster e (opcionalmente) a uma colaboradora. */
export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  portfolioId: integer("portfolio_id")
    .notNull()
    .references(() => portfolios.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  clusterId: integer("cluster_id")
    .notNull()
    .references(() => clusters.id, { onDelete: "restrict" }),
  collaboratorId: uuid("collaborator_id").references(() => collaborators.id, {
    onDelete: "set null",
  }),
  /** Quando preenchido, substitui as horas semanais padrão do cluster. */
  weeklyHoursOverride: doublePrecision("weekly_hours_override"),
  /** Agrupador livre dentro da carteira (ex.: rede, região, segmento). */
  subportfolio: text("subportfolio"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Histórico de alterações feitas pelas gestoras. */
export const activityLog = pgTable("activity_log", {
  id: serial("id").primaryKey(),
  portfolioId: integer("portfolio_id").references(() => portfolios.id, { onDelete: "set null" }),
  actorEmail: text("actor_email").notNull(),
  actorName: text("actor_name"),
  action: text("action").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Fotografia diária de cada carteira (gravada após cada alteração; vale até a próxima).
 * Alimenta os gráficos de evolução e os relatórios por período.
 */
export const portfolioDaily = pgTable(
  "portfolio_daily",
  {
    day: date("day", { mode: "string" }).notNull(),
    portfolioId: integer("portfolio_id")
      .notNull()
      .references(() => portfolios.id, { onDelete: "cascade" }),
    clients: integer("clients").notNull(),
    assignedClients: integer("assigned_clients").notNull(),
    demandHours: doublePrecision("demand_hours").notNull(),
    headcount: integer("headcount").notNull(),
    capacityHours: doublePrecision("capacity_hours").notNull(),
    headcountHealthy: integer("headcount_healthy").notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.day, t.portfolioId] })],
);

/** Fotografia diária de cada colaboradora. Sem FK: o histórico continua mesmo se ela sair do time. */
export const collaboratorDaily = pgTable(
  "collaborator_daily",
  {
    day: date("day", { mode: "string" }).notNull(),
    collaboratorId: uuid("collaborator_id").notNull(),
    portfolioId: integer("portfolio_id")
      .notNull()
      .references(() => portfolios.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role").notNull(),
    clients: integer("clients").notNull(),
    allocatedHours: doublePrecision("allocated_hours").notNull(),
    capacityHours: doublePrecision("capacity_hours").notNull(),
  },
  (t) => [primaryKey({ columns: [t.day, t.collaboratorId] }), index("collaborator_daily_portfolio_day").on(t.portfolioId, t.day)],
);
