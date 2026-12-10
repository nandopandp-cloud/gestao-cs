import { NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * Checagem otimista: quem não tem sessão é mandado para /login.
 * A sessão só é emitida para e-mails autorizados (callback signIn), e a autorização
 * definitiva — que pode mudar quando um e-mail sai de uma carteira — acontece no servidor
 * (layout e Server Actions via requireUser; a própria /login manda para "/" quem já tem acesso).
 */
export const proxy = auth((req) => {
  const isLogin = req.nextUrl.pathname === "/login";
  if (!req.auth?.user?.email && !isLogin) {
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|icon.png|.*\\.(?:png|jpg|svg|ico)$).*)"],
};
