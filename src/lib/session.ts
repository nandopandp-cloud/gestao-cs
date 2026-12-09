import "server-only";
import { cache } from "react";
import { asc } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { roleFor, type Role } from "@/lib/allowlist";

import type { Portfolio, ScopeInfo } from "@/lib/scope";
export type { Portfolio } from "@/lib/scope";

export type CurrentUser = {
  email: string;
  name: string;
  firstName: string;
  image: string | null;
  role: Role;
  /** Carteira da gestora (null para admin ou gestora ainda sem carteira). */
  ownPortfolioId: number | null;
};

export type Scope = {
  user: CurrentUser;
  portfolios: Portfolio[];
  /** Carteira em foco. null = visão consolidada (somente admin). */
  portfolioId: number | null;
  portfolio: Portfolio | null;
  isAdmin: boolean;
};

export const PORTFOLIO_COOKIE = "carteira";

export const getPortfolios = cache(async (): Promise<Portfolio[]> => {
  const rows = await db.select().from(schema.portfolios).orderBy(asc(schema.portfolios.sortOrder), asc(schema.portfolios.name));
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    managerName: p.managerName,
    managerEmail: p.managerEmail,
    sortOrder: p.sortOrder,
  }));
});

/** Lê a sessão e garante que pertence a uma pessoa autorizada. Redireciona para /login caso contrário. */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  const role = roleFor(email);
  if (!email || !role) {
    redirect("/login");
  }
  const name = session?.user?.name?.trim() || email.split("@")[0];
  const portfolios = role === "gestor" ? await getPortfolios() : [];
  const own = portfolios.find((p) => p.managerEmail?.toLowerCase() === email);
  return {
    email,
    name,
    firstName: name.split(" ")[0],
    image: session?.user?.image ?? null,
    role,
    ownPortfolioId: own?.id ?? null,
  };
});

/**
 * Define qual carteira a pessoa está vendo.
 * Gestora: sempre a própria carteira. Admin: a escolhida no seletor (cookie), ou o consolidado.
 */
export const getScope = cache(async (): Promise<Scope> => {
  const [user, portfolios] = await Promise.all([requireUser(), getPortfolios()]);
  const isAdmin = user.role === "admin";
  let portfolioId: number | null;
  if (isAdmin) {
    const raw = (await cookies()).get(PORTFOLIO_COOKIE)?.value;
    const id = raw ? Number(raw) : NaN;
    portfolioId = portfolios.some((p) => p.id === id) ? id : null;
  } else {
    portfolioId = user.ownPortfolioId;
  }
  return {
    user,
    portfolios,
    portfolioId,
    portfolio: portfolios.find((p) => p.id === portfolioId) ?? null,
    isAdmin,
  };
});

/** Versão serializável do escopo para componentes de cliente. */
export function toScopeInfo(scope: Scope): ScopeInfo {
  return { isAdmin: scope.isAdmin, portfolioId: scope.portfolioId, portfolios: scope.portfolios };
}
