/**
 * Únicas contas autorizadas a acessar a plataforma.
 * Mesmo com login Google válido, qualquer outro e-mail é recusado.
 * Para incluir/remover alguém, altere esta lista e faça um novo deploy.
 */
export const ALLOWED_EMAILS: readonly string[] = [
  "rayaneklem@jovensgenios.com",
  "amanda.glasser@jovensgenios.com",
  "fernando.rodrigues@jovensgenios.com",
];

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ALLOWED_EMAILS.includes(email.trim().toLowerCase());
}
