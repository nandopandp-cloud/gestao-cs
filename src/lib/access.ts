import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isAdminEmail, normalizeEmail, type Role } from "@/lib/allowlist";

export type Access = { role: Role; portfolioId: number | null };

/**
 * Diz se um e-mail pode entrar e com qual papel: administrador (lista no código)
 * ou gestora (e-mail vinculado a uma carteira em Configurações). null = sem acesso.
 */
export async function resolveAccess(email: string | null | undefined): Promise<Access | null> {
  const e = normalizeEmail(email);
  if (!e) return null;
  if (isAdminEmail(e)) return { role: "admin", portfolioId: null };
  const [row] = await db
    .select({ portfolioId: schema.portfolioManagers.portfolioId })
    .from(schema.portfolioManagers)
    .where(eq(schema.portfolioManagers.email, e))
    .limit(1);
  return row ? { role: "gestor", portfolioId: row.portfolioId } : null;
}
