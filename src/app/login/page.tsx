import Image from "next/image";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { isAllowedEmail } from "@/lib/allowlist";
import { ShieldCheck } from "lucide-react";

export const metadata = { title: "Entrar" };

const ERRORS: Record<string, { title: string; text: string }> = {
  AccessDenied: {
    title: "Acesso não autorizado",
    text: "Esta conta Google não tem permissão para acessar a plataforma. Entre com um e-mail de gestão autorizado.",
  },
  Configuration: {
    title: "Login indisponível",
    text: "O login com Google ainda não foi configurado no servidor. Avise o time de tecnologia.",
  },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const session = await auth();
  if (isAllowedEmail(session?.user?.email)) redirect("/");

  const { error } = await searchParams;
  const err = typeof error === "string" ? (ERRORS[error] ?? { title: "Não foi possível entrar", text: "Tente novamente em instantes." }) : null;

  async function loginWithGoogle() {
    "use server";
    await signIn("google", { redirectTo: "/" });
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Painel de marca */}
      <section className="relative hidden overflow-hidden bg-brand-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -top-40 -left-40 size-[520px] rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 -bottom-48 size-[480px] rounded-full bg-brand-400/20 blur-3xl" />

        <Image src="/logo-jovens-genios.png" alt="Jovens Gênios" width={318} height={178} priority className="relative -ml-6 h-auto w-64" />

        <div className="relative max-w-lg">
          <p className="mb-4 text-sm font-semibold tracking-[0.2em] text-brand-300 uppercase">Sucesso do Cliente</p>
          <h1 className="text-4xl leading-tight font-extrabold">
            Carteiras adequadas,
            <br />
            time equilibrado.
          </h1>
          <p className="mt-4 text-lg text-brand-200/90">
            Enxergue a capacidade de cada colaboradora, distribua clientes com segurança e saiba exatamente quando o time
            precisa de reforço.
          </p>

          <div className="mt-10 space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
            {[
              { name: "Zona Verde", pct: 72, color: "bg-emerald-400", text: "Absorve novos contratos" },
              { name: "Zona Amarela", pct: 94, color: "bg-amber-400", text: "Redistribuição interna" },
              { name: "Zona Vermelha", pct: 100, color: "bg-rose-500", text: "Reforço do time" },
            ].map((z) => (
              <div key={z.name}>
                <div className="mb-1 flex justify-between text-xs text-brand-200">
                  <span className="font-semibold text-white">{z.name}</span>
                  <span>{z.text}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full ${z.color}`} style={{ width: `${z.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-brand-300/70">© {new Date().getFullYear()} Jovens Gênios · Uso interno</p>
      </section>

      {/* Formulário */}
      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src="/icon-jg.png" alt="" width={48} height={48} className="rounded-xl" />
            <span className="text-lg font-extrabold text-brand-800">Jovens Gênios</span>
          </div>

          <h2 className="text-2xl font-extrabold text-ink">Gestão de Pessoas · CS</h2>
          <p className="mt-2 text-sm text-muted">Entre com sua conta Google corporativa para continuar.</p>

          {err && (
            <div role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <p className="font-bold">{err.title}</p>
              <p className="mt-1 text-rose-700">{err.text}</p>
            </div>
          )}

          <form action={loginWithGoogle} className="mt-8">
            <button type="submit" className="btn btn-secondary w-full py-3 text-[15px] shadow-sm">
              <GoogleLogo />
              Entrar com Google
            </button>
          </form>

          <div className="mt-8 flex items-start gap-3 rounded-xl bg-brand-50 p-4 text-xs text-ink-soft">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-600" />
            <p>Acesso restrito às gestoras do time de Sucesso do Cliente. Tentativas com outras contas são recusadas.</p>
          </div>
        </div>
      </section>
    </main>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
