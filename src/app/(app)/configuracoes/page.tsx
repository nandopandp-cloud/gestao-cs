import { Lock, ShieldCheck } from "lucide-react";
import { getSnapshot } from "@/lib/data";
import { ALLOWED_EMAILS } from "@/lib/allowlist";
import { requireUser } from "@/lib/session";
import { ZONE_META, zoneRule, type Zone } from "@/lib/capacity";
import { PageHeader, SectionTitle, ZoneBadge } from "@/components/ui";
import { ClustersEditor, SettingsForm } from "@/components/client/settings-view";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const user = await requireUser();
  const snap = await getSnapshot();

  return (
    <>
      <PageHeader eyebrow="Parâmetros" title="Configurações" description="Ajuste as regras que alimentam todos os cálculos da plataforma." />

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-6">
          <SectionTitle title="Clusters da carteira" description="Horas semanais que cada cliente do cluster demanda. O valor mensal é calculado automaticamente." />
          <ClustersEditor clusters={snap.clusters} settings={snap.settings} />
        </section>

        <section className="card p-6">
          <SectionTitle title="Jornada e faixas de governança" description="Base de capacidade e limites de cada zona." />
          <SettingsForm settings={snap.settings} />
          <div className="mt-6 space-y-4 border-t border-line pt-5">
            {(["verde", "amarela", "vermelha"] as Zone[]).map((z) => (
              <div key={z} className="grid grid-cols-[150px_1fr] items-start gap-3 text-sm">
                <div className="flex flex-col items-start gap-1">
                  <ZoneBadge zone={z} />
                  <span className="pl-1 text-xs font-bold text-ink-soft">{zoneRule(z, snap.settings)}</span>
                </div>
                <span className="pt-0.5 text-muted">{ZONE_META[z].action}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-6 xl:col-span-2">
          <SectionTitle title="Acesso à plataforma" description="Login exclusivo via Google. Somente as contas abaixo conseguem entrar." />
          <ul className="grid gap-3 sm:grid-cols-2">
            {ALLOWED_EMAILS.map((email) => (
              <li key={email} className="flex items-center gap-3 rounded-xl border border-line bg-canvas/40 p-4">
                <ShieldCheck className="size-5 text-brand-600" />
                <span className="font-semibold">{email}</span>
                {email === user.email && <span className="ml-auto chip bg-brand-100 text-brand-700">Você</span>}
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
