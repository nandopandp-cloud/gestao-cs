import { Lock, ShieldCheck } from "lucide-react";
import { getSnapshot } from "@/lib/data";
import { ACCESS, ALLOWED_EMAILS } from "@/lib/allowlist";
import { fmtHours, fmtNum, ZONE_META, zoneRule, type Zone } from "@/lib/capacity";
import { ClusterBadge, PageHeader, SectionTitle, ZoneBadge } from "@/components/ui";
import { ClustersEditor, PortfoliosEditor, SettingsForm } from "@/components/client/settings-view";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const snap = await getSnapshot();
  const { scope, settings } = snap;
  const isAdmin = scope.isAdmin;
  const managerByEmail = new Map(scope.portfolios.filter((p) => p.managerEmail).map((p) => [p.managerEmail!, p.name]));

  return (
    <>
      <PageHeader
        eyebrow="Parâmetros"
        title="Configurações"
        description={
          isAdmin
            ? "Ajuste as regras que alimentam todos os cálculos da plataforma. Elas valem para todas as carteiras."
            : "Regras usadas em todos os cálculos. Elas valem para todas as carteiras e só o administrador pode alterá-las."
        }
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-6">
          <SectionTitle title="Clusters da carteira" description="Horas semanais que cada cliente do cluster demanda. O valor mensal é calculado automaticamente." />
          {isAdmin ? (
            <ClustersEditor clusters={snap.clusters} settings={settings} />
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {snap.clusters.map((c) => (
                <li key={c.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <ClusterBadge name={c.name} color={c.color} />
                  <span className="font-semibold tabular-nums">
                    {fmtHours(c.weeklyHours)}/sem <span className="font-normal text-muted">· {fmtHours(c.monthlyHours)}/mês</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-6">
          <SectionTitle title="Jornada e faixas de governança" description="Base de capacidade e limites de cada zona." />
          {isAdmin ? (
            <SettingsForm settings={settings} />
          ) : (
            <dl className="grid grid-cols-3 gap-3 text-sm">
              {[
                ["Horas por dia", `${fmtNum(settings.hoursPerDay)}h`],
                ["Dias por semana", fmtNum(settings.daysPerWeek)],
                ["Semanas por mês", fmtNum(settings.weeksPerMonth)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-line bg-canvas/40 p-3">
                  <dt className="text-[11px] font-bold tracking-wide text-muted uppercase">{k}</dt>
                  <dd className="mt-1 text-lg font-extrabold">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-6 space-y-4 border-t border-line pt-5">
            {(["verde", "amarela", "vermelha"] as Zone[]).map((z) => (
              <div key={z} className="grid grid-cols-[150px_1fr] items-start gap-3 text-sm">
                <div className="flex flex-col items-start gap-1">
                  <ZoneBadge zone={z} />
                  <span className="pl-1 text-xs font-bold text-ink-soft">{zoneRule(z, settings)}</span>
                </div>
                <span className="pt-0.5 text-muted">{ZONE_META[z].action}</span>
              </div>
            ))}
          </div>
        </section>

        {isAdmin && (
          <section className="card p-6 xl:col-span-2">
            <SectionTitle
              title="Carteiras"
              description="Cada gestora vê e edita apenas a carteira vinculada ao e-mail dela. O administrador vê todas."
            />
            <PortfoliosEditor portfolios={scope.portfolios} allowedEmails={ALLOWED_EMAILS} />
          </section>
        )}

        <section className="card p-6 xl:col-span-2">
          <SectionTitle title="Acesso à plataforma" description="Login exclusivo via Google. Somente as contas abaixo conseguem entrar." />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ALLOWED_EMAILS.map((email) => (
              <li key={email} className="flex items-center gap-3 rounded-xl border border-line bg-canvas/40 p-4">
                <ShieldCheck className="size-5 shrink-0 text-brand-600" />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{email}</p>
                  <p className="text-xs text-muted">
                    {ACCESS[email] === "admin" ? "Administrador · todas as carteiras" : `Gestora · ${managerByEmail.get(email) ?? "sem carteira vinculada"}`}
                  </p>
                </div>
                {email === scope.user.email && <span className="ml-auto chip bg-brand-100 text-brand-700">Você</span>}
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted">
            <Lock className="size-3.5" /> Por segurança, a lista de acesso é definida no código da aplicação e só muda com um novo deploy.
          </p>
        </section>
      </div>
    </>
  );
}
