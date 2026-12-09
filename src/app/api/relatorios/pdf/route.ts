import type { NextRequest } from "next/server";
import { getReport } from "@/lib/report";
import { attachment, reportFileName } from "@/lib/report-files";
import { renderReportPdf } from "@/lib/report-pdf";
import { resolveRange } from "@/lib/report-range";

export const maxDuration = 30;

/** PDF do relatório no escopo da pessoa (a gestora só gera o da própria carteira). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const range = resolveRange({ p: params.get("p") ?? undefined, de: params.get("de") ?? undefined, ate: params.get("ate") ?? undefined });
  const data = await getReport(range);
  const pdf = await renderReportPdf(data);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": attachment(reportFileName(data, "relatorio", "pdf")),
      "Cache-Control": "private, no-store",
    },
  });
}
