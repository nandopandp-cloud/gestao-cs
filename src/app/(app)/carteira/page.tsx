import { getSnapshot } from "@/lib/data";
import { fmtHours } from "@/lib/capacity";
import { ClusterBadge, PageHeader } from "@/components/ui";
import { ClientsView } from "@/components/client/clients-view";
import { toScopeInfo } from "@/lib/session";
import { portfolioLabel } from "@/lib/scope";

export const metadata = { title: "Carteira" };

export default async function PortfolioPage({ searchParams }: PageProps<"/carteira">) {
  const { responsavel } = await searchParams;
  const snap = await getSnapshot();

  return (
    <>
      <PageHeader
        eyebrow={`Clientes · ${portfolioLabel(snap.scope.portfolio)}`}
        title={snap.scope.portfolio?.name ?? "Carteiras"}
        description={`${snap.team.clientCount} clientes · ${fmtHours(snap.team.demand)} por semana · ${fmtHours(snap.team.demandMonthly)} por mês.`}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {snap.clusters.map((c) => (
              <ClusterBadge key={c.id} name={`${c.clientCount} ${c.name}`} color={c.color} />
            ))}
          </div>
        }
      />
      <ClientsView
        clients={snap.clients}
        clusters={snap.clusters}
        collaborators={snap.collaborators}
        settings={snap.settings}
        initialOwner={typeof responsavel === "string" ? responsavel : null}
        scope={toScopeInfo(snap.scope)}
      />
    </>
  );
}
