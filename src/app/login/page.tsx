import Image from "next/image";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { GoogleButton } from "@/components/client/google-button";
import { resolveAccess } from "@/lib/access";
import { Check, ShieldCheck, Target, UsersRound, Zap } from "lucide-react";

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
  if (session?.user?.email && (await resolveAccess(session.user.email))) redirect("/");

  const { error } = await searchParams;
  const err = typeof error === "string" ? (ERRORS[error] ?? { title: "Não foi possível entrar", text: "Tente novamente em instantes." }) : null;

  async function loginWithGoogle() {
    "use server";
    await signIn("google", { redirectTo: "/" });
  }

  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-2">
      <BrandPanel />

      {/* Formulário */}
      <section className="relative flex items-start overflow-hidden bg-gradient-to-br lg:items-center from-[#fbfaff] via-[#f8f6fd] to-[#f3effc] px-6 py-10 sm:px-12 lg:px-[clamp(3rem,9vw,9.5rem)] lg:py-12">
        <div aria-hidden className="pointer-events-none absolute right-[-40vw] bottom-[-56vw] hidden size-[78vw] rounded-full bg-gradient-to-t from-[#f0ebfc] to-[#f6f3fd] lg:block" />
        <div aria-hidden className="pointer-events-none absolute right-[-22vw] bottom-[-38vw] hidden size-[52vw] rounded-full bg-gradient-to-tl from-[#d9cbfa]/80 to-[#ece4fd]/90 lg:block" />
        <div className="stagger relative mx-auto w-full max-w-[544px] lg:mx-0">
          <p className="text-[15px] font-semibold text-ink lg:text-lg">
            Bem-vindo de volta! <span aria-hidden>👋</span>
          </p>
          <h2 className="mt-2 text-[28px] leading-tight font-extrabold tracking-tight text-ink sm:text-[34px] lg:text-[40px]">Acesse a Gestão de CS</h2>
          <p className="mt-3 text-[15px] text-muted lg:text-[17px]">Entre com sua conta Google corporativa para continuar.</p>

          {err && (
            <div role="alert" className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <p className="font-bold">{err.title}</p>
              <p className="mt-1 text-rose-700">{err.text}</p>
            </div>
          )}

          <form action={loginWithGoogle} className="mt-8 lg:mt-10">
            <GoogleButton>
              <GoogleLogo />
              Entrar com Google
            </GoogleButton>
          </form>

          <div className="mt-8 flex items-center gap-4 rounded-2xl bg-brand-100/50 px-6 py-5 text-[14px] leading-relaxed text-ink-soft lg:mt-11 lg:text-[15px]">
            <ShieldCheck className="size-6 shrink-0 text-brand-600" strokeWidth={1.75} />
            <p>Acesso restrito às gestoras do time de Sucesso do Cliente. Tentativas com outras contas são recusadas.</p>
          </div>
        </div>
      </section>
    </main>
  );
}

function BrandPanel() {
  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#2c1466] via-[#3b1d84] to-[#2a1462] px-6 pt-10 pb-10 text-white sm:px-12 lg:flex lg:min-h-dvh lg:flex-col lg:justify-center lg:px-[clamp(3rem,15%,7.75rem)] lg:py-16 lg:[@media(max-height:860px)]:py-8">
      {/* Ondas de luz */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-1/2 -right-1/3 size-[90%] rounded-full bg-[#6a3fcf]/40 blur-3xl lg:hidden" />
        <div className="absolute top-[-50vw] left-[29vw] hidden size-[61vw] rounded-full bg-gradient-to-b from-[#6c42d2]/55 to-[#5b34b8]/60 shadow-[0_0_60px_20px_rgba(108,66,210,0.25)] lg:block" />
        <div className="absolute top-[-45vw] left-[34vw] hidden size-[50vw] rounded-full bg-gradient-to-bl from-white/[0.07] to-white/[0.02] lg:block" />
        <div className="absolute bottom-[-60vw] left-[-47vw] hidden size-[77vw] rounded-full border-t border-white/10 bg-gradient-to-tr from-transparent to-[#5b34b8]/35 lg:block" />
        <div className="absolute top-[30%] left-[20%] hidden size-[60%] rounded-full bg-[#5a30c0]/25 blur-3xl lg:block" />
      </div>

      <div className="stagger relative">
        <Image
          src="/logo-jovens-genios.png"
          alt="Jovens Gênios"
          width={318}
          height={178}
          priority
          className="-mt-[34px] -mb-[30px] -ml-[23px] h-auto w-[220px] lg:-mt-[40px] lg:-mb-[36px] lg:-ml-[27px] lg:w-[263px]"
        />

        <p className="mt-8 text-[13px] font-semibold tracking-[0.18em] text-brand-200 uppercase lg:mt-14 lg:text-[15px] lg:[@media(max-height:860px)]:mt-9">Gestão de CS</p>
        <h1 className="mt-3 text-[30px] leading-[1.12] font-bold tracking-tight sm:text-[36px] lg:mt-4 lg:text-[clamp(2.25rem,3vw,2.85rem)]">
          Sucesso do Cliente
          <br />
          com mais eficiência
        </h1>
        <p className="mt-3 max-w-[31rem] text-[15px] leading-relaxed text-brand-100/85 lg:text-[clamp(1rem,1.25vw,1.2rem)]">
          Gerencie carteiras, equilibre a capacidade do time e garanta uma operação adequada.
        </p>

        <div className="hidden lg:block">
          <GrowthIllustration />
          <ul className="mx-auto mt-10 grid max-w-[34rem] [@media(max-height:860px)]:mt-6 grid-cols-3 divide-x divide-white/15 text-center text-[15px] leading-snug text-white/90 xl:text-base">
            {[
              { icon: UsersRound, text: ["Carteiras", "equilibradas"] },
              { icon: Zap, text: ["Time", "produtivo"] },
              { icon: Target, text: ["Operação", "mais adequada"] },
            ].map(({ icon: Icon, text }) => (
              <li key={text[1]} className="flex flex-col items-center gap-2.5 px-3">
                <Icon className="size-8 text-brand-300" strokeWidth={1.6} />
                <span>
                  {text[0]}
                  <br />
                  {text[1]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Painel de vidro com barras e curva de crescimento, inclinado em 3D. */
function GrowthIllustration() {
  const bars = [32, 44, 60, 80];
  return (
    <div aria-hidden className="relative mx-auto mt-8 h-[290px] w-full max-w-[440px] [perspective:1100px] xl:mt-10 [@media(max-height:860px)]:-mt-2 [@media(max-height:860px)]:-mb-10 [@media(max-height:860px)]:scale-[0.78]">
      {/* sombra no chão */}
      <div className="absolute bottom-3 left-[18%] h-10 w-[72%] rounded-[50%] bg-[#12062e]/60 blur-2xl" />

      {/* placa de vidro */}
      <div className="absolute top-2 left-[16%] h-[250px] w-[73%] origin-bottom [transform:rotateY(-16deg)_rotateX(6deg)_rotateZ(-3deg)] [transform-style:preserve-3d]">
        <div className="absolute inset-0 translate-x-2.5 translate-y-3 rounded-[26px] bg-gradient-to-br from-[#8f6ae6]/70 to-[#4d2a9e]/80" />
        <div className="absolute inset-0 overflow-hidden rounded-[26px] border border-white/35 bg-gradient-to-br from-white/30 via-[#b79cf5]/20 to-[#7c55db]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_30px_60px_-20px_rgba(12,4,40,0.7)] backdrop-blur-md">
          <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/15 to-transparent" />
          <div className="absolute top-7 left-7 h-2 w-14 rounded-full bg-white/45" />
          <div className="absolute top-12 left-7 h-2 w-9 rounded-full bg-white/30" />

          {/* barras */}
          <div className="absolute right-8 bottom-8 left-[24%] flex h-[150px] items-end gap-[7%]">
            {bars.map((h, i) => (
              <div
                key={i}
                className="flex-1 origin-bottom rounded-t-[10px] rounded-b-[3px] border border-white/30 bg-gradient-to-b from-[#c9b3fb]/80 via-[#9b78ec]/55 to-[#7a52d8]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]"
                style={{ height: `${h}%`, animation: `grow-y 0.8s cubic-bezier(0.34,1.4,0.64,1) ${0.45 + i * 0.1}s both` }}
              />
            ))}
          </div>
          <div className="absolute right-6 bottom-7 left-6 h-[3px] rounded-full bg-white/35" />

          {/* curva */}
          <svg viewBox="0 0 320 250" className="absolute inset-0 size-full overflow-visible" preserveAspectRatio="none">
            <defs>
              <linearGradient id="lg-curve" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#a47cf3" stopOpacity="0.2" />
                <stop offset="0.5" stopColor="#9d6ff5" />
                <stop offset="1" stopColor="#ffffff" />
              </linearGradient>
              <filter id="lg-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <path
              d="M 30 190 C 90 150, 120 120, 170 110 S 245 75, 282 40"
              fill="none"
              stroke="url(#lg-curve)"
              strokeWidth="4"
              strokeLinecap="round"
              filter="url(#lg-glow)"
              pathLength={1}
              strokeDasharray="1"
              style={{ animation: "draw 1.3s cubic-bezier(0.65,0,0.35,1) 0.8s both" }}
            />
            <g style={{ transformBox: "fill-box", transformOrigin: "center", animation: "pop 0.5s cubic-bezier(0.34,1.56,0.64,1) 2s both" }}>
              <circle cx="282" cy="40" r="11" fill="#ffffff" opacity="0.25" className="animate-pulse" />
              <circle cx="282" cy="40" r="6.5" fill="#ffffff" filter="url(#lg-glow)" />
            </g>
          </svg>
        </div>
      </div>

      {/* selo de pessoas */}
      <div className="absolute top-[38%] left-[3%]" style={{ animation: "pop 0.6s cubic-bezier(0.34,1.56,0.64,1) 0.7s both, float 5s ease-in-out 1.3s infinite" }}>
        <div className="grid size-[92px] place-items-center rounded-[26px] bg-gradient-to-br from-[#9b74f0] to-[#6a3ed2] shadow-[0_6px_0_#4b2a9e,0_22px_40px_-10px_rgba(10,3,35,0.75),inset_0_1px_0_rgba(255,255,255,0.45)] [transform:rotate(-6deg)]">
          <UsersRound className="size-11 text-white" strokeWidth={1.8} />
        </div>
      </div>

      {/* selo de confirmação */}
      <div
        className="absolute right-[6%] bottom-[8%] grid size-[84px] place-items-center rounded-full bg-gradient-to-br from-[#a17bf5] to-[#6b3fd6] shadow-[0_5px_0_#4b2a9e,0_20px_36px_-8px_rgba(10,3,35,0.75),inset_0_1px_0_rgba(255,255,255,0.5)] ring-1 ring-white/25"
        style={{ animation: "pop 0.6s cubic-bezier(0.34,1.56,0.64,1) 1.9s both, float 4.2s ease-in-out 2.5s infinite" }}
      >
        <Check className="size-11 text-white" strokeWidth={3} />
      </div>
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-6 lg:size-7" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
