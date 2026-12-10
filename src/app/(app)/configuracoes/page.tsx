import { redirect } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { getSnapshot } from "@/lib/data";
import { ADMIN_EMAILS } from "@/lib/allowlist";
import { ZONE_META, zoneRule, type Zone } from "@/lib/capacity";
import { PageHeader, SectionTitle, ZoneBadge } from "@/components/ui";
import { ClustersEditor, PortfoliosEditor, SettingsForm } from "@/components/client/settings-view";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const snap = await getSnapshot();
  const { scope, settings } = snap;
  // Configurações são exclusivas do administrador (as Server Actions também verificam).
  if (!scope.isAdmin) redirect("/");
  const access = [
    ...ADMIN_EMAILS.map((email) => ({ email, label: "Administrador · todas as carteiras" })),
    ...scope.portfolios.flatMap((p) => p.managerEmails.map((email) => ({ email, label: `Gestora · ${p.name}` }))),
  ];

  return (
    <>
      <PageHeader
        eyebrow="Parâmetros"
        title="Configurações"
        description="Ajuste as regras que alimentam todos os cálculos da plataforma. Elas valem para todas as carteiras."
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <SectionTitle title="Clusters da carteira" description="Horas semanais que cada cliente do cluster demanda. O valor mensal é calculado automaticamente." />
          <ClustersEditor clusters={snap.clusters} settings={settings} />
        </section>

        <section className="card p-5 sm:p-6">
          <SectionTitle title="Jornada e faixas de governança" description="Base de capacidade e limites de cada zona." />
          <SettingsForm settings={settings} />
          <div className="mt-6 space-y-4 border-t border-line pt-5">
            {(["verde", "amarela", "vermelha"] as Zone[]).map((z) => (
              <div key={z} className="grid grid-cols-[120px_1fr] items-start gap-3 text-sm sm:grid-cols-[150px_1fr]">
                <div className="flex flex-col items-start gap-1">
                  <ZoneBadge zone={z} />
                  <span className="pl-1 text-xs font-bold text-ink-soft">{zoneRule(z, settings)}</span>
                </div>
                <span className="pt-0.5 text-muted">{ZONE_META[z].action}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-5 sm:p-6 xl:col-span-2">
            <SectionTitle
              title="Carteiras"
              description="Vincule um ou mais e-mails a cada carteira. Quem tem o e-mail vinculado entra com o Google e vê e edita apenas aquela carteira. O administrador vê todas."
            />
            <PortfoliosEditor portfolios={scope.portfolios} />
          </section>

        <section className="card p-5 sm:p-6 xl:col-span-2">
          <SectionTitle title="Acesso à plataforma" description="Login exclusivo via Google. Somente as contas abaixo conseguem entrar." />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {access.map(({ email, label }) => (
              <li key={email} className="flex items-center gap-3 rounded-xl border border-line bg-canvas/40 p-4">
                <ShieldCheck className="size-5 shrink-0 text-brand-600" />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{email}</p>
                  <p className="text-xs text-muted">{label}</p>
                </div>
                {email === scope.user.email && <span className="ml-auto chip bg-brand-100 text-brand-700">Você</span>}
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted">
            <Lock className="size-3.5" /> O acesso das gestoras segue os e-mails vinculados às carteiras acima. Administradores são definidos no código e só mudam com um novo deploy.
          </p>
        </section>
      </div>
    </>
  );
}
