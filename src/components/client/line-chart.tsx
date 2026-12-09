"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { fmtNum } from "@/lib/capacity";
import { areaPath, linePath, niceIntScale, niceScale, type Pt, spreadLabels, xTickIndices, xTickLabel } from "@/lib/chart-geom";
import { fmtDate } from "@/lib/report-range";

export type ChartSeries = {
  id: string;
  name: string;
  color: string;
  values: (number | null)[];
  dashed?: boolean;
  area?: boolean;
  step?: boolean;
};

export type ChartUnit = "count" | "pct" | "hours";

export function formatValue(v: number, unit: ChartUnit): string {
  if (unit === "pct") return `${fmtNum(v, 0)}%`;
  if (unit === "hours") return `${fmtNum(v)}h`;
  return fmtNum(v, 0);
}

const INK = "#1d1636";
const INK_SOFT = "#4b4466";
const MUTED = "#7a7393";
const GRID = "#eeeaf6";
const BASE = "#d9d3ea";

export function LineChart({
  days,
  series,
  unit,
  refLines = [],
  height = 260,
  ariaLabel,
  minMax,
  endLabels,
}: {
  days: string[];
  series: ChartSeries[];
  unit: ChartUnit;
  refLines?: { value: number; label: string }[];
  height?: number;
  ariaLabel: string;
  /** Teto mínimo do eixo Y (ex.: 120 para utilização). */
  minMax?: number;
  /** Rótulos no fim das linhas (padrão: de 2 a 4 séries). */
  endLabels?: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const gradId = useId().replace(/:/g, "");

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.floor(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = days.length;
  const showEnd = (endLabels ?? (series.length >= 2 && series.length <= 4)) && n > 1 && width >= 480;
  const m = { top: 14, right: showEnd ? 128 : 18, bottom: 28, left: 44 };
  const plotW = Math.max(40, width - m.left - m.right);
  const plotH = height - m.top - m.bottom;

  const geom = useMemo(() => {
    const all = series.flatMap((s) => s.values.filter((v): v is number => v != null && Number.isFinite(v)));
    const maxV = Math.max(0, ...all, ...refLines.map((r) => r.value));
    const scale = unit === "count" ? niceIntScale(Math.max(maxV, minMax ?? 0)) : niceScale(maxV, { minMax });
    const x = (i: number) => m.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
    const y = (v: number) => m.top + plotH - (Math.min(v, scale.max) / scale.max) * plotH;
    const pts = series.map((s) => s.values.map<Pt>((v, i) => (v == null || !Number.isFinite(v) ? null : { x: x(i), y: y(v) })));
    return { scale, x, y, pts };
  }, [series, refLines, unit, minMax, n, plotW, plotH, m.left, m.top]);

  const ticksX = xTickIndices(n, Math.max(2, Math.floor(plotW / 78)));

  const ends = useMemo(() => {
    if (!showEnd) return [];
    const raw = series.map((s, k) => {
      let i = s.values.length - 1;
      while (i >= 0 && (s.values[i] == null || !Number.isFinite(s.values[i]!))) i--;
      return i < 0 ? null : { k, y: geom.y(s.values[i]!) };
    });
    const present = raw.filter((e): e is { k: number; y: number } => e != null);
    const spread = spreadLabels(
      present.map((e) => e.y),
      15,
      m.top + 4,
      m.top + plotH,
    );
    return present.map((e, j) => ({ ...e, ly: spread[j] }));
  }, [showEnd, series, geom, m.top, plotH]);

  function indexAt(clientX: number) {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || n === 0) return null;
    const px = clientX - rect.left - m.left;
    return Math.max(0, Math.min(n - 1, Math.round(n <= 1 ? 0 : (px / plotW) * (n - 1))));
  }

  const hx = hover != null ? geom.x(hover) : 0;
  const tooltipLeft = hover != null && hx > width - 220 ? hx - 12 : hx + 12;
  const tooltipAlign = hover != null && hx > width - 220 ? "-translate-x-full" : "";

  return (
    <div className="w-full">
      {series.length >= 2 && (
        <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-soft">
          {series.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <LineKey color={s.color} dashed={s.dashed} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div
        ref={wrapRef}
        className="relative w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
        tabIndex={0}
        role="img"
        aria-label={ariaLabel}
        onPointerMove={(e) => setHover(indexAt(e.clientX))}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
          else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1));
          else if (e.key === "Escape") setHover(null);
          else return;
          e.preventDefault();
        }}
      >
        <svg width={width} height={height} className="block overflow-visible">
          <defs>
            <clipPath id={`${gradId}-reveal`}>
              <rect
                key={`${days[0]}-${days[n - 1]}-${series.length}`}
                x={0}
                y={-20}
                width={width}
                height={height + 40}
                style={{ transformBox: "fill-box", transformOrigin: "left", animation: "grow-x 1.1s cubic-bezier(0.22,1,0.36,1) both" }}
              />
            </clipPath>
            {series.map((s, k) =>
              s.area ? (
                <linearGradient key={s.id} id={`${gradId}-${k}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.16} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ) : null,
            )}
          </defs>

          {geom.scale.ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={m.left + plotW} y1={geom.y(t)} y2={geom.y(t)} stroke={t === 0 ? BASE : GRID} strokeWidth={1} />
              <text x={m.left - 10} y={geom.y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={MUTED} className="tabular-nums">
                {formatValue(t, unit)}
              </text>
            </g>
          ))}

          {ticksX.map((i) => (
            <text key={i} x={geom.x(i)} y={height - 8} textAnchor={n <= 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={11} fill={MUTED} className="tabular-nums">
              {xTickLabel(days[i], days[0], days[n - 1])}
            </text>
          ))}

          <g clipPath={`url(#${gradId}-reveal)`}>
          {series.map((s, k) =>
            s.area ? <path key={`a-${s.id}`} d={areaPath(geom.pts[k], m.top + plotH, s.step)} fill={`url(#${gradId}-${k})`} /> : null,
          )}
          {series.map((s, k) => (
            <path
              key={s.id}
              d={linePath(geom.pts[k], s.step)}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={s.dashed ? "5 4" : undefined}
            />
          ))}
          </g>
          {refLines.map((r) => (
            <g key={r.label}>
              <line
                x1={m.left}
                x2={m.left + plotW}
                y1={geom.y(r.value)}
                y2={geom.y(r.value)}
                stroke="#b3a8cf"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <text
                x={m.left + plotW - 4}
                y={geom.y(r.value) - 5}
                textAnchor="end"
                fontSize={10.5}
                fill={MUTED}
                stroke="#fff"
                strokeWidth={4}
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                {r.label}
              </text>
            </g>
          ))}

          {/* Um único dia: mostra o ponto, já que não há linha. */}
          {n === 1 &&
            series.map((s, k) =>
              geom.pts[k][0] ? <circle key={`p-${s.id}`} cx={geom.pts[k][0]!.x} cy={geom.pts[k][0]!.y} r={4.5} fill={s.color} stroke="#fff" strokeWidth={2} /> : null,
            )}

          {ends.map((e) => {
            const s = series[e.k];
            const lx = m.left + plotW + 10;
            return (
              <g key={`e-${s.id}`}>
                <line x1={lx} x2={lx + 10} y1={e.ly} y2={e.ly} stroke={s.color} strokeWidth={2} strokeLinecap="round" strokeDasharray={s.dashed ? "3 2" : undefined} />
                <text x={lx + 15} y={e.ly} dy="0.32em" fontSize={11.5} fill={INK_SOFT}>
                  {s.name.length > 15 ? `${s.name.slice(0, 14)}…` : s.name}
                </text>
              </g>
            );
          })}

          {hover != null && (
            <g pointerEvents="none">
              <line x1={hx} x2={hx} y1={m.top} y2={m.top + plotH} stroke={INK} strokeOpacity={0.25} strokeWidth={1} />
              {series.map((s, k) => {
                const p = geom.pts[k][hover];
                return p ? <circle key={s.id} cx={p.x} cy={p.y} r={4.5} fill={s.color} stroke="#fff" strokeWidth={2} /> : null;
              })}
            </g>
          )}
        </svg>

        {n === 1 && (
          <p className="mt-1 text-center text-xs text-muted">O histórico começou em {fmtDate(days[0])}: a linha ganha forma a cada dia de registro.</p>
        )}

        {hover != null && (
          <div
            className={`pointer-events-none absolute top-2 z-10 min-w-40 rounded-xl border border-line bg-white/95 px-3 py-2.5 shadow-lg shadow-brand-900/10 backdrop-blur ${tooltipAlign}`}
            style={{ left: tooltipLeft }}
          >
            <p className="mb-1.5 text-[11px] font-semibold text-muted">{fmtDate(days[hover])}</p>
            <ul className="space-y-1">
              {series.map((s) => {
                const v = s.values[hover];
                return (
                  <li key={s.id} className="flex items-center gap-2 text-xs">
                    <LineKey color={s.color} dashed={s.dashed} />
                    <span className="font-bold text-ink tabular-nums">{v == null || !Number.isFinite(v) ? "—" : formatValue(v, unit)}</span>
                    <span className="truncate text-muted">{s.name}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function LineKey({ color, dashed }: { color: string; dashed?: boolean }) {
  return (
    <svg width="16" height="6" aria-hidden className="shrink-0">
      <line x1="1" x2="15" y1="3" y2="3" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={dashed ? "3 3" : undefined} />
    </svg>
  );
}
