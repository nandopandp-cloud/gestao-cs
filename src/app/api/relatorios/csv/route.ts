import type { NextRequest } from "next/server";
import { utilizationOf } from "@/lib/capacity";
import { getReport, type ReportData } from "@/lib/report";
import { attachment, reportFileName } from "@/lib/report-files";
import { fmtDate, resolveRange } from "@/lib/report-range";

/**
 * CSV no padrão do Excel em português: separador ";", vírgula decimal e BOM UTF-8 (acentos corretos).
 * O escopo (carteira) é o mesmo da tela: a gestora só exporta a própria carteira.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const range = resolveRange({ p: params.get("p") ?? undefined, de: params.get("de") ?? undefined, ate: params.get("ate") ?? undefined });
  const tipo = params.get("tipo");
  const data = await getReport(range);

  const build = tipo === "evolucao" ? evolution : tipo === "clientes" ? clients : allocation;
  const kind = tipo === "evolucao" ? "evolucao-diaria" : tipo === "clientes" ? "clientes" : "alocacao";
  const rows = build(data);
  const body = "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": attachment(reportFileName(data, kind, "csv")),
      "Cache-Control": "private, no-store",
    },
  });
}

type Cell = string | number | null | undefined;

function cell(v: Cell): string {
  if (v == null || (typeof v === "number" && !Number.isFinite(v))) return "";
  const s = typeof v === "number" ? num(v) : v;
  // Evita que o Excel interprete texto como fórmula.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v !== "number" ? `'${s}` : s;
  return /[";\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function num(n: number, digits = 2): string {
  return (Math.round(n * 10 ** digits) / 10 ** digits).toString().replace(".", ",");
}

function allocation(data: ReportData): Cell[][] {
  const head = [
    "Colaboradora",
    "Cargo",
    ...(data.consolidated ? ["Carteira"] : []),
    "Clientes no início",
    "Clientes no fim",
    "Horas alocadas (h/sem)",
    "Capacidade (h/sem)",
    "Utilização no fim (%)",
    "Utilização média (%)",
    "Pico de utilização (%)",
    "Zona no fim",
    "Período",
  ];
  const period = `${fmtDate(data.range.from)} a ${fmtDate(data.range.to)}`;
  return [
    head,
    ...data.collaborators.map((c) => [
      c.name,
      c.role,
      ...(data.consolidated ? [c.portfolioName] : []),
      c.startClients,
      c.end?.clients ?? null,
      c.end?.allocated ?? null,
      c.end?.capacity ?? null,
      c.end?.utilization ?? null,
      c.avgUtilization,
      c.peakUtilization,
      c.end ? zoneName(c.end.zone) : "Saiu do time",
      period,
    ]),
  ];
}

function evolution(data: ReportData): Cell[][] {
  const head = [
    "Data",
    "Tipo",
    "Nome",
    "Carteira",
    "Clientes atendidos",
    "Clientes na carteira",
    "Horas alocadas (h/sem)",
    "Capacidade (h/sem)",
    "Utilização (%)",
    "Colaboradoras no time",
    "Time ideal (Zona Verde)",
  ];
  const rows: Cell[][] = [head];
  data.days.forEach((day, i) => {
    const t = data.team;
    rows.push([fmtDate(day), "Equipe", "Total", data.scopeLabel, t.served[i], t.clients[i], t.demand[i], t.capacity[i], t.utilization[i], t.headcount[i], t.healthy[i]]);
    for (const c of data.collaborators) {
      const clientsCount = c.clients[i];
      if (clientsCount == null) continue;
      const allocated = c.allocated[i] ?? 0;
      const capacity = c.capacity[i] ?? 0;
      rows.push([
        fmtDate(day),
        "Colaboradora",
        c.name,
        c.portfolioName,
        clientsCount,
        null,
        allocated,
        capacity,
        utilizationOf(allocated, capacity),
        null,
        null,
      ]);
    }
  });
  return rows;
}

function clients(data: ReportData): Cell[][] {
  const head = ["Cliente", "Cluster", "Horas semanais", "Responsável", "Cargo", ...(data.consolidated ? ["Carteira"] : []), "Subcarteira"];
  const rows: Cell[][] = [head];
  for (const group of data.clientsByCollaborator) {
    for (const cl of group.clients) {
      rows.push([
        cl.name,
        cl.cluster,
        cl.hours,
        group.id ? group.name : "Sem responsável",
        group.role,
        ...(data.consolidated ? [cl.portfolioName] : []),
        cl.subportfolio,
      ]);
    }
  }
  return rows;
}

function zoneName(z: "verde" | "amarela" | "vermelha"): string {
  return z === "verde" ? "Verde" : z === "amarela" ? "Amarela" : "Vermelha";
}
