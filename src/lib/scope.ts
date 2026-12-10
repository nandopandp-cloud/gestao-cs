/** Tipos de escopo compartilhados entre servidor e componentes de cliente. */
export type Portfolio = {
  id: number;
  name: string;
  managerName: string | null;
  /** E-mails (login Google) com acesso de gestão a esta carteira. */
  managerEmails: string[];
  sortOrder: number;
};

export type ScopeInfo = {
  isAdmin: boolean;
  /** Carteira em foco. null = visão consolidada (somente admin). */
  portfolioId: number | null;
  portfolios: Portfolio[];
};

export function portfolioLabel(p: Portfolio | null | undefined): string {
  if (!p) return "Todas as carteiras";
  return p.managerName ? `${p.name} · ${p.managerName}` : p.name;
}
