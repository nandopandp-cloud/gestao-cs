/**
 * Popula a base com um time e uma carteira FICTÍCIOS para demonstração.
 * Só roda se não houver colaboradoras nem clientes cadastrados.
 * Uso: npm run db:seed:demo   |   Limpar: npm run db:seed:demo -- --clear
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { like, sql } from "drizzle-orm";
import * as schema from "../src/db/schema";

const db = drizzle(neon(process.env.DATABASE_URL!), { schema });
const TAG = "[demo]";

const TEAM = [
  ["Beatriz Lima", "Consultora de CS", 8],
  ["Camila Souza", "Consultora de CS", 8],
  ["Daniela Rocha", "Consultora de CS", 8],
  ["Fernanda Alves", "Analista de CS", 8],
  ["Juliana Martins", "Consultora de CS", 6],
] as const;

// [cluster, quantidade por colaboradora (índice do TEAM) ]
const PLAN: Record<string, number[]> = {
  Piloto: [1, 0, 1, 1, 0],
  Bronze: [2, 1, 1, 0, 1],
  Prata: [1, 1, 0, 1, 1],
  Ouro: [0, 1, 1, 1, 0],
};
const SCHOOLS = ["Colégio", "Escola", "Instituto", "Rede", "Centro Educacional", "Colégio Municipal"];
const NAMES = ["Aurora", "Horizonte", "Saber", "Nova Era", "Caminhos", "Futuro", "Primavera", "Ipê", "Mirante", "Araucária", "Girassol", "Atlântico", "Vale Verde", "Monte Alto", "Pioneiro", "Esperança", "Cerrado", "Litoral", "Estrela", "Bandeirantes"];
const SUBS = ["Sul", "Sudeste", "Nordeste", "Centro-Oeste"];

async function main() {
  if (process.argv.includes("--clear")) {
    await db.delete(schema.clients).where(like(schema.clients.notes, `${TAG}%`));
    await db.delete(schema.collaborators).where(like(schema.collaborators.role, `%${TAG}`));
    console.log("✓ Dados de demonstração removidos.");
    return;
  }
  const [{ n }] = await db.select({ n: sql<number>`(select count(*) from collaborators) + (select count(*) from clients)` }).from(sql`(select 1) t`);
  if (Number(n) > 0) {
    console.log("Já existem dados cadastrados — demo não aplicada.");
    return;
  }
  const clusters = await db.select().from(schema.clusters);
  const team = await db
    .insert(schema.collaborators)
    .values(TEAM.map(([name, role, h]) => ({ name, role: `${role} ${TAG}`, hoursPerDay: h })))
    .returning();
  let k = 0;
  const rows: (typeof schema.clients.$inferInsert)[] = [];
  for (const [clusterName, perCollab] of Object.entries(PLAN)) {
    const cluster = clusters.find((c) => c.name === clusterName)!;
    perCollab.forEach((qty, i) => {
      for (let q = 0; q < qty; q++, k++) {
        rows.push({
          name: `${SCHOOLS[k % SCHOOLS.length]} ${NAMES[k % NAMES.length]}`,
          clusterId: cluster.id,
          collaboratorId: team[i].id,
          subportfolio: SUBS[k % SUBS.length],
          notes: `${TAG} cliente fictício`,
        });
      }
    });
  }
  // alguns clientes ainda sem responsável
  for (const clusterName of ["Bronze", "Piloto", "Prata"]) {
    const cluster = clusters.find((c) => c.name === clusterName)!;
    rows.push({ name: `${SCHOOLS[k % SCHOOLS.length]} ${NAMES[k % NAMES.length]}`, clusterId: cluster.id, subportfolio: SUBS[k % SUBS.length], notes: `${TAG} cliente fictício` });
    k++;
  }
  await db.insert(schema.clients).values(rows);
  console.log(`✓ Demo criada: ${team.length} colaboradoras, ${rows.length} clientes.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
