import type { ReportData } from "@/lib/report";

/** Nome de arquivo seguro: "relatorio-carteira-2-2026-11-10_2026-12-09". */
export function reportFileName(data: ReportData, kind: string, ext: "pdf" | "csv"): string {
  const scope = data.scopeLabel
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${kind}-${scope}-${data.range.from}_${data.range.to}.${ext}`;
}

export function attachment(name: string): string {
  return `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
