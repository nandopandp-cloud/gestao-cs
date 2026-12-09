"use client";

import clsx from "clsx";
import { Building2, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { deleteClient, importClients } from "@/app/actions";
import { type Client, clientHours, type ClusterStats, type CollaboratorStats, fmtHours, type Settings } from "@/lib/capacity";
import { EmptyState } from "@/components/ui";
import { ClientDialog } from "./forms";
import { FormError, Modal } from "./modal";
import { ReassignSelect } from "./reassign-select";
import { ClientMobileCard, ClusterInlineSelect, HoursInlineInput } from "./client-inline";
import { useToast } from "./toast";
import { portfolioLabel, type ScopeInfo } from "@/lib/scope";

const NONE = "__none__";

export function ClientsView({
  clients,
  clusters,
  collaborators,
  settings,
  initialOwner,
  scope,
}: {
  clients: Client[];
  clusters: ClusterStats[];
  collaborators: CollaboratorStats[];
  settings: Settings;
  initialOwner?: string | null;
  scope: ScopeInfo;
}) {
  const consolidated = scope.portfolioId == null;
  const [portfolioFilter, setPortfolioFilter] = useState<number | "all">("all");
  const portfolioName = (id: number) => scope.portfolios.find((p) => p.id === id)?.name ?? "—";
  const toast = useToast();
  const [q, setQ] = useState("");
  const [cluster, setCluster] = useState<number | "all">("all");
  const [owner, setOwner] = useState<string>(initialOwner ?? "all");
  const [sub, setSub] = useState<string>("all");
  const [dialog, setDialog] = useState<{ client: Client | null } | null>(null);
  const [importing, setImporting] = useState(false);
  const [, start] = useTransition();

  const clusterById = useMemo(() => new Map(clusters.map((c) => [c.id, c])), [clusters]);
  const collabById = useMemo(() => new Map(collaborators.map((c) => [c.id, c])), [collaborators]);
  const subportfolios = useMemo(() => [...new Set(clients.map((c) => c.subportfolio).filter(Boolean))].sort() as string[], [clients]);

  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const filtered = clients.filter((c) => {
    if (q && !norm(c.name).includes(norm(q))) return false;
    if (cluster !== "all" && c.clusterId !== cluster) return false;
    if (owner === NONE && c.collaboratorId) return false;
    if (owner !== "all" && owner !== NONE && c.collaboratorId !== owner) return false;
    if (sub !== "all" && c.subportfolio !== sub) return false;
    if (portfolioFilter !== "all" && c.portfolioId !== portfolioFilter) return false;
    return true;
  });
  const totalHours = filtered.reduce((s, c) => s + clientHours(c, clusterById), 0);
  const unassigned = clients.filter((c) => !c.collaboratorId).length;

  const rowActions = (c: (typeof clients)[number]) => (
    <>
      <button className="btn btn-ghost btn-sm" onClick={() => setDialog({ client: c })} title="Editar" aria-label={`Editar ${c.name}`}>
        <Pencil className="size-3.5" />
      </button>
      <button
        className="btn btn-ghost btn-sm hover:text-rose-600"
        title="Excluir"
        aria-label={`Excluir ${c.name}`}
        onClick={() => {
          if (confirm(`Excluir o cliente ${c.name} da carteira?`)) start(async () => void toast.result(await deleteClient(c.id)));
        }}
      >
        <Trash2 className="size-3.5" />
      </button>
    </>
  );

  return (
    <>
      <div className="card mb-5 grid grid-cols-2 gap-2 p-3 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <div className="relative col-span-2 sm:min-w-56 sm:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Buscar cliente…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {consolidated && (
          <select
            className="input w-full sm:w-auto"
            value={portfolioFilter}
            onChange={(e) => setPortfolioFilter(e.target.value === "all" ? "all" : Number(e.target.value))}
          >
            <option value="all">Todas as carteiras</option>
            {scope.portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {portfolioLabel(p)}
              </option>
            ))}
          </select>
        )}
        <select className="input w-full sm:w-auto" value={cluster} onChange={(e) => setCluster(e.target.value === "all" ? "all" : Number(e.target.value))}>
          <option value="all">Todos os clusters</option>
          {clusters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select className="input w-full sm:w-auto" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="all">Todas as responsáveis</option>
          <option value={NONE}>Sem responsável ({unassigned})</option>
          {collaborators.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {subportfolios.length > 0 && (
          <select className="input w-full sm:w-auto" value={sub} onChange={(e) => setSub(e.target.value)}>
            <option value="all">Todas as subcarteiras</option>
            {subportfolios.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
        <div className="col-span-2 grid grid-cols-2 gap-2 sm:ml-auto sm:flex">
          <button className="btn btn-secondary" onClick={() => setImporting(true)}>
            <Upload className="size-4" /> Importar
          </button>
          <button className="btn btn-primary" onClick={() => setDialog({ client: null })} disabled={!clusters.length}>
            <Plus className="size-4" /> Novo cliente
          </button>
        </div>
      </div>

      {clients.length === 0 ? (
        <EmptyState
          icon={<Building2 className="size-6" />}
          title="Carteira vazia"
          text="Cadastre os clientes um a um ou importe uma lista em lote."
          action={
            <div className="flex gap-2">
              <button className="btn btn-secondary" onClick={() => setImporting(true)}>
                <Upload className="size-4" /> Importar lista
              </button>
              <button className="btn btn-primary" onClick={() => setDialog({ client: null })}>
                <Plus className="size-4" /> Novo cliente
              </button>
            </div>
          }
        />
      ) : (
        <>
        <div className="space-y-3 md:hidden">
          {filtered.map((c) => {
            const cl = clusterById.get(c.clusterId);
            const h = clientHours(c, clusterById);
            const ownerStats = c.collaboratorId ? collabById.get(c.collaboratorId) : undefined;
            const meta = [consolidated ? portfolioName(c.portfolioId) : null, c.subportfolio, c.notes].filter(Boolean).join(" · ");
            return (
              <ClientMobileCard
                key={c.id}
                client={c}
                clusters={clusters}
                weeklyHours={h}
                standardHours={cl?.weeklyHours ?? 0}
                weeksPerMonth={settings.weeksPerMonth}
                meta={meta || undefined}
                alert={ownerStats?.zone === "vermelha"}
                owner={
                  <ReassignSelect
                    clientId={c.id}
                    currentId={c.collaboratorId}
                    hours={h}
                    collaborators={collaborators.filter((o) => o.portfolioId === c.portfolioId)}
                    settings={settings}
                    className="w-full"
                  />
                }
                actions={rowActions(c)}
              />
            );
          })}
          {filtered.length === 0 ? (
            <p className="card px-6 py-10 text-center text-sm text-muted">Nenhum cliente encontrado com esses filtros.</p>
          ) : (
            <p className="px-1 pt-1 text-sm font-semibold text-ink-soft tabular-nums">
              {filtered.length} cliente{filtered.length === 1 ? "" : "s"} · {fmtHours(totalHours)}/sem · {fmtHours(totalHours * settings.weeksPerMonth)}/mês
            </p>
          )}
        </div>
        <div className="card hidden overflow-hidden md:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-left text-xs font-bold tracking-wide text-muted uppercase">
                  <th className="px-6 py-3">Cliente</th>
                  {consolidated && <th className="px-4 py-3">Carteira</th>}
                  <th className="px-4 py-3">Cluster</th>
                  <th className="px-4 py-3 text-right">h/semana</th>
                  <th className="px-4 py-3 text-right">h/mês</th>
                  <th className="px-4 py-3">Subcarteira</th>
                  <th className="px-4 py-3">Responsável</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((c) => {
                  const cl = clusterById.get(c.clusterId);
                  const h = clientHours(c, clusterById);
                  const ownerStats = c.collaboratorId ? collabById.get(c.collaboratorId) : undefined;
                  return (
                    <tr key={c.id} className={clsx("hover:bg-brand-50/30", ownerStats?.zone === "vermelha" && "bg-rose-50/40")}>
                      <td className="px-6 py-3">
                        <p className="font-semibold">{c.name}</p>
                        {c.notes && <p className="max-w-xs truncate text-xs text-muted">{c.notes}</p>}
                      </td>
                      {consolidated && <td className="px-4 py-3 text-xs font-bold text-brand-700">{portfolioName(c.portfolioId)}</td>}
                      <td className="px-4 py-2">
                        <ClusterInlineSelect client={c} clusters={clusters} />
                      </td>
                      <td className="px-2 py-2">
                        <HoursInlineInput client={c} weeklyHours={h} standardHours={cl?.weeklyHours ?? 0} weeksPerMonth={settings.weeksPerMonth} unit="semana" />
                      </td>
                      <td className="px-2 py-2">
                        <HoursInlineInput client={c} weeklyHours={h} standardHours={cl?.weeklyHours ?? 0} weeksPerMonth={settings.weeksPerMonth} unit="mes" />
                      </td>
                      <td className="px-4 py-3 text-muted">{c.subportfolio ?? "—"}</td>
                      <td className="px-4 py-3">
                        <ReassignSelect
                          clientId={c.id}
                          currentId={c.collaboratorId}
                          hours={h}
                          collaborators={collaborators.filter((o) => o.portfolioId === c.portfolioId)}
                          settings={settings}
                          className="max-w-60"
                        />
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">{rowActions(c)}</td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={consolidated ? 8 : 7} className="px-6 py-10 text-center text-sm text-muted">
                      Nenhum cliente encontrado com esses filtros.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-canvas/60 text-sm font-bold">
                  <td className="px-6 py-3" colSpan={consolidated ? 3 : 2}>
                    {filtered.length} cliente{filtered.length === 1 ? "" : "s"}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{fmtHours(totalHours)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{fmtHours(totalHours * settings.weeksPerMonth)}</td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
        </>
      )}

      <ClientDialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        client={dialog?.client}
        clusters={clusters}
        collaborators={collaborators}
        clients={clients}
        settings={settings}
        scope={scope}
      />
      <Modal
        open={importing}
        onClose={() => setImporting(false)}
        title="Importar clientes em lote"
        description="Cole uma linha por cliente. Ideal para copiar direto de uma planilha."
        size="lg"
      >
        <ImportForm clusters={clusters} collaborators={collaborators} scope={scope} onDone={() => setImporting(false)} />
      </Modal>
    </>
  );
}

function ImportForm({
  clusters,
  collaborators,
  scope,
  onDone,
}: {
  clusters: ClusterStats[];
  collaborators: CollaboratorStats[];
  scope: ScopeInfo;
  onDone: () => void;
}) {
  const [text, setText] = useState("");
  const [portfolioId, setPortfolioId] = useState<number | null>(scope.portfolioId);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).length;
  const example = [
    `Colégio Horizonte; ${clusters[0]?.name ?? "Bronze"}; ${collaborators[0]?.name.split(" ")[0] ?? ""}; Sul`,
    `Escola Aurora; ${clusters[clusters.length - 1]?.name ?? "Ouro"}`,
  ].join("\n");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const r = await importClients(text, portfolioId);
          if (r.ok) {
            toast.result(r);
            setText("");
            onDone();
          } else setError(r.error);
        });
      }}
      className="space-y-4"
    >
      {scope.isAdmin && scope.portfolioId == null && (
        <div>
          <label className="label" htmlFor="imp-portfolio">
            Importar para a carteira
          </label>
          <select id="imp-portfolio" className="input" value={portfolioId ?? ""} onChange={(e) => setPortfolioId(Number(e.target.value))} required>
            <option value="" disabled>
              Selecione a carteira…
            </option>
            {scope.portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {portfolioLabel(p)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="rounded-xl bg-brand-50 p-4 text-sm text-ink-soft">
        <p className="font-semibold text-ink">Formato de cada linha</p>
        <code className="mt-1 block text-xs">Nome do cliente ; Cluster ; Responsável (opcional) ; Subcarteira (opcional)</code>
        <p className="mt-2 text-xs">
          Separadores aceitos: ponto e vírgula, vírgula ou tabulação (colar da planilha). Clusters: {clusters.map((c) => c.name).join(", ")}. A
          responsável pode ser o nome, primeiro nome ou e-mail.
        </p>
      </div>
      <textarea
        className="input min-h-56 font-mono text-xs"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={example}
        required
      />
      <FormError error={error} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">{lines} linha(s)</span>
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary" onClick={onDone}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending || !lines}>
            {pending ? "Importando…" : `Importar ${lines || ""} cliente(s)`}
          </button>
        </div>
      </div>
    </form>
  );
}
