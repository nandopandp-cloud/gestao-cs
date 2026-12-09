/**
 * Geometria dos gráficos de linha, compartilhada pela tela (SVG) e pelo PDF (react-pdf).
 * Módulo puro.
 */
import { daysBetween, fmtDayMonth, fmtMonthYear } from "@/lib/report-range";

/** Escala "redonda" de 0 até um teto confortável, com ~4 divisões. */
export function niceScale(maxValue: number, opts: { minMax?: number; count?: number } = {}): { max: number; ticks: number[] } {
  const count = opts.count ?? 4;
  const top = Math.max(maxValue, opts.minMax ?? 1, 1e-9);
  const raw = top / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const max = Math.ceil(top / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return { max, ticks };
}

/** Escala para contagens: passos inteiros. */
export function niceIntScale(maxValue: number, count = 4): { max: number; ticks: number[] } {
  const top = Math.max(1, Math.ceil(maxValue));
  const step = Math.max(1, Math.ceil(top / count));
  const max = Math.ceil(top / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  return { max, ticks };
}

export type Pt = { x: number; y: number } | null;

/** Caminho de linha; `null` interrompe a linha. `step` desenha degraus (valor vale até o próximo ponto). */
export function linePath(pts: Pt[], step = false): string {
  let d = "";
  let prev: Pt = null;
  for (const p of pts) {
    if (!p) {
      prev = null;
      continue;
    }
    if (!prev) d += `M${r(p.x)},${r(p.y)}`;
    else if (step) d += `H${r(p.x)}V${r(p.y)}`;
    else d += `L${r(p.x)},${r(p.y)}`;
    prev = p;
  }
  return d;
}

/** Área sob a linha até a base (apenas segmentos contínuos). */
export function areaPath(pts: Pt[], baseY: number, step = false): string {
  let d = "";
  let run: { x: number; y: number }[] = [];
  const flush = () => {
    if (run.length > 1) {
      d += `M${r(run[0].x)},${r(baseY)}L${r(run[0].x)},${r(run[0].y)}`;
      for (let i = 1; i < run.length; i++) d += step ? `H${r(run[i].x)}V${r(run[i].y)}` : `L${r(run[i].x)},${r(run[i].y)}`;
      d += `L${r(run[run.length - 1].x)},${r(baseY)}Z`;
    }
    run = [];
  };
  for (const p of pts) {
    if (p) run.push(p);
    else flush();
  }
  flush();
  return d;
}

const r = (n: number) => Math.round(n * 10) / 10;

/** Índices dos rótulos do eixo X (no máximo `max`, sempre incluindo o último). */
export function xTickIndices(n: number, max: number): number[] {
  if (n <= 0) return [];
  if (n <= max) return Array.from({ length: n }, (_, i) => i);
  const step = Math.ceil((n - 1) / (max - 1));
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i -= step) out.unshift(i);
  // Evita o primeiro rótulo colado no segundo.
  if (out[0] !== 0 && out[0] > step / 2) out.unshift(0);
  else if (out[0] !== 0) out[0] = 0;
  return out;
}

export function xTickLabel(day: string, first: string, last: string): string {
  return daysBetween(first, last) > 200 ? fmtMonthYear(day) : fmtDayMonth(day);
}

/** Afasta rótulos verticais que se sobrepõem (mantém a ordem e o mínimo de distância). */
export function spreadLabels(ys: number[], minGap: number, top: number, bottom: number): number[] {
  const idx = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const placed = idx.map((p) => p.y);
  for (let k = 1; k < placed.length; k++) if (placed[k] - placed[k - 1] < minGap) placed[k] = placed[k - 1] + minGap;
  const overflow = placed.length ? placed[placed.length - 1] - bottom : 0;
  if (overflow > 0) for (let k = 0; k < placed.length; k++) placed[k] -= overflow;
  for (let k = 0; k < placed.length; k++) placed[k] = Math.max(top, placed[k]);
  const out = new Array<number>(ys.length);
  idx.forEach((p, k) => (out[p.i] = placed[k]));
  return out;
}
