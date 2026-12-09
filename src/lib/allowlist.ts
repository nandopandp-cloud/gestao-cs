/**
 * Únicas contas autorizadas a acessar a plataforma, com o papel de cada uma.
 * Mesmo com login Google válido, qualquer outro e-mail é recusado.
 *
 * - admin: vê e edita todas as carteiras, a visão consolidada e as configurações gerais.
 * - gestor: vê e edita apenas a carteira em que está cadastrada como gestora
 *   (Configurações → Carteiras, campo "E-mail da gestora").
 *
 * Para incluir/remover alguém, altere esta lista e faça um novo deploy.
 */
export type Role = "admin" | "gestor";

export const ACCESS: Readonly<Record<string, Role>> = {
  "fernando.rodrigues@jovensgenios.com": "admin",
  "rayaneklem@jovensgenios.com": "gestor",
  "amanda.glasser@jovensgenios.com": "gestor",
  "rosana.palmeira@jovensgenios.com": "gestor",
};

export const ALLOWED_EMAILS: readonly string[] = Object.keys(ACCESS);

export function roleFor(email: string | null | undefined): Role | null {
  if (!email) return null;
  return ACCESS[email.trim().toLowerCase()] ?? null;
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  return roleFor(email) !== null;
}
