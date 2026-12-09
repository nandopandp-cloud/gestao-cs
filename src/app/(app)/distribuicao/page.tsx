import { getPortfolioBreakdown, getSnapshot } from "@/lib/data";
import { fmtHours } from "@/lib/capacity";
import { portfolioLabel } from "@/lib/scope";
import { PageHeader } from "@/components/ui";
import { DistributionBoard } from "@/components/client/distribution-board";
import { PortfolioPicker } from "@/components/client/portfolio-picker";

export const metadata = { title: "Distribuição" };

export default async function DistributionPage() {
  const snap = await getSnapshot();
  const { scope } = snap;

  if (scope.portfolioId == null) {
    const breakdown = await getPortfolioBreakdown();
    const stats = Object.fromEntries(
      breakdown.map(({ portfolio, team }) => [
        portfolio.id,
        `${team.clientCount} clientes · ${team.headcount} colaboradoras${team.unassignedCount ? ` · ${team.unassignedCount} sem responsável` : ""}`,
      ]),
    );
    return (
      <>
        <PageHeader
          eyebrow="Carteiras"
          title="Distribuição da carteira"
          description="A distribuição é feita dentro de cada carteira, com o time dela. Escolha a carteira que deseja organizar."
        />
        <PortfolioPicker portfolios={scope.portfolios} stats={stats} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={`Carteiras · ${portfolioLabel(scope.portfolio)}`}
        title={`Distribuição · ${scope.portfolio?.name ?? ""}`}
        description={`Arraste os clientes entre as colaboradoras (ou toque em um deles) e veja como cada uma ficaria antes de confirmar. ${
          snap.team.unassignedCount ? `${snap.team.unassignedCount} cliente(s) (${fmtHours(snap.team.unassignedHours)}/sem) aguardam responsável.` : ""
        }`}
      />
      <DistributionBoard clients={snap.clients} clusters={snap.clusters} collaborators={snap.collaborators} settings={snap.settings} />
    </>
  );
}
