/**
 * Cria os parâmetros padrão e os clusters iniciais (idempotente).
 * Uso: npm run db:seed
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";

const db = drizzle(neon(process.env.DATABASE_URL!), { schema });

const CLUSTERS = [
  { name: "Piloto", weeklyHours: 12, color: "#0ea5e9", sortOrder: 1 },
  { name: "Bronze", weeklyHours: 8, color: "#c2410c", sortOrder: 2 },
  { name: "Prata", weeklyHours: 14, color: "#64748b", sortOrder: 3 },
  { name: "Ouro", weeklyHours: 22, color: "#d97706", sortOrder: 4 },
];

async function main() {
  await db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing();
  await db.insert(schema.clusters).values(CLUSTERS).onConflictDoNothing({ target: schema.clusters.name });
  console.log("✓ Parâmetros e clusters prontos.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
