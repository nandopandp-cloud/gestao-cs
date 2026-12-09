"use client";

import clsx from "clsx";
import Link from "next/link";
import { ArrowRightLeft, Check, Flame, GripVertical, Inbox, Wand2 } from "lucide-react";
import { useMemo, useOptimistic, useState, useTransition, ViewTransition, type DragEvent } from "react";
import { assignClient, autoDistributeUnassigned } from "@/app/actions";
import {
  type Client,
  clientHours,
  type ClusterStats,
  type CollaboratorStats,
  fmtHours,
  fmtPct,
  planDistribution,
  type Settings,
  utilizationOf,
  zoneFor,
} from "@/lib/capacity";
import { Avatar, ClusterBadge, UtilBar, UtilPct, ZONE_STYLES, ZoneIcon } from "@/components/ui";
import { Modal } from "./modal";
import { useToast } from "./toast";

const UNASSIGNED = "__none__";
type Move = { clientId: string; to: string | null };

export function DistributionBoard({
  clients,
  clusters,
  collaborators,
  settings,
}: {
  clients: Client[];
  clusters: ClusterStats[];
  collaborators: CollaboratorStats[];
  settings: Settings;
}) {
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [optimistic, applyMove] = useOptimistic(clients, (state: Client[], m: Move) =>
    state.map((c) => (c.id === m.clientId ? { ...c, collaboratorId: m.to } : c)),
  );
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [clusterFilter, setClusterFilter] = useState<number | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);
  const [moving, setMoving] = useState<string | null>(null);

  const clusterById = useMemo(() => new Map(clusters.map((c) => [c.id, c])), [clusters]);
  const hoursOf = (c: Client) => clientHours(c, clusterById);

  const columns = useMemo(() => {
    const byOwner = new Map<string, Client[]>();
    for (const c of optimistic) {
      const key = c.collaboratorId && collaborators.some((x) => x.id === c.collaboratorId) ? c.collaboratorId : UNASSIGNED;
      byOwner.set(key, [...(byOwner.get(key) ?? []), c]);
    }
    for (const list of byOwner.values()) list.sort((a, b) => hoursOf(b) - hoursOf(a) || a.name.localeCompare(b.name));
    return byOwner;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optimistic, collaborators, clusterById]);

  const draggingClient = dragging ? optimistic.find((c) => c.id === dragging) : null;
  const unassigned = columns.get(UNASSIGNED) ?? [];
  const movingClient = moving ? optimistic.find((c) => c.id === moving) : null;

  const move = (clientId: string, to: string | null) => {
    const client = optimistic.find((c) => c.id === clientId);
    if (!client || (client.collaboratorId ?? null) === to) return;
    startTransition(async () => {
      applyMove({ clientId, to });
      toast.result(await assignClient(clientId, to));
    });
  };

  const dropHandlers = (colId: string) => ({
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (over !== colId) setOver(colId);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o === colId ? null : o));
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/plain");
      setOver(null);
      setDragging(null);
      if (id) move(id, colId === UNASSIGNED ? null : colId);
    },
  });

  const card = (c: Client) => {
    const cl = clusterById.get(c.clusterId);
    const dim = clusterFilter != null && c.clusterId !== clusterFilter;
    return (
      // O nome liga o card à sua nova posição: ao trocar de coluna, ele desliza até lá.
      <ViewTransition key={c.id} name={`cli-${c.id}`} share="card-move" default="none">
      <li
        draggable
        role="button"
        tabIndex={0}
        aria-label={`${c.name}: mover para outra colaboradora`}
        onClick={() => setMoving(c.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setMoving(c.id);
          }
        }}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", c.id);
          e.dataTransfer.effectAllowed = "move";
          setDragging(c.id);
        }}
        onDragEnd={() => {
          setDragging(null);
          setOver(null);
        }}
        className={clsx(
          "group flex cursor-grab items-center gap-2 rounded-xl border border-line bg-white px-3 py-2.5 shadow-sm transition outline-none select-none focus-visible:ring-2 focus-visible:ring-brand-300 active:cursor-grabbing max-lg:active:scale-[0.98]",
          "hover:border-brand-300 hover:shadow-md",
          dragging === c.id && "opacity-40",
          dim && "opacity-30",
        )}
        style={{ borderLeft: `3px solid ${cl?.color ?? "#ccc"}` }}
      >
        <GripVertical className="size-3.5 shrink-0 text-muted/50 group-hover:text-muted" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold">{c.name}</p>
          <div className="mt-1 flex items-center gap-1.5">
            {cl && <ClusterBadge name={cl.name} color={cl.color} className="px-2 py-0 text-[10px]" />}
            {c.subportfolio && <span className="truncate text-[10px] text-muted">{c.subportfolio}</span>}
          </div>
        </div>
        <span className="shrink-0 text-xs font-bold text-ink-soft tabular-nums">{fmtHours(hoursOf(c))}</span>
        <ArrowRightLeft className="size-3.5 shrink-0 text-muted/60 lg:hidden" aria-hidden />
      </li>
      </ViewTransition>
    );
  };

  // Plano de distribuição automática (prévia)
  const plan = useMemo(() => {
    const team = collaborators.map((col) => ({
      id: col.id,
      capacity: col.capacity,
      allocated: (columns.get(col.id) ?? []).reduce((s, c) => s + hoursOf(c), 0),
    }));
    return planDistribution(
      unassigned.map((c) => ({ id: c.id, hours: hoursOf(c) })),
      team,
      settings.greenMax,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, collaborators, settings.greenMax]);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-bold tracking-wide text-muted uppercase">Destacar cluster:</span>
        <button
          onClick={() => setClusterFilter(null)}
          className={clsx("chip border", clusterFilter == null ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white text-ink-soft")}
        >
          Todos
        </button>
        {clusters.map((c) => (
          <button
            key={c.id}
            onClick={() => setClusterFilter(clusterFilter === c.id ? null : c.id)}
            className={clsx("chip border transition", clusterFilter === c.id ? "text-white" : "border-line bg-white text-ink-soft")}
            style={clusterFilter === c.id ? { backgroundColor: c.color, borderColor: c.color } : undefined}
          >
            {c.name} · {fmtHours(c.weeklyHours)}
          </button>
        ))}
        <div className="w-full sm:ml-auto sm:w-auto">
          <button className="btn btn-primary w-full sm:w-auto" onClick={() => setAutoOpen(true)} disabled={!unassigned.length || !collaborators.length}>
            <Wand2 className="size-4" /> Distribuir automaticamente
          </button>
        </div>
      </div>

      <p className="mb-3 flex items-center gap-1.5 text-xs text-muted lg:hidden">
        <ArrowRightLeft className="size-3.5" /> Deslize para o lado para ver cada colaboradora.
      </p>
      <div className="-mx-4 snap-x snap-mandatory scroll-px-4 overflow-x-auto px-4 pb-4 scrollbar-thin sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-10 lg:snap-none lg:px-10">
        <div className="flex min-h-[60vh] gap-4">
          {/* Sem responsável */}
          <section
            {...dropHandlers(UNASSIGNED)}
            className={clsx(
              "flex w-[82vw] max-w-72 shrink-0 snap-start flex-col rounded-2xl border-2 border-dashed p-3 transition sm:w-72",
              over === UNASSIGNED ? "border-amber-400 bg-amber-50" : "border-amber-200 bg-amber-50/40",
            )}
          >
            <header className="mb-3 px-1">
              <div className="flex items-center gap-2">
                <Inbox className="size-4 text-amber-600" />
                <h3 className="font-extrabold">Sem responsável</h3>
                <span className="ml-auto chip bg-amber-100 text-amber-800">{unassigned.length}</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {fmtHours(unassigned.reduce((s, c) => s + hoursOf(c), 0))}/sem aguardando distribuição
              </p>
            </header>
            <ul className="flex-1 space-y-2 overflow-y-auto scrollbar-thin">
              {unassigned.map(card)}
              {!unassigned.length && <li className="px-2 py-8 text-center text-xs text-muted">Todos os clientes têm responsável. Arraste para cá para liberar um cliente.</li>}
            </ul>
          </section>

          {collaborators.map((col) => {
            const list = columns.get(col.id) ?? [];
            const allocated = list.reduce((s, c) => s + hoursOf(c), 0);
            const util = utilizationOf(allocated, col.capacity);
            const zone = zoneFor(util, settings);
            const isOver = over === col.id && draggingClient && draggingClient.collaboratorId !== col.id;
            const previewUtil = isOver ? utilizationOf(allocated + hoursOf(draggingClient), col.capacity) : null;
            const previewZone = previewUtil != null ? zoneFor(previewUtil, settings) : null;
            return (
              <section
                key={col.id}
                {...dropHandlers(col.id)}
                className={clsx(
                  "flex w-[82vw] max-w-72 shrink-0 snap-start flex-col rounded-2xl border-2 p-3 transition sm:w-72",
                  isOver && previewZone
                    ? clsx(ZONE_STYLES[previewZone].border, ZONE_STYLES[previewZone].bg)
                    : zone === "vermelha"
                      ? "border-rose-300 bg-rose-50/70"
                      : "border-transparent bg-brand-50/60",
                )}
              >
                <header className="mb-3 rounded-xl bg-white p-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Avatar name={col.name} src={col.avatarUrl} size="sm" />
                    <Link href={`/equipe/${col.id}`} className="min-w-0 flex-1 truncate text-sm font-extrabold hover:text-brand-700">
                      {col.name}
                    </Link>
                    <UtilPct utilization={util} zone={zone} className="text-sm" />
                  </div>
                  <UtilBar
                    utilization={util}
                    zone={zone}
                    settings={settings}
                    className="mt-2.5"
                    preview={previewUtil != null && previewZone ? { utilization: previewUtil, zone: previewZone } : null}
                  />
                  <div className="mt-2 flex justify-between text-[11px] text-muted">
                    <span>
                      {fmtHours(allocated)} / {fmtHours(col.capacity)}
                    </span>
                    <span>{list.length} clientes</span>
                  </div>
                  {previewUtil != null && previewZone && (
                    <p className={clsx("mt-2 flex items-center gap-1 text-xs font-bold", ZONE_STYLES[previewZone].text)}>
                      <ZoneIcon zone={previewZone} /> Ficará com {fmtPct(previewUtil)}
                    </p>
                  )}
                  {!isOver && zone === "vermelha" && (
                    <p className="mt-2 flex items-center gap-1 text-xs font-bold text-rose-600">
                      <Flame className="size-3.5" /> Sobrecarga de {fmtHours(allocated - col.capacity)}
                    </p>
                  )}
                </header>
                <ul className="flex-1 space-y-2 overflow-y-auto scrollbar-thin">
                  {list.map(card)}
                  {!list.length && <li className="px-2 py-8 text-center text-xs text-muted">Arraste clientes para cá</li>}
                </ul>
              </section>
            );
          })}

          {collaborators.length === 0 && (
            <div className="flex w-80 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line p-6 text-center">
              <p className="font-bold">Nenhuma colaboradora</p>
              <p className="mt-1 text-sm text-muted">Cadastre o time para começar a distribuir.</p>
              <Link href="/equipe" className="btn btn-primary mt-4">
                Ir para Equipe
              </Link>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={moving != null}
        onClose={() => setMoving(null)}
        title={movingClient ? movingClient.name : "Mover cliente"}
        description={movingClient ? `Escolha quem atende este cliente (${fmtHours(hoursOf(movingClient))}/sem).` : undefined}
      >
        {movingClient && (
          <ul className="space-y-2">
            {[{ id: UNASSIGNED, name: "Sem responsável", avatarUrl: null, capacity: 0 } as const, ...collaborators].map((col) => {
              const current = (movingClient.collaboratorId ?? UNASSIGNED) === col.id || (col.id === UNASSIGNED && !collaborators.some((x) => x.id === movingClient.collaboratorId));
              const isNone = col.id === UNASSIGNED;
              const allocated = (columns.get(col.id) ?? []).reduce((s, c) => s + hoursOf(c), 0);
              const after = current ? allocated : allocated + hoursOf(movingClient);
              const util = isNone ? null : utilizationOf(after, col.capacity);
              const zone = util == null ? null : zoneFor(util, settings);
              return (
                <li key={col.id}>
                  <button
                    type="button"
                    disabled={current}
                    onClick={() => {
                      setMoving(null);
                      move(movingClient.id, isNone ? null : col.id);
                    }}
                    className={clsx(
                      "flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition",
                      current ? "border-brand-200 bg-brand-50" : "border-line bg-white hover:border-brand-300 hover:bg-brand-50/50 active:scale-[0.99]",
                    )}
                  >
                    {isNone ? (
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-700">
                        <Inbox className="size-4" />
                      </span>
                    ) : (
                      <Avatar name={col.name} src={col.avatarUrl} size="sm" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{col.name}</span>
                      <span className="block text-xs text-muted">
                        {current ? "Responsável atual" : isNone ? "Liberar o cliente" : `Ficará com ${fmtHours(after)} de ${fmtHours(col.capacity)}`}
                      </span>
                    </span>
                    {current ? (
                      <Check className="size-4 shrink-0 text-brand-600" />
                    ) : (
                      util != null && zone && (
                        <span className={clsx("flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums", ZONE_STYLES[zone].text)}>
                          <ZoneIcon zone={zone} /> {fmtPct(util)}
                        </span>
                      )
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>

      <Modal open={autoOpen} onClose={() => setAutoOpen(false)} title="Distribuição automática" description="Cada cliente vai para quem tem mais folga, sem ninguém sair da Zona Verde.">
        <AutoDistribute
          plan={plan}
          clients={unassigned}
          collaborators={collaborators}
          hoursOf={hoursOf}
          clusterById={clusterById}
          onDone={() => setAutoOpen(false)}
        />
      </Modal>
    </>
  );
}

function AutoDistribute({
  plan,
  clients,
  collaborators,
  hoursOf,
  clusterById,
  onDone,
}: {
  plan: ReturnType<typeof planDistribution>;
  clients: Client[];
  collaborators: CollaboratorStats[];
  hoursOf: (c: Client) => number;
  clusterById: Map<number, ClusterStats>;
  onDone: () => void;
}) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const clientById = new Map(clients.map((c) => [c.id, c]));
  const collabById = new Map(collaborators.map((c) => [c.id, c]));
  const leftoverHours = plan.leftover.reduce((s, id) => s + hoursOf(clientById.get(id)!), 0);

  return (
    <div className="space-y-4">
      {plan.assignments.length > 0 ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {plan.assignments.map((a) => {
            const c = clientById.get(a.clientId)!;
            const cl = clusterById.get(c.clusterId);
            return (
              <li key={a.clientId} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
                {cl && <ClusterBadge name={cl.name} color={cl.color} />}
                <span className="text-muted">→</span>
                <span className="w-36 truncate text-right font-semibold">{collabById.get(a.collaboratorId)?.name}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
          Nenhuma colaboradora tem folga na Zona Verde para receber esses clientes.
        </p>
      )}
      {plan.leftover.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <Flame className="mt-0.5 size-4 shrink-0" />
          <p>
            <b>{plan.leftover.length} cliente(s)</b> ({fmtHours(leftoverHours)}/sem) não cabem no time atual sem sair da Zona Verde. Eles continuarão
            sem responsável — considere um business case para reforço do time.
          </p>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <button className="btn btn-secondary" onClick={onDone}>
          Cancelar
        </button>
        <button
          className="btn btn-primary"
          disabled={pending || !plan.assignments.length}
          onClick={() =>
            start(async () => {
              if (toast.result(await autoDistributeUnassigned())) onDone();
            })
          }
        >
          <Wand2 className="size-4" /> {pending ? "Distribuindo…" : `Aplicar ${plan.assignments.length} atribuição(ões)`}
        </button>
      </div>
    </div>
  );
}
