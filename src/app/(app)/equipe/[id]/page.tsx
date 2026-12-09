import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSnapshot } from "@/lib/data";
import { CollaboratorDetail } from "@/components/client/collaborator-detail";
import { toScopeInfo } from "@/lib/session";

export default async function CollaboratorPage({ params }: PageProps<"/equipe/[id]">) {
  const { id } = await params;
  const snap = await getSnapshot();
  const collaborator = snap.collaborators.find((c) => c.id === id);
  if (!collaborator) notFound();

  return (
    <>
      <Link href="/equipe" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-brand-700">
        <ArrowLeft className="size-4" /> Voltar para a equipe
      </Link>
      <CollaboratorDetail
        collaborator={collaborator}
        collaborators={snap.collaborators}
        clusters={snap.clusters}
        clients={snap.clients}
        settings={snap.settings}
        scope={toScopeInfo(snap.scope)}
      />
    </>
  );
}
