import "server-only";
import { cache } from "react";
import { asc } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { resolveAccess } from "@/lib/access";
import type { Role } from "@/lib/allowlist";

import type { Portfolio, ScopeInfo } from "@/lib/scope";
export type { Portfolio } from "@/lib/scope";

export type CurrentUser = {
  email: string;
  name: string;
  firstName: string;
  image: string | null;
  role: Role;
  /** Carteira à qual o e-mail da gestora está vinculado (null para admin). */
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
  const [rows, managers] = await Promise.all([
    db.select().from(schema.portfolios).orderBy(asc(schema.portfolios.sortOrder), asc(schema.portfolios.name)),
    db.select().from(schema.portfolioManagers).orderBy(asc(schema.portfolioManagers.createdAt), asc(schema.portfolioManagers.email)),
  ]);
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    managerName: p.managerName,
    managerEmails: managers.filter((m) => m.portfolioId === p.id).map((m) => m.email),
    sortOrder: p.sortOrder,
  }));
});

/** Lê a sessão e garante que pertence a uma pessoa autorizada. Redireciona para /login caso contrário. */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  const access = await resolveAccess(email);
  if (!email || !access) {
    redirect("/login");
  }
  const { role } = access;
  const name = session?.user?.name?.trim() || email.split("@")[0];
  return {
    email,
    name,
    firstName: name.split(" ")[0],
    image: session?.user?.image ?? null,
    role,
    ownPortfolioId: access.portfolioId,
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
