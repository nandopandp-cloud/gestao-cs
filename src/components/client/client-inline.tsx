"use client";

import clsx from "clsx";
import { RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { quickUpdateClient } from "@/app/actions";
import { type Client, type ClusterStats, fmtNum } from "@/lib/capacity";
import { useToast } from "./toast";
import { parseNum } from "./forms";

/** Troca o cluster direto na tabela (as horas voltam ao padrão do novo cluster). */
export function ClusterInlineSelect({ client, clusters }: { client: Client; clusters: ClusterStats[] }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const current = clusters.find((c) => c.id === client.clusterId);

  return (
    <select
      aria-label={`Cluster de ${client.name}`}
      value={client.clusterId}
      disabled={pending}
      onChange={(e) => {
        const clusterId = Number(e.target.value);
        start(async () => {
          toast.result(await quickUpdateClient(client.id, { clusterId }));
        });
      }}
      className={clsx("input w-32 py-1.5 pl-3 pr-9 text-xs font-bold", pending && "animate-pulse")}
      style={current ? { color: current.color, backgroundColor: `${current.color}12`, borderColor: `${current.color}40` } : undefined}
    >
      {clusters.map((c) => (
        <option key={c.id} value={c.id} style={{ color: "#1d1636" }}>
          {c.name} · {fmtNum(c.weeklyHours)}h
        </option>
      ))}
    </select>
  );
}

/**
 * Campo de horas editável na tabela. `unit` define se o valor exibido é semanal ou mensal;
 * o valor salvo é sempre semanal (mensal ÷ semanas por mês).
 */
export function HoursInlineInput({
  client,
  weeklyHours,
  standardHours,
  weeksPerMonth,
  unit,
}: {
  client: Client;
  weeklyHours: number;
  standardHours: number;
  weeksPerMonth: number;
  unit: "semana" | "mes";
}) {
  const factor = unit === "mes" ? weeksPerMonth : 1;
  const display = fmtNum(weeklyHours * factor, 2);
  const [value, setValue] = useState(display);
  const [shown, setShown] = useState(display);
  const [pending, start] = useTransition();
  const toast = useToast();
  const custom = client.weeklyHoursOverride != null;

  // Ressincroniza quando o servidor devolve um valor novo.
  if (shown !== display) {
    setShown(display);
    setValue(display);
  }

  const commit = () => {
    // Aceita "17,5", "17.5" e "1.234,5" (separador de milhar só quando há vírgula decimal).
    const raw = value.replace(/h/gi, "").trim();
    const n = parseNum(raw.includes(",") ? raw.replace(/\./g, "") : raw);
    if (!Number.isFinite(n) || n < 0) {
      setValue(display);
      return toast.notify("error", "Informe um número de horas válido.");
    }
    const weekly = n / factor;
    if (Math.abs(weekly - weeklyHours) < 1e-6) return setValue(display);
    start(async () => {
      const r = await quickUpdateClient(client.id, { weeklyHours: weekly });
      if (!toast.result(r)) setValue(display);
    });
  };

  return (
    <div className="flex items-center justify-end gap-1">
      {unit === "semana" && custom && (
        <button
          type="button"
          title={`Voltar ao padrão do cluster (${fmtNum(standardHours)}h/semana)`}
          disabled={pending}
          onClick={() => start(async () => void toast.result(await quickUpdateClient(client.id, { weeklyHours: null })))}
          className="rounded p-0.5 text-brand-500 hover:bg-brand-50 hover:text-brand-700"
        >
          <RotateCcw className="size-3" />
        </button>
      )}
      <div className="relative">
        <input
          aria-label={`Horas por ${unit === "mes" ? "mês" : "semana"} de ${client.name}`}
          inputMode="decimal"
          value={value}
          disabled={pending}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setValue(display);
              e.currentTarget.blur();
            }
          }}
          title={custom ? "Horas personalizadas para este cliente" : "Padrão do cluster — clique para alterar"}
          className={clsx(
            "w-[4.5rem] rounded-lg border bg-white py-1.5 pr-5 pl-2 text-right text-sm font-semibold tabular-nums transition outline-none",
            "focus:border-brand-400 focus:ring-4 focus:ring-brand-100",
            custom ? "border-brand-300 text-brand-700" : "border-transparent hover:border-line",
            unit === "mes" && !custom && "text-ink-soft",
            pending && "animate-pulse",
          )}
        />
        <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted">h</span>
      </div>
    </div>
  );
}
