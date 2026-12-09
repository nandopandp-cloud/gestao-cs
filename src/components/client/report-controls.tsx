"use client";

import clsx from "clsx";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { CalendarRange, Check, ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle } from "lucide-react";
import { RANGE_PRESETS, type ReportRange, rangeQuery } from "@/lib/report-range";

/** Filtro de período (uma linha acima de tudo) + conteúdo que esmaece enquanto recarrega. */
export function ReportShell({ range, today, children }: { range: ReportRange; today: string; children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [custom, setCustom] = useState(range.preset === "custom");
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);

  useEffect(() => {
    setFrom(range.from);
    setTo(range.to);
  }, [range.from, range.to]);

  const go = (query: string) => startTransition(() => router.push(`/relatorios?${query}`, { scroll: false }));

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-xl border border-line bg-white p-1 shadow-sm" role="group" aria-label="Período">
          {RANGE_PRESETS.map((p) => {
            const active = !custom && range.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                title={p.long}
                aria-pressed={active}
                onClick={() => {
                  setCustom(false);
                  go(`p=${p.id}`);
                }}
                className={clsx(
                  "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition",
                  active ? "bg-brand-600 text-white shadow-sm" : "text-ink-soft hover:bg-brand-50 hover:text-brand-700",
                )}
              >
                {p.label}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={custom}
            onClick={() => setCustom(true)}
            className={clsx(
              "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition",
              custom ? "bg-brand-600 text-white shadow-sm" : "text-ink-soft hover:bg-brand-50 hover:text-brand-700",
            )}
          >
            <CalendarRange className="size-4" /> Personalizado
          </button>
        </div>

        {custom && (
          <form
            className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:flex sm:w-auto sm:flex-wrap"
            onSubmit={(e) => {
              e.preventDefault();
              if (from && to) go(`de=${from}&ate=${to}`);
            }}
          >
            <label className="sr-only" htmlFor="r-de">
              De
            </label>
            <input id="r-de" type="date" className="input w-full py-2 sm:w-auto" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} required />
            <span className="text-sm text-muted">até</span>
            <label className="sr-only" htmlFor="r-ate">
              Até
            </label>
            <input id="r-ate" type="date" className="input w-full py-2 sm:w-auto" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} required />
            <button type="submit" className="btn btn-primary col-span-3 py-2">
              Aplicar
            </button>
          </form>
        )}

        {pending && <LoaderCircle className="size-4 animate-spin text-brand-500" aria-label="Atualizando" />}
      </div>

      <div className={clsx("space-y-6 transition-opacity duration-200", pending && "pointer-events-none opacity-55")} aria-busy={pending}>
        {children}
      </div>
    </>
  );
}

const CSV_OPTIONS = [
  { tipo: "alocacao", label: "Alocação por colaboradora", hint: "Clientes, horas e utilização no período" },
  { tipo: "evolucao", label: "Evolução diária", hint: "Um registro por dia e por colaboradora" },
  { tipo: "clientes", label: "Clientes e responsáveis", hint: "Carteira atual com cluster e horas" },
] as const;

/** Botões de download: PDF em destaque e um menu com as planilhas CSV. */
export function ExportActions({ range }: { range: ReportRange }) {
  const q = rangeQuery(range);
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <>
      <div ref={ref} className="relative min-w-0">
        <button type="button" className="btn btn-secondary w-full shadow-sm" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <FileSpreadsheet className="size-4" /> Exportar CSV <ChevronDown className={clsx("size-4 transition", open && "rotate-180")} />
        </button>
        {open && (
          <div role="menu" className="absolute left-0 z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden sm:right-0 sm:left-auto rounded-2xl border border-line bg-white p-1.5 shadow-xl shadow-brand-900/10">
            {CSV_OPTIONS.map((o) => (
              <a
                key={o.tipo}
                role="menuitem"
                href={`/api/relatorios/csv?tipo=${o.tipo}&${q}`}
                download
                onClick={() => setOpen(false)}
                className="flex items-start gap-3 rounded-xl px-3 py-2.5 transition hover:bg-brand-50"
              >
                <Download className="mt-0.5 size-4 shrink-0 text-brand-600" />
                <span>
                  <span className="block text-sm font-semibold text-ink">{o.label}</span>
                  <span className="block text-xs text-muted">{o.hint}</span>
                </span>
              </a>
            ))}
            <p className="flex items-center gap-1.5 border-t border-line px-3 pt-2 pb-1 text-[11px] text-muted">
              <Check className="size-3" /> Abre direto no Excel e no Google Planilhas
            </p>
          </div>
        )}
      </div>
      <a
        href={`/api/relatorios/pdf?${q}`}
        download
        className="btn btn-primary"
        onClick={() => {
          setDownloading(true);
          setTimeout(() => setDownloading(false), 4000);
        }}
      >
        {downloading ? <LoaderCircle className="size-4 animate-spin" /> : <FileText className="size-4" />} Baixar PDF
      </a>
    </>
  );
}
