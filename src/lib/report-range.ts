/**
 * Período dos relatórios. Módulo puro (servidor e navegador).
 * Datas são strings "AAAA-MM-DD" no fuso de São Paulo, sem hora.
 */

export const TIME_ZONE = "America/Sao_Paulo";

export const RANGE_PRESETS = [
  { id: "7d", label: "7 dias", long: "Últimos 7 dias" },
  { id: "30d", label: "30 dias", long: "Últimos 30 dias" },
  { id: "90d", label: "90 dias", long: "Últimos 90 dias" },
  { id: "6m", label: "6 meses", long: "Últimos 6 meses" },
  { id: "12m", label: "12 meses", long: "Últimos 12 meses" },
] as const;

export type PresetId = (typeof RANGE_PRESETS)[number]["id"];
export type ReportRange = { preset: PresetId | "custom"; from: string; to: string };

export const DEFAULT_PRESET: PresetId = "30d";
const MAX_SPAN_DAYS = 3 * 366;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function todayISO(now = new Date()): string {
  // en-CA formata como AAAA-MM-DD.
  return now.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
}

function toUTC(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function addDays(iso: string, n: number): string {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function addMonths(iso: string, n: number): string {
  const d = toUTC(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUTC(to).getTime() - toUTC(from).getTime()) / 86_400_000);
}

export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

function isValidISO(v: unknown): v is string {
  return typeof v === "string" && ISO.test(v) && !Number.isNaN(toUTC(v).getTime()) && toUTC(v).toISOString().startsWith(v);
}

function presetRange(preset: PresetId, today: string): ReportRange {
  const from =
    preset === "7d"
      ? addDays(today, -6)
      : preset === "30d"
        ? addDays(today, -29)
        : preset === "90d"
          ? addDays(today, -89)
          : preset === "6m"
            ? addDays(addMonths(today, -6), 1)
            : addDays(addMonths(today, -12), 1);
  return { preset, from, to: today };
}

/** Lê o período da URL (?p=30d ou ?de=…&ate=…). Valores inválidos caem no padrão. */
export function resolveRange(params: { p?: string | string[]; de?: string | string[]; ate?: string | string[] }, today = todayISO()): ReportRange {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const p = one(params.p);
  const de = one(params.de);
  const ate = one(params.ate);
  if (isValidISO(de) && isValidISO(ate)) {
    let to = ate > today ? today : ate;
    let from = de;
    if (from > to) [from, to] = [to, from];
    if (daysBetween(from, to) > MAX_SPAN_DAYS) from = addDays(to, -MAX_SPAN_DAYS);
    return { preset: "custom", from, to };
  }
  const preset = RANGE_PRESETS.find((r) => r.id === p)?.id ?? DEFAULT_PRESET;
  return presetRange(preset, today);
}

export function rangeQuery(range: ReportRange): string {
  return range.preset === "custom" ? `de=${range.from}&ate=${range.to}` : `p=${range.preset}`;
}

/** 09/12/2026 */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** 09/12 */
export function fmtDayMonth(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** dez/26 */
export function fmtMonthYear(iso: string): string {
  const [y, m] = iso.split("-");
  return `${MONTHS[Number(m) - 1]}/${y.slice(2)}`;
}

/** 9 de dez. de 2026 */
export function fmtDateLong(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

export function rangeLabel(range: ReportRange): string {
  return `${fmtDate(range.from)} – ${fmtDate(range.to)}`;
}
