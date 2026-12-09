import { getSnapshot } from "@/lib/data";
import { fmtHours, type Zone } from "@/lib/capacity";
import { PageHeader } from "@/components/ui";
import { toScopeInfo } from "@/lib/session";
import { portfolioLabel } from "@/lib/scope";
import { TeamView } from "@/components/client/team-view";

export const metadata = { title: "Equipe" };

const ZONES: Zone[] = ["verde", "amarela", "vermelha"];

export default async function TeamPage({ searchParams }: PageProps<"/equipe">) {
  const { zona } = await searchParams;
  const snap = await getSnapshot();
  const initialZone = ZONES.includes(zona as Zone) ? (zona as Zone) : null;
  const free = snap.collaborators.reduce((s, c) => s + Math.max(0, c.greenRoom), 0);

  return (
    <>
      <PageHeader
        eyebrow={`Gestão de pessoas · ${portfolioLabel(snap.scope.portfolio)}`}
        title="Equipe"
        description={`${snap.team.headcount} colaboradora${snap.team.headcount === 1 ? "" : "s"} · ${fmtHours(snap.team.capacity)} de capacidade semanal · ${fmtHours(free)} livres dentro da Zona Verde.`}
      />
      <TeamView
        collaborators={snap.collaborators}
        clusters={snap.clusters}
        settings={snap.settings}
        initialZone={initialZone}
        scope={toScopeInfo(snap.scope)}
      />
    </>
  );
}
