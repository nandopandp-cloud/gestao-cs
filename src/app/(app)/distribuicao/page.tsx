import { getSnapshot } from "@/lib/data";
import { fmtHours } from "@/lib/capacity";
import { PageHeader } from "@/components/ui";
import { DistributionBoard } from "@/components/client/distribution-board";

export const metadata = { title: "Distribuição" };

export default async function DistributionPage() {
  const snap = await getSnapshot();
  return (
    <>
      <PageHeader
        eyebrow="Carteiras"
        title="Distribuição da carteira"
        description={`Arraste os clientes entre as colaboradoras. Ao passar sobre uma coluna, você vê como ela ficaria antes de soltar. ${
          snap.team.unassignedCount ? `${snap.team.unassignedCount} cliente(s) (${fmtHours(snap.team.unassignedHours)}/sem) aguardam responsável.` : ""
        }`}
      />
      <DistributionBoard clients={snap.clients} clusters={snap.clusters} collaborators={snap.collaborators} settings={snap.settings} />
    </>
  );
}
