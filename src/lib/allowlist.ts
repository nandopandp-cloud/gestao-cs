/**
 * Papéis de acesso à plataforma (login exclusivo via Google).
 *
 * - admin: vê e edita todas as carteiras, a visão consolidada e as configurações gerais.
 *   Definidos aqui no código; só mudam com um novo deploy.
 * - gestor: vê e edita apenas a carteira à qual o e-mail está vinculado
 *   (Configurações → Carteiras). Uma carteira pode ter vários e-mails.
 *
 * Qualquer outro e-mail é recusado, mesmo com login Google válido.
 */
export type Role = "admin" | "gestor";

export const ADMIN_EMAILS: readonly string[] = ["fernando.rodrigues@jovensgenios.com"];

export function normalizeEmail(email: string | null | undefined): string | null {
  const e = email?.trim().toLowerCase();
  return e ? e : null;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  const e = normalizeEmail(email);
  return !!e && ADMIN_EMAILS.includes(e);
}
