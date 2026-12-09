"use client";

import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import {
  createClient,
  createCollaborator,
  updateClient,
  updateCollaborator,
  type ActionResult,
} from "@/app/actions";
import {
  type Client,
  type ClusterStats,
  type Collaborator,
  type CollaboratorStats,
  fmtHours,
  fmtPct,
  type Settings,
  utilizationOf,
  zoneFor,
} from "@/lib/capacity";
import { ZONE_STYLES, ZoneIcon } from "@/components/ui";
import { portfolioLabel, type ScopeInfo } from "@/lib/scope";
import { FormError, Modal } from "./modal";
import { AvatarPicker } from "./avatar-picker";
import { ROLE_GROUPS, ROLES, type RoleName } from "@/lib/roles";
import { useToast } from "./toast";

export function parseNum(v: string): number {
  const n = Number(String(v).replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
}

function useSubmit(onDone: () => void) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (r.ok) {
        toast.result(r);
        onDone();
      } else setError(r.error);
    });
  return { pending, error, run, setError };
}

/** Seletor de carteira — só aparece para o admin. */
function PortfolioField({
  scope,
  value,
  onChange,
  hint,
}: {
  scope?: ScopeInfo;
  value: number | null;
  onChange: (id: number) => void;
  hint?: string;
}) {
  if (!scope?.isAdmin) return null;
  return (
    <div>
      <label className="label" htmlFor="f-portfolio">
        Carteira
      </label>
      <select id="f-portfolio" className="input" value={value ?? ""} onChange={(e) => onChange(Number(e.target.value))} required>
        <option value="" disabled>
          Selecione a carteira…
        </option>
        {scope.portfolios.map((p) => (
          <option key={p.id} value={p.id}>
            {portfolioLabel(p)}
          </option>
        ))}
      </select>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/* ───────────────────────── Colaboradora ───────────────────────── */

export function CollaboratorDialog({
  open,
  onClose,
  collaborator,
  settings,
  scope,
}: {
  open: boolean;
  onClose: () => void;
  collaborator?: Collaborator | null;
  settings: Settings;
  scope?: ScopeInfo;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={collaborator ? "Editar colaboradora" : "Nova colaboradora"}
      description="A jornada segue o padrão do time, definido em Configurações."
    >
      <CollaboratorForm key={collaborator?.id ?? "new"} collaborator={collaborator} settings={settings} scope={scope} onDone={onClose} />
    </Modal>
  );
}

function CollaboratorForm({
  collaborator,
  settings,
  scope,
  onDone,
}: {
  collaborator?: Collaborator | null;
  settings: Settings;
  scope?: ScopeInfo;
  onDone: () => void;
}) {
  const [portfolioId, setPortfolioId] = useState<number | null>(collaborator?.portfolioId ?? scope?.portfolioId ?? null);
  const [name, setName] = useState(collaborator?.name ?? "");
  const [email, setEmail] = useState(collaborator?.email ?? "");
  const legacyRole = collaborator && !ROLES.includes(collaborator.role as RoleName) ? collaborator.role : null;
  const [role, setRole] = useState<string>(legacyRole ? "" : (collaborator?.role ?? "Consultora Jr"));
  /** undefined = manter a foto atual; null = remover; string = nova foto. */
  const [avatar, setAvatar] = useState<string | null | undefined>(undefined);
  const { pending, error, run } = useSubmit(onDone);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = {
      portfolioId,
      name,
      email,
      role: role as RoleName,
      ...(avatar !== undefined ? { avatar } : {}),
    };
    run(() => (collaborator ? updateCollaborator(collaborator.id, input) : createCollaborator(input)));
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {!collaborator && <PortfolioField scope={scope} value={portfolioId} onChange={setPortfolioId} />}
      <AvatarPicker name={name} value={avatar === undefined ? (collaborator?.avatarUrl ?? null) : avatar} onChange={setAvatar} />
      <div>
        <label className="label" htmlFor="c-name">
          Nome
        </label>
        <input id="c-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="c-email">
            E-mail (opcional)
          </label>
          <input id="c-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@jovensgenios.com" />
        </div>
        <div>
          <label className="label" htmlFor="c-role">
            Cargo
          </label>
          <select id="c-role" className="input" value={role} onChange={(e) => setRole(e.target.value)} required>
            <option value="" disabled>
              Selecione o cargo…
            </option>
            {ROLE_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.roles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {legacyRole && !role && <p className="mt-1 text-xs text-amber-700">Cargo anterior: “{legacyRole}”. Escolha um dos novos cargos.</p>}
        </div>
      </div>
      <div className="flex items-center justify-between rounded-xl bg-brand-50 px-4 py-3 text-sm">
        <span className="text-ink-soft">
          Capacidade semanal <span className="text-xs text-muted">(padrão do time)</span>
        </span>
        <span className="text-lg font-extrabold text-brand-700">{fmtHours(settings.hoursPerDay * settings.daysPerWeek)}</span>
      </div>
      <FormError error={error} />
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Salvando…" : collaborator ? "Salvar alterações" : "Adicionar ao time"}
        </button>
      </div>
    </form>
  );
}

/* ───────────────────────── Cliente ───────────────────────── */

export function ClientDialog({
  open,
  onClose,
  client,
  clusters,
  collaborators,
  clients,
  settings,
  defaultCollaboratorId,
  defaultPortfolioId,
  scope,
}: {
  open: boolean;
  onClose: () => void;
  client?: Client | null;
  clusters: ClusterStats[];
  collaborators: CollaboratorStats[];
  clients: Client[];
  settings: Settings;
  defaultCollaboratorId?: string | null;
  defaultPortfolioId?: number | null;
  scope?: ScopeInfo;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={client ? "Editar cliente" : "Novo cliente"}
      description="As horas semanais seguem o cluster, a menos que você defina um valor específico."
      size="md"
    >
      <ClientForm
        key={client?.id ?? "new"}
        client={client}
        clusters={clusters}
        collaborators={collaborators}
        clients={clients}
        settings={settings}
        defaultCollaboratorId={defaultCollaboratorId}
        defaultPortfolioId={defaultPortfolioId}
        scope={scope}
        onDone={onClose}
      />
    </Modal>
  );
}

function ClientForm({
  client,
  clusters,
  collaborators,
  clients,
  settings,
  defaultCollaboratorId,
  defaultPortfolioId,
  scope,
  onDone,
}: {
  client?: Client | null;
  clusters: ClusterStats[];
  collaborators: CollaboratorStats[];
  clients: Client[];
  settings: Settings;
  defaultCollaboratorId?: string | null;
  defaultPortfolioId?: number | null;
  scope?: ScopeInfo;
  onDone: () => void;
}) {
  const [portfolioId, setPortfolioId] = useState<number | null>(
    client?.portfolioId ?? defaultPortfolioId ?? scope?.portfolioId ?? null,
  );
  const [name, setName] = useState(client?.name ?? "");
  const [clusterId, setClusterId] = useState<number>(client?.clusterId ?? clusters[0]?.id ?? 0);
  const [collaboratorId, setCollaboratorId] = useState<string>(client?.collaboratorId ?? defaultCollaboratorId ?? "");
  const [customHours, setCustomHours] = useState(client?.weeklyHoursOverride != null);
  const [override, setOverride] = useState(client?.weeklyHoursOverride != null ? String(client.weeklyHoursOverride) : "");
  const [sub, setSub] = useState(client?.subportfolio ?? "");
  const [notes, setNotes] = useState(client?.notes ?? "");
  const { pending, error, run } = useSubmit(onDone);

  // Responsáveis possíveis: só colaboradoras da mesma carteira do cliente.
  const portfolioCollaborators = portfolioId == null ? collaborators : collaborators.filter((c) => c.portfolioId === portfolioId);
  const changePortfolio = (id: number) => {
    setPortfolioId(id);
    if (collaboratorId && !collaborators.some((c) => c.id === collaboratorId && c.portfolioId === id)) setCollaboratorId("");
  };
  const cluster = clusters.find((c) => c.id === clusterId);
  const hours = customHours ? parseNum(override) : (cluster?.weeklyHours ?? 0);
  const subportfolios = [...new Set(clients.map((c) => c.subportfolio).filter(Boolean))] as string[];

  // Impacto na colaboradora escolhida
  const target = portfolioCollaborators.find((c) => c.id === collaboratorId);
  let impact: { before: number; after: number } | null = null;
  if (target && Number.isFinite(hours)) {
    const clusterById = new Map(clusters.map((c) => [c.id, c]));
    const oldHours =
      client && client.collaboratorId === target.id
        ? (client.weeklyHoursOverride ?? clusterById.get(client.clusterId)?.weeklyHours ?? 0)
        : 0;
    impact = {
      before: target.utilization,
      after: utilizationOf(target.allocated - oldHours + hours, target.capacity),
    };
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = {
      portfolioId,
      name,
      clusterId,
      collaboratorId: collaboratorId || null,
      weeklyHoursOverride: customHours ? parseNum(override) : null,
      subportfolio: sub || null,
      notes: notes || null,
    };
    run(() => (client ? updateClient(client.id, input) : createClient(input)));
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <PortfolioField
        scope={scope}
        value={portfolioId}
        onChange={changePortfolio}
        hint={client ? "Ao trocar de carteira, o cliente fica sem responsável se ela for de outra carteira." : undefined}
      />
      <div>
        <label className="label" htmlFor="cl-name">
          Nome do cliente
        </label>
        <input id="cl-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus placeholder="Ex.: Colégio Horizonte" />
      </div>

      <div>
        <span className="label">Cluster</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {clusters.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => setClusterId(c.id)}
              className={clsx(
                "rounded-xl border-2 px-3 py-2.5 text-left transition",
                clusterId === c.id ? "bg-white shadow-md" : "border-line bg-canvas/40 hover:border-brand-200",
              )}
              style={clusterId === c.id ? { borderColor: c.color } : undefined}
            >
              <span className="block text-sm font-bold" style={{ color: c.color }}>
                {c.name}
              </span>
              <span className="text-xs text-muted">{fmtHours(c.weeklyHours)}/sem</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-line p-3.5">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink-soft">
          <input type="checkbox" checked={customHours} onChange={(e) => setCustomHours(e.target.checked)} className="size-4 accent-brand-600" />
          Definir horas semanais específicas para este cliente
        </label>
        {customHours && (
          <div className="mt-3 flex items-center gap-2">
            <input inputMode="decimal" className="input max-w-32" value={override} onChange={(e) => setOverride(e.target.value)} placeholder={String(cluster?.weeklyHours ?? "")} required />
            <span className="text-sm text-muted">h/semana (padrão do cluster: {fmtHours(cluster?.weeklyHours ?? 0)})</span>
          </div>
        )}
      </div>

      <div>
        <label className="label" htmlFor="cl-owner">
          Responsável
        </label>
        <select id="cl-owner" className="input" value={collaboratorId} onChange={(e) => setCollaboratorId(e.target.value)}>
          <option value="">— Sem responsável —</option>
          {portfolioCollaborators.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {fmtPct(c.utilization)} ({fmtHours(c.available)} livres)
            </option>
          ))}
        </select>
        {impact && <ImpactPreview before={impact.before} after={impact.after} settings={settings} />}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="cl-sub">
            Subcarteira (opcional)
          </label>
          <input id="cl-sub" className="input" value={sub} onChange={(e) => setSub(e.target.value)} list="subs" placeholder="Ex.: Sul, Rede X…" />
          <datalist id="subs">
            {subportfolios.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="cl-notes">
            Observações (opcional)
          </label>
          <input id="cl-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>

      <FormError error={error} />
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={pending || !clusterId}>
          {pending ? "Salvando…" : client ? "Salvar alterações" : "Cadastrar cliente"}
        </button>
      </div>
    </form>
  );
}

export function ImpactPreview({ before, after, settings }: { before: number; after: number; settings: Settings }) {
  const zb = zoneFor(before, settings);
  const za = zoneFor(after, settings);
  return (
    <div className={clsx("mt-2 flex flex-wrap items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm", ZONE_STYLES[za].bg)}>
      <span className="text-ink-soft">Impacto:</span>
      <span className={clsx("font-bold", ZONE_STYLES[zb].text)}>{fmtPct(before)}</span>
      <ArrowRight className="size-3.5 text-muted" />
      <span className={clsx("inline-flex items-center gap-1 font-extrabold", ZONE_STYLES[za].text)}>
        <ZoneIcon zone={za} /> {fmtPct(after)}
      </span>
      {za === "vermelha" && <span className="text-xs font-semibold text-rose-700">Ultrapassa a capacidade — sobrecarga.</span>}
      {za === "amarela" && zb === "verde" && <span className="text-xs font-semibold text-amber-700">Sai da Zona Verde.</span>}
    </div>
  );
}
