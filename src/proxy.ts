import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAllowedEmail } from "@/lib/allowlist";

/**
 * Checagem otimista: quem não tem sessão autorizada é mandado para /login.
 * A autorização definitiva acontece no servidor (layout e Server Actions via requireUser).
 */
export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;
  const isLogin = pathname === "/login";
  const authorized = isAllowedEmail(req.auth?.user?.email);

  if (!authorized && !isLogin) {
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }
  if (authorized && isLogin) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|icon.png|.*\\.(?:png|jpg|svg|ico)$).*)"],
};
