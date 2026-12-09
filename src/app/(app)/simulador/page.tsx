import { getSnapshot } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { Simulator } from "@/components/client/simulator";

export const metadata = { title: "Simulador" };

export default async function SimulatorPage() {
  const snap = await getSnapshot();
  return (
    <>
      <PageHeader
        eyebrow="Planejamento"
        title="Simulador de capacidade"
        description="Teste cenários antes de decidir: novos contratos, pilotos enviados pelo Diretor ou contratações. Nada é salvo aqui."
      />
      <Simulator clusters={snap.clusters} collaborators={snap.collaborators} clients={snap.clients} settings={snap.settings} team={snap.team} />
    </>
  );
}
