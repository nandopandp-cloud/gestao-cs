"use client";

import { Check, Plus, Trash2 } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { deleteCluster, saveCluster, savePortfolio, updateSettings } from "@/app/actions";
import type { Portfolio } from "@/lib/scope";
import { type ClusterStats, fmtHours, type Settings } from "@/lib/capacity";
import { FormError } from "./modal";
import { parseNum } from "./forms";
import { useToast } from "./toast";

export function SettingsForm({ settings }: { settings: Settings }) {
  const [v, setV] = useState({
    hoursPerDay: String(settings.hoursPerDay),
    daysPerWeek: String(settings.daysPerWeek),
    weeksPerMonth: String(settings.weeksPerMonth),
    greenMax: String(settings.greenMax),
    yellowMax: String(settings.yellowMax),
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const weekly = parseNum(v.hoursPerDay) * parseNum(v.daysPerWeek);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      setError(null);
      const r = await updateSettings({
        hoursPerDay: parseNum(v.hoursPerDay),
        daysPerWeek: parseNum(v.daysPerWeek),
        weeksPerMonth: parseNum(v.weeksPerMonth),
        greenMax: parseNum(v.greenMax),
        yellowMax: parseNum(v.yellowMax),
      });
      if (!toast.result(r) && !r.ok) setError(r.error);
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Horas por dia (padrão)" value={v.hoursPerDay} onChange={set("hoursPerDay")} suffix="h" />
        <Field label="Dias úteis por semana" value={v.daysPerWeek} onChange={set("daysPerWeek")} suffix="dias" />
        <Field label="Semanas por mês" value={v.weeksPerMonth} onChange={set("weeksPerMonth")} suffix="sem" />
      </div>
      <p className="text-xs text-muted">
        Capacidade padrão de uma colaboradora: <b className="text-ink">{Number.isFinite(weekly) ? fmtHours(weekly) : "—"}/semana</b>. Novas
        colaboradoras herdam esses valores, mas cada uma pode ter jornada própria.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Zona Verde até" value={v.greenMax} onChange={set("greenMax")} suffix="%" tone="verde" />
        <Field label="Zona Amarela até" value={v.yellowMax} onChange={set("yellowMax")} suffix="%" tone="amarela" />
      </div>
      <p className="text-xs text-muted">Acima do limite da Zona Amarela, a colaboradora entra na Zona Vermelha (sobrecarga).</p>
      <FormError error={error} />
      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Salvando…" : "Salvar parâmetros"}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  suffix,
  tone,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  suffix: string;
  tone?: "verde" | "amarela";
}) {
  return (
    <label className="block">
      <span className="label flex items-center gap-1.5">
        {tone && <span className={`size-2 rounded-full ${tone === "verde" ? "bg-emerald-500" : "bg-amber-400"}`} />}
        {label}
      </span>
      <div className="relative">
        <input className="input pr-12" inputMode="decimal" value={value} onChange={onChange} required />
        <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-semibold text-muted">{suffix}</span>
      </div>
    </label>
  );
}

export function ClustersEditor({ clusters, settings }: { clusters: ClusterStats[]; settings: Settings }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-[44px_minmax(120px,1fr)_120px_56px_76px] gap-3 px-1 text-[11px] font-bold tracking-wide text-muted uppercase sm:grid">
        <span>Cor</span>
        <span>Cluster</span>
        <span>Horas/semana</span>
        <span>Horas/mês</span>
        <span />
      </div>
      {clusters.map((c) => (
        <ClusterRow key={`${c.id}-${c.weeklyHours}-${c.name}-${c.color}`} cluster={c} settings={settings} />
      ))}
      {adding ? (
        <ClusterRow settings={settings} onCancel={() => setAdding(false)} />
      ) : (
        <button className="btn btn-secondary w-full border-dashed" onClick={() => setAdding(true)}>
          <Plus className="size-4" /> Novo cluster
        </button>
      )}
    </div>
  );
}

function ClusterRow({ cluster, settings, onCancel }: { cluster?: ClusterStats; settings: Settings; onCancel?: () => void }) {
  const [name, setName] = useState(cluster?.name ?? "");
  const [hours, setHours] = useState(cluster ? String(cluster.weeklyHours) : "");
  const [color, setColor] = useState(cluster?.color ?? "#7444cc");
  const [pending, start] = useTransition();
  const toast = useToast();
  const dirty = !cluster || name !== cluster.name || parseNum(hours) !== cluster.weeklyHours || color !== cluster.color;
  const h = parseNum(hours);

  const save = (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      if (toast.result(await saveCluster(cluster?.id ?? null, { name, weeklyHours: h, color })) && onCancel) onCancel();
    });
  };

  return (
    <form onSubmit={save} className="grid grid-cols-[44px_1fr] items-center gap-3 rounded-xl border border-line bg-white p-2.5 sm:grid-cols-[44px_minmax(120px,1fr)_120px_56px_76px]">
      <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-11 cursor-pointer rounded-lg border border-line bg-white p-1" aria-label="Cor" />
      <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do cluster" required />
      <div className="relative col-span-2 sm:col-span-1">
        <input className="input pr-14" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="0" required />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-muted">h/sem</span>
      </div>
      <span className="text-sm font-semibold text-ink-soft tabular-nums">{Number.isFinite(h) ? fmtHours(h * settings.weeksPerMonth) : "—"}</span>
      <div className="flex justify-end gap-1">
        {dirty && (
          <button type="submit" className="btn btn-primary btn-sm" disabled={pending} title="Salvar">
            <Check className="size-3.5" />
          </button>
        )}
        {cluster ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm hover:text-rose-600"
            title={cluster.clientCount ? `${cluster.clientCount} cliente(s) neste cluster` : "Excluir cluster"}
            disabled={pending}
            onClick={() => {
              if (confirm(`Excluir o cluster ${cluster.name}?`)) start(async () => void toast.result(await deleteCluster(cluster.id)));
            }}
          >
            <Trash2 className="size-3.5" />
          </button>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

export function PortfoliosEditor({ portfolios, allowedEmails }: { portfolios: Portfolio[]; allowedEmails: readonly string[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-[minmax(110px,0.8fr)_minmax(140px,1fr)_minmax(200px,1.4fr)_48px] gap-3 px-1 text-[11px] font-bold tracking-wide text-muted uppercase md:grid">
        <span>Carteira</span>
        <span>Gestora</span>
        <span>E-mail da gestora (login Google)</span>
        <span />
      </div>
      {portfolios.map((p) => (
        <PortfolioRow key={`${p.id}-${p.name}-${p.managerName}-${p.managerEmail}`} portfolio={p} allowedEmails={allowedEmails} />
      ))}
      {adding ? (
        <PortfolioRow allowedEmails={allowedEmails} onCancel={() => setAdding(false)} />
      ) : (
        <button className="btn btn-secondary w-full border-dashed" onClick={() => setAdding(true)}>
          <Plus className="size-4" /> Nova carteira
        </button>
      )}
    </div>
  );
}

function PortfolioRow({
  portfolio,
  allowedEmails,
  onCancel,
}: {
  portfolio?: Portfolio;
  allowedEmails: readonly string[];
  onCancel?: () => void;
}) {
  const [name, setName] = useState(portfolio?.name ?? "");
  const [managerName, setManagerName] = useState(portfolio?.managerName ?? "");
  const [managerEmail, setManagerEmail] = useState(portfolio?.managerEmail ?? "");
  const [pending, start] = useTransition();
  const toast = useToast();
  const dirty =
    !portfolio || name !== portfolio.name || managerName !== (portfolio.managerName ?? "") || managerEmail !== (portfolio.managerEmail ?? "");
  const email = managerEmail.trim().toLowerCase();
  const canLogin = !email || allowedEmails.includes(email);

  const save = (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      if (toast.result(await savePortfolio(portfolio?.id ?? null, { name, managerName, managerEmail })) && onCancel) onCancel();
    });
  };

  return (
    <form onSubmit={save} className="rounded-xl border border-line bg-white p-2.5">
      <div className="grid items-center gap-3 md:grid-cols-[minmax(110px,0.8fr)_minmax(140px,1fr)_minmax(200px,1.4fr)_48px]">
        <input className="input font-bold" value={name} onChange={(e) => setName(e.target.value)} placeholder="Carteira 4" required aria-label="Nome da carteira" />
        <input className="input" value={managerName} onChange={(e) => setManagerName(e.target.value)} placeholder="Nome da gestora" aria-label="Gestora" />
        <input
          className="input"
          type="email"
          value={managerEmail}
          onChange={(e) => setManagerEmail(e.target.value)}
          placeholder="nome@jovensgenios.com"
          aria-label="E-mail da gestora"
        />
        <div className="flex justify-end gap-1">
          {dirty && (
            <button type="submit" className="btn btn-primary btn-sm" disabled={pending} title="Salvar">
              <Check className="size-3.5" />
            </button>
          )}
          {!portfolio && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} title="Cancelar">
              ✕
            </button>
          )}
        </div>
      </div>
      {!canLogin && (
        <p className="mt-2 px-1 text-xs text-amber-700">
          Este e-mail ainda não está liberado para login. Peça ao time de tecnologia para incluí-lo na lista de acesso.
        </p>
      )}
    </form>
  );
}
