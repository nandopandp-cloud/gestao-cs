import { getSnapshot } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { portfolioLabel } from "@/lib/scope";
import { Simulator } from "@/components/client/simulator";

export const metadata = { title: "Simulador" };

export default async function SimulatorPage() {
  const snap = await getSnapshot();
  return (
    <>
      <PageHeader
        eyebrow={`Planejamento · ${portfolioLabel(snap.scope.portfolio)}`}
        title="Simulador de capacidade"
        description={`Teste cenários antes de decidir: novos contratos, pilotos enviados pelo Diretor ou contratações. Nada é salvo aqui.${
          snap.scope.portfolioId == null ? " Na visão consolidada, o time de todas as carteiras é simulado como um só." : ""
        }`}
      />
      <Simulator clusters={snap.clusters} collaborators={snap.collaborators} clients={snap.clients} settings={snap.settings} team={snap.team} />
    </>
  );
}
