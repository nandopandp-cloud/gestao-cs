"use client";

import clsx from "clsx";
import { useRouter } from "next/navigation";
import { Flame, Pencil, Plus, Trash2, UserX } from "lucide-react";
import { useState, useTransition } from "react";
import { assignClient, deleteClient, deleteCollaborator } from "@/app/actions";
import {
  type Client,
  clientHours,
  type ClusterStats,
  type CollaboratorStats,
  fmtHours,
  fmtPct,
  type Settings,
  utilizationOf,
  zoneFor,
  ZONE_META,
} from "@/lib/capacity";
import { Avatar, ClusterBadge, EmptyState, UtilBar, UtilPct, ZONE_STYLES, ZoneBadge } from "@/components/ui";
import { ClientDialog, CollaboratorDialog } from "./forms";
import { Modal } from "./modal";
import { ReassignSelect } from "./reassign-select";
import { ClientMobileCard, ClusterInlineSelect, HoursInlineInput } from "./client-inline";
import { useToast } from "./toast";
import type { ScopeInfo } from "@/lib/scope";

export function CollaboratorDetail({
  collaborator: c,
  collaborators,
  clusters,
  clients: allClients,
  settings,
  scope,
}: {
  collaborator: CollaboratorStats;
  collaborators: CollaboratorStats[];
  clusters: ClusterStats[];
  clients: Client[];
  settings: Settings;
  scope: ScopeInfo;
}) {
  // Tudo nesta tela fica restrito à carteira da colaboradora.
  const clients = allClients.filter((cl) => cl.portfolioId === c.portfolioId);
  const portfolio = scope.portfolios.find((p) => p.id === c.portfolioId);
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [clientDialog, setClientDialog] = useState<{ client: Client | null } | null>(null);
  const [picker, setPicker] = useState(false);
  const [pending, start] = useTransition();

  const clusterById = new Map(clusters.map((cl) => [cl.id, cl]));
  const own = clients
    .filter((cl) => cl.collaboratorId === c.id)
    .sort((a, b) => clientHours(b, clusterById) - clientHours(a, clusterById));
  const unassigned = clients.filter((cl) => !cl.collaboratorId);
  const others = collaborators.filter((o) => o.id !== c.id && o.portfolioId === c.portfolioId);

  const clientActions = (cl: Client) => (
    <>
      <button className="btn btn-ghost btn-sm" onClick={() => setClientDialog({ client: cl })} title="Editar" aria-label={`Editar ${cl.name}`}>
        <Pencil className="size-3.5" />
      </button>
      <button
        className="btn btn-ghost btn-sm hover:text-rose-600"
        title="Excluir cliente"
        aria-label={`Excluir ${cl.name}`}
        onClick={() => {
          if (confirm(`Excluir o cliente ${cl.name} da carteira?`)) start(async () => void toast.result(await deleteClient(cl.id)));
        }}
      >
        <Trash2 className="size-3.5" />
      </button>
    </>
  );

  return (
    <div className="space-y-6">
      <section className={clsx("card p-5 sm:p-6", c.zone === "vermelha" && "border-2 border-rose-300")}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="flex flex-1 items-center gap-4">
            <Avatar name={c.name} src={c.avatarUrl} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold">{c.name}</h1>
                <ZoneBadge zone={c.zone} size="md" />
              </div>
              <p className="mt-0.5 text-sm text-muted">
                {portfolio && <span className="font-bold text-brand-600">{portfolio.name} · </span>}
                {c.role}
                {c.email ? ` · ${c.email}` : ""} · {fmtHours(c.capacity)}/semana
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-secondary" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> Editar
            </button>
            <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" /> Remover
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-4">
          <Kpi label="Utilização" value={<UtilPct utilization={c.utilization} zone={c.zone} />} />
          <Kpi label="Horas alocadas" value={`${fmtHours(c.allocated)}`} hint={`${fmtHours(c.allocated * settings.weeksPerMonth)}/mês`} />
          <Kpi
            label={c.available < 0 ? "Excedente" : "Horas livres"}
            value={<span className={c.available < 0 ? "text-rose-600" : ""}>{fmtHours(Math.abs(c.available))}</span>}
            hint={c.greenRoom > 0 ? `${fmtHours(c.greenRoom)} até o limite verde` : "Sem folga na zona verde"}
          />
          <Kpi label="Clientes" value={c.clientCount} />
        </div>
        <UtilBar utilization={c.utilization} zone={c.zone} settings={settings} className="mt-5 h-3" />

        <div className={clsx("mt-5 flex items-start gap-3 rounded-xl p-4 text-sm", ZONE_STYLES[c.zone].bg)}>
          {c.zone === "vermelha" && <Flame className="mt-0.5 size-4 shrink-0 text-rose-600" />}
          <p className={ZONE_STYLES[c.zone].text}>
            <b>Recomendação:</b> {ZONE_META[c.zone].action}
            {c.zone === "vermelha" &&
              ` Esta colaboradora está ${fmtHours(-c.available)}/semana acima da capacidade — o ideal é reforçar o time para redistribuir a carteira de forma adequada.`}
          </p>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-4">
          <div>
            <h2 className="text-lg font-extrabold">Carteira de {c.name.split(" ")[0]}</h2>
            <p className="text-sm text-muted">Mude o responsável para realocar um cliente. A projeção mostra como ficaria cada colega.</p>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-secondary" onClick={() => setPicker(true)} disabled={!unassigned.length}>
              <UserX className="size-4" /> Atribuir sem responsável ({unassigned.length})
            </button>
            <button className="btn btn-primary" onClick={() => setClientDialog({ client: null })}>
              <Plus className="size-4" /> Novo cliente
            </button>
          </div>
        </div>

        {own.length === 0 ? (
          <div className="px-6 pb-6">
            <EmptyState icon={<UserX className="size-6" />} title="Carteira vazia" text="Esta colaboradora ainda não tem clientes atribuídos." />
          </div>
        ) : (
          <>
          <div className="space-y-3 px-4 pb-4 md:hidden">
            {own.map((cl) => {
              const cluster = clusterById.get(cl.clusterId);
              const h = clientHours(cl, clusterById);
              return (
                <ClientMobileCard
                  key={cl.id}
                  client={cl}
                  clusters={clusters}
                  weeklyHours={h}
                  standardHours={cluster?.weeklyHours ?? 0}
                  weeksPerMonth={settings.weeksPerMonth}
                  meta={cl.subportfolio ?? undefined}
                  owner={
                    <ReassignSelect clientId={cl.id} currentId={cl.collaboratorId} hours={h} collaborators={[c, ...others]} settings={settings} className="w-full" />
                  }
                  actions={clientActions(cl)}
                />
              );
            })}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-y border-line bg-canvas/60 text-left text-xs font-bold tracking-wide text-muted uppercase">
                  <th className="px-6 py-3">Cliente</th>
                  <th className="px-4 py-3">Cluster</th>
                  <th className="px-4 py-3 text-right">h/semana</th>
                  <th className="px-4 py-3 text-right">h/mês</th>
                  <th className="px-4 py-3">Subcarteira</th>
                  <th className="px-4 py-3">Realocar para</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {own.map((cl) => {
                  const cluster = clusterById.get(cl.clusterId);
                  const h = clientHours(cl, clusterById);
                  return (
                    <tr key={cl.id} className="hover:bg-brand-50/30">
                      <td className="px-6 py-3 font-semibold">{cl.name}</td>
                      <td className="px-4 py-2">
                        <ClusterInlineSelect client={cl} clusters={clusters} />
                      </td>
                      <td className="px-2 py-2">
                        <HoursInlineInput client={cl} weeklyHours={h} standardHours={cluster?.weeklyHours ?? 0} weeksPerMonth={settings.weeksPerMonth} unit="semana" />
                      </td>
                      <td className="px-2 py-2">
                        <HoursInlineInput client={cl} weeklyHours={h} standardHours={cluster?.weeklyHours ?? 0} weeksPerMonth={settings.weeksPerMonth} unit="mes" />
                      </td>
                      <td className="px-4 py-3 text-muted">{cl.subportfolio ?? "—"}</td>
                      <td className="px-4 py-3">
                        <ReassignSelect clientId={cl.id} currentId={cl.collaboratorId} hours={h} collaborators={[c, ...others]} settings={settings} className="max-w-64" />
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">{clientActions(cl)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>

      <CollaboratorDialog open={editing} onClose={() => setEditing(false)} collaborator={c} settings={settings} scope={scope} />

      <ClientDialog
        open={!!clientDialog}
        onClose={() => setClientDialog(null)}
        client={clientDialog?.client}
        clusters={clusters}
        collaborators={collaborators.filter((o) => o.portfolioId === c.portfolioId)}
        clients={clients}
        settings={settings}
        defaultCollaboratorId={c.id}
        defaultPortfolioId={c.portfolioId}
        scope={scope}
      />

      <Modal open={picker} onClose={() => setPicker(false)} title="Atribuir clientes sem responsável" description={`Clique para enviar o cliente para ${c.name}.`}>
        <UnassignedPicker collaborator={c} clients={unassigned} clusters={clusters} settings={settings} />
      </Modal>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title={`Remover ${c.name}?`} size="sm">
        <p className="text-sm text-ink-soft">
          {own.length > 0
            ? `Os ${own.length} cliente(s) da carteira dela ficarão sem responsável e precisarão ser redistribuídos.`
            : "Ela não possui clientes na carteira."}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn btn-secondary" onClick={() => setConfirmDelete(false)}>
            Cancelar
          </button>
          <button
            className="btn bg-rose-600 text-white hover:bg-rose-700"
            disabled={pending}
            onClick={() =>
              start(async () => {
                if (toast.result(await deleteCollaborator(c.id))) router.push("/equipe");
              })
            }
          >
            {pending ? "Removendo…" : "Remover do time"}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-canvas/40 p-4">
      <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

function UnassignedPicker({
  collaborator,
  clients,
  clusters,
  settings,
}: {
  collaborator: CollaboratorStats;
  clients: Client[];
  clusters: ClusterStats[];
  settings: Settings;
}) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const clusterById = new Map(clusters.map((cl) => [cl.id, cl]));

  if (!clients.length) return <p className="text-sm text-muted">Todos os clientes já têm responsável. 🎉</p>;

  return (
    <ul className="divide-y divide-line">
      {clients.map((cl) => {
        const cluster = clusterById.get(cl.clusterId);
        const h = clientHours(cl, clusterById);
        const after = utilizationOf(collaborator.allocated + h, collaborator.capacity);
        const zone = zoneFor(after, settings);
        return (
          <li key={cl.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{cl.name}</p>
              <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                {cluster && <ClusterBadge name={cluster.name} color={cluster.color} />} {fmtHours(h)}/sem
              </div>
            </div>
            <span className={clsx("text-xs font-bold", ZONE_STYLES[zone].text)}>→ {fmtPct(after)}</span>
            <button
              className="btn btn-primary btn-sm"
              disabled={pending}
              onClick={() => {
                setBusyId(cl.id);
                start(async () => {
                  toast.result(await assignClient(cl.id, collaborator.id));
                  setBusyId(null);
                });
              }}
            >
              {busyId === cl.id ? "Atribuindo…" : "Atribuir"}
            </button>
          </li>
        );
      })}
      <li className="pt-3 text-xs text-muted">
        Utilização atual de {collaborator.name.split(" ")[0]}:{" "}
        <UtilPct utilization={collaborator.utilization} zone={collaborator.zone} />. O percentual à direita de cada cliente mostra como ela
        ficaria ao recebê-lo.
      </li>
    </ul>
  );
}
