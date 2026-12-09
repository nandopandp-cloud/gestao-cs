import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL não configurada. Defina a variável no .env.local ou nas Environment Variables da Vercel.");
  }
  return drizzle(neon(url), { schema });
}

type Db = ReturnType<typeof createDb>;
let instance: Db | null = null;

/**
 * Conexão criada sob demanda: o build (`next build`) importa os módulos das páginas
 * sem precisar das variáveis de ambiente; a DATABASE_URL só é exigida na primeira consulta.
 */
export const db = new Proxy({} as Db, {
  get(_target, prop) {
    instance ??= createDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export { schema };
