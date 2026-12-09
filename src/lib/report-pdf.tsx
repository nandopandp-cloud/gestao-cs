import "server-only";
import fs from "node:fs";
import path from "node:path";
import {
  Circle,
  Defs,
  Document,
  Font,
  G,
  Image,
  Line,
  LinearGradient,
  Page,
  Path,
  Rect,
  renderToBuffer,
  Stop,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { fmtHours, fmtNum, fmtPct, type Zone, zoneFor } from "@/lib/capacity";
import { areaPath, linePath, niceIntScale, niceScale, type Pt, spreadLabels, xTickIndices, xTickLabel } from "@/lib/chart-geom";
import { periodDelta, type ReportData } from "@/lib/report";
import { fmtDate, TIME_ZONE } from "@/lib/report-range";

/* ───────────── Identidade ───────────── */

const C = {
  ink: "#1d1636",
  inkSoft: "#4b4466",
  muted: "#7a7393",
  line: "#e7e3f2",
  grid: "#eeeaf6",
  canvas: "#f6f4fb",
  brand50: "#f5f1ff",
  brand100: "#ece4ff",
  brand200: "#dccdfd",
  brand300: "#c5a9f2",
  brand500: "#8b5fe0",
  brand600: "#7444cc",
  brand800: "#3f2479",
  brand900: "#251646",
  brand950: "#170d2e",
  neutral: "#9a92b3",
  white: "#ffffff",
};

const ZONE: Record<Zone, { label: string; fg: string; bg: string }> = {
  verde: { label: "Zona Verde", fg: "#047857", bg: "#ecfdf5" },
  amarela: { label: "Zona Amarela", fg: "#b45309", bg: "#fffbeb" },
  vermelha: { label: "Zona Vermelha", fg: "#be123c", bg: "#fff1f2" },
};

const ROOT = process.cwd();
let fontsReady = false;
function ensureFonts() {
  if (fontsReady) return;
  const f = (w: string) => path.join(ROOT, "src/assets/fonts", `PlusJakartaSans-${w}.ttf`);
  Font.register({
    family: "Jakarta",
    fonts: [
      { src: f("Regular"), fontWeight: 400 },
      { src: f("Medium"), fontWeight: 500 },
      { src: f("SemiBold"), fontWeight: 600 },
      { src: f("Bold"), fontWeight: 700 },
      { src: f("ExtraBold"), fontWeight: 800 },
    ],
  });
  // Sem hifenização automática (quebra feia em português).
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

let logo: Buffer | null = null;
function logoBuffer(): Buffer {
  logo ??= fs.readFileSync(path.join(ROOT, "public/logo-jovens-genios.png"));
  return logo;
}

/* ───────────── Layout ───────────── */

const PAGE_W = 842;
const PAGE_H = 595;
const PAD = 32;
const CONTENT_W = PAGE_W - PAD * 2;

const s = StyleSheet.create({
  page: { fontFamily: "Jakarta", fontSize: 9, color: C.ink, backgroundColor: C.white, paddingTop: PAD, paddingBottom: 48, paddingHorizontal: PAD },
  h2: { fontSize: 13, fontWeight: 700, color: C.ink },
  sub: { fontSize: 8.5, color: C.muted, marginTop: 2 },
  card: { borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 14, backgroundColor: C.white },
  row: { flexDirection: "row" },
  footer: {
    position: "absolute",
    left: PAD,
    right: PAD,
    bottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: C.muted,
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: 8,
  },
  th: { fontSize: 7.5, fontWeight: 600, color: C.inkSoft },
  td: { fontSize: 8.5, color: C.ink },
});

/* ───────────── Documento ───────────── */

export async function renderReportPdf(data: ReportData): Promise<Buffer> {
  ensureFonts();
  return renderToBuffer(<ReportDocument data={data} />);
}

function ReportDocument({ data }: { data: ReportData }) {
  const generated = new Date(data.generatedAt).toLocaleString("pt-BR", { timeZone: TIME_ZONE, dateStyle: "short", timeStyle: "short" });
  const hasData = data.days.length > 0;
  return (
    <Document
      title={`Relatório de capacidade — ${data.scopeLabel}`}
      author="Jovens Gênios · Gestão de CS"
      subject={`Período ${fmtDate(data.range.from)} a ${fmtDate(data.range.to)}`}
      creator="Gestão de CS"
      producer="Gestão de CS"
      language="pt-BR"
    >
      <Page size="A4" orientation="landscape" style={[s.page, { paddingTop: 0 }]}>
        <Cover data={data} generated={generated} />
        <Summary data={data} />
        <Kpis data={data} />
        {hasData ? (
          <View style={[s.row, { gap: 14, marginTop: 14 }]}>
            <ChartCard
              width={(CONTENT_W - 14) / 2}
              title="Clientes atendidos pela equipe"
              description="Clientes com responsável e total da carteira, por dia."
              days={data.days}
              unit="count"
              height={150}
              series={[
                { name: "Atendidos", color: C.brand600, values: data.team.served, area: true },
                { name: "Na carteira", color: C.neutral, values: data.team.clients, dashed: true },
              ]}
            />
            <ChartCard
              width={(CONTENT_W - 14) / 2}
              title="Colaboradoras × time ideal"
              description={`Pessoas no time e quantas a carteira pede na Zona Verde (≤ ${fmtNum(data.settings.greenMax)}%).`}
              days={data.days}
              unit="count"
              height={150}
              series={[
                { name: "No time", color: C.brand600, values: data.team.headcount, area: true },
                { name: "Time ideal", color: C.neutral, values: data.team.healthy, dashed: true },
              ]}
            />
          </View>
        ) : (
          <EmptyHistory data={data} />
        )}
        <Footer data={data} />
      </Page>

      <Page size="A4" orientation="landscape" style={s.page}>
        <SectionTitle title="Utilização por colaboradora" description="Percentual da capacidade semanal ocupado por clientes ao longo do período." />
        {hasData && data.collaborators.length > 0 ? (
          <ChartCard
            width={CONTENT_W}
            days={data.days}
            unit="pct"
            height={158}
            minMax={Math.max(120, data.settings.yellowMax + 20)}
            refLines={[
              { value: data.settings.greenMax, label: `Zona Verde · ${fmtNum(data.settings.greenMax)}%` },
              { value: data.settings.yellowMax, label: `Zona Amarela · ${fmtNum(data.settings.yellowMax)}%` },
            ]}
            series={data.collaborators.filter((c) => c.color).map((c) => ({ name: c.name, color: c.color!, values: c.utilization }))}
            endValues
          />
        ) : (
          <EmptyHistory data={data} />
        )}
        <View style={{ marginTop: 14 }}>
          <SectionTitle title="Alocação por colaboradora" description="Clientes atendidos, horas e utilização de cada pessoa no período." />
          <AllocationTable data={data} />
        </View>
        <Footer data={data} />
      </Page>

      <Page size="A4" orientation="landscape" style={s.page}>
        <SectionTitle title="Carteira de clientes por responsável" description="Situação atual: quem atende cada cliente, cluster e horas semanais." />
        <ClientsByCollaborator data={data} />
        <Footer data={data} />
      </Page>
    </Document>
  );
}

/* ───────────── Capa ───────────── */

function Cover({ data, generated }: { data: ReportData; generated: string }) {
  const H = 118;
  return (
    <View style={{ marginHorizontal: -PAD, height: H, marginBottom: 20 }}>
      <Svg width={PAGE_W} height={H} style={{ position: "absolute", top: 0, left: 0 }}>
        <Defs>
          <LinearGradient id="band" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={C.brand950} />
            <Stop offset="60%" stopColor={C.brand900} />
            <Stop offset="100%" stopColor="#3b1f74" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={PAGE_W} height={H} fill="url(#band)" />
        <Circle cx={PAGE_W - 70} cy={-30} r={150} fill={C.brand500} fillOpacity={0.12} />
        <Circle cx={PAGE_W - 210} cy={H + 40} r={90} fill={C.brand300} fillOpacity={0.08} />
      </Svg>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: H, paddingHorizontal: PAD }}>
        <Image src={{ data: logoBuffer(), format: "png" }} style={{ width: 150, marginLeft: -12 }} />
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ fontSize: 7.5, fontWeight: 700, letterSpacing: 1.6, color: C.brand300 }}>RELATÓRIO DE CAPACIDADE DO TIME</Text>
          <Text style={{ fontSize: 20, fontWeight: 800, color: C.white, marginTop: 6 }}>{data.scopeLabel}</Text>
          <Text style={{ fontSize: 9, color: C.brand200, marginTop: 6 }}>
            Período {fmtDate(data.range.from)} a {fmtDate(data.range.to)} · Gerado em {generated} por {data.generatedBy}
          </Text>
        </View>
      </View>
    </View>
  );
}

function Summary({ data }: { data: ReportData }) {
  const t = data.live;
  const served = t.clientCount - t.unassignedCount;
  const B = ({ children }: { children: React.ReactNode }) => <Text style={{ color: C.brand600, fontWeight: 700 }}>{children}</Text>;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 14, fontWeight: 600, color: C.ink, lineHeight: 1.45 }}>
        Hoje, <B>{plural(t.headcount, "colaboradora", "colaboradoras")}</B> {t.headcount === 1 ? "atende" : "atendem"}{" "}
        <B>{plural(served, "cliente", "clientes")}</B> ({fmtHours(t.demand - t.unassignedHours)}/semana)
        {t.unassignedCount > 0 ? `, com ${plural(t.unassignedCount, "cliente", "clientes")} ainda sem responsável` : ""}. Para operar na Zona Verde, a
        carteira pede <B>{plural(t.headcountHealthy, "pessoa", "pessoas")}</B>
        {t.gap > 0 ? ` — faltam ${t.gap}.` : t.gap < 0 ? ` — há folga de ${-t.gap}.` : " — o time está no tamanho certo."}
      </Text>
    </View>
  );
}

function Kpis({ data }: { data: ReportData }) {
  const { team, days, live } = data;
  const i = days.length - 1;
  const has = days.length > 0;
  const served = has ? team.served[i] : live.clientCount - live.unassignedCount;
  const head = has ? team.headcount[i] : live.headcount;
  const util = has ? team.utilization[i] : null;
  const zone = util != null ? zoneFor(util, data.settings) : null;
  const perPerson = team.served.map((v, k) => (team.headcount[k] > 0 ? v / team.headcount[k] : null));
  const items: { label: string; value: string; note: React.ReactNode; highlight?: boolean }[] = [
    { label: "Clientes atendidos", value: String(served), note: <DeltaNote value={periodDelta(team.served)} /> },
    { label: "Colaboradoras", value: String(head), note: <DeltaNote value={periodDelta(team.headcount)} /> },
    {
      label: "Clientes por colaboradora",
      value: head > 0 ? fmtNum(served / head) : "—",
      note: <DeltaNote value={periodDelta(perPerson)} digits={1} />,
    },
    { label: "Demanda × capacidade", value: `${fmtHours(live.demand)} / ${fmtHours(live.capacity)}`, note: <Text>horas por semana</Text> },
    {
      label: "Utilização geral",
      value: util == null ? "—" : fmtPct(util),
      note: zone ? <ZoneChip zone={zone} /> : <Text>sem capacidade cadastrada</Text>,
      highlight: true,
    },
  ];
  return (
    <View style={[s.row, { gap: 10 }]}>
      {items.map((k) => (
        <View
          key={k.label}
          style={[
            s.card,
            { flex: 1, padding: 12 },
            k.highlight ? { backgroundColor: C.brand50, borderColor: C.brand200 } : {},
          ]}
        >
          <Text style={{ fontSize: 8, color: C.inkSoft, fontWeight: 500 }}>{k.label}</Text>
          <Text style={{ fontSize: 19, fontWeight: 700, color: k.highlight ? C.brand600 : C.ink, marginTop: 5 }}>{k.value}</Text>
          <View style={{ marginTop: 5, fontSize: 7.5, color: C.muted }}>{k.note}</View>
        </View>
      ))}
    </View>
  );
}

function DeltaNote({ value, digits = 0 }: { value: number | null; digits?: number }) {
  if (value == null) return <Text>sem variação registrada</Text>;
  if (Math.abs(value) < 0.05) return <Text>estável no período</Text>;
  const up = value > 0;
  return (
    <Text>
      <Text style={{ color: up ? "#047857" : "#be123c", fontWeight: 700 }}>
        {up ? "+" : "−"}
        {fmtNum(Math.abs(value), digits)}
      </Text>{" "}
      no período
    </Text>
  );
}

function ZoneChip({ zone }: { zone: Zone }) {
  const z = ZONE[zone];
  return (
    <View style={{ flexDirection: "row" }}>
      <Text style={{ backgroundColor: z.bg, color: z.fg, fontWeight: 700, fontSize: 7, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 8 }}>
        {z.label}
      </Text>
    </View>
  );
}

function EmptyHistory({ data }: { data: ReportData }) {
  return (
    <View style={[s.card, { marginTop: 14, alignItems: "center", paddingVertical: 28 }]}>
      <Text style={{ fontSize: 10, fontWeight: 700 }}>Sem registros neste período</Text>
      <Text style={[s.sub, { marginTop: 4 }]}>O histórico da plataforma começa em {fmtDate(data.historyStart)}.</Text>
    </View>
  );
}

function SectionTitle({ title, description }: { title: string; description: string }) {
  return (
    <View style={{ marginBottom: 10, flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <View style={{ width: 3, height: 26, borderRadius: 2, backgroundColor: C.brand600, marginTop: 1 }} />
      <View>
        <Text style={s.h2}>{title}</Text>
        <Text style={s.sub}>{description}</Text>
      </View>
    </View>
  );
}

/* ───────────── Gráfico ───────────── */

type PdfSeries = { name: string; color: string; values: (number | null)[]; dashed?: boolean; area?: boolean };

function fmtValue(v: number, unit: "count" | "pct"): string {
  return unit === "pct" ? `${fmtNum(v, 0)}%` : fmtNum(v, 0);
}

function ChartCard({
  width,
  title,
  description,
  days,
  series,
  unit,
  height,
  refLines = [],
  minMax,
  endValues,
}: {
  width: number;
  title?: string;
  description?: string;
  days: string[];
  series: PdfSeries[];
  unit: "count" | "pct";
  height: number;
  refLines?: { value: number; label: string }[];
  minMax?: number;
  endValues?: boolean;
}) {
  const inner = width - 28;
  const n = days.length;
  const showEnd = n > 1 && series.length <= 8;
  const m = { top: 8, right: showEnd ? (endValues ? 118 : 74) : 8, bottom: 20, left: 32 };
  const plotW = inner - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const all = series.flatMap((x) => x.values.filter((v): v is number => v != null && Number.isFinite(v)));
  const maxV = Math.max(0, ...all, ...refLines.map((r) => r.value));
  const scale = unit === "count" ? niceIntScale(Math.max(maxV, minMax ?? 0)) : niceScale(maxV, { minMax });
  const x = (i: number) => m.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => m.top + plotH - (Math.min(v, scale.max) / scale.max) * plotH;
  const pts = series.map((sr) => sr.values.map<Pt>((v, i) => (v == null || !Number.isFinite(v) ? null : { x: x(i), y: y(v) })));
  const ticksX = xTickIndices(n, Math.max(2, Math.floor(plotW / 64)));

  const lastIdx = series.map((sr) => {
    let i = sr.values.length - 1;
    while (i >= 0 && (sr.values[i] == null || !Number.isFinite(sr.values[i]!))) i--;
    return i;
  });
  const endYs = showEnd
    ? spreadLabels(
        series.map((sr, k) => (lastIdx[k] >= 0 ? y(sr.values[lastIdx[k]]!) : m.top)),
        11,
        m.top + 3,
        m.top + plotH,
      )
    : [];

  return (
    <View style={[s.card, { width }]} wrap={false}>
      {title && (
        <View style={{ marginBottom: 8 }}>
          <Text style={{ fontSize: 10.5, fontWeight: 700 }}>{title}</Text>
          {description && <Text style={[s.sub, { fontSize: 7.5 }]}>{description}</Text>}
        </View>
      )}
      {series.length >= 2 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 6 }}>
          {series.map((sr) => (
            <View key={sr.name} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Svg width={14} height={4}>
                <Line x1={1} x2={13} y1={2} y2={2} stroke={sr.color} strokeWidth={2} strokeLinecap="round" strokeDasharray={sr.dashed ? "3 2" : undefined} />
              </Svg>
              <Text style={{ fontSize: 7.5, color: C.inkSoft }}>{sr.name}</Text>
            </View>
          ))}
        </View>
      )}
      <Svg width={inner} height={height}>
        <Defs>
          {series.map((sr, k) =>
            sr.area ? (
              <LinearGradient key={k} id={`g${k}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={sr.color} stopOpacity={0.18} />
                <Stop offset="100%" stopColor={sr.color} stopOpacity={0} />
              </LinearGradient>
            ) : null,
          )}
        </Defs>
        {scale.ticks.map((t) => (
          <G key={`t${t}`}>
            <Line x1={m.left} x2={m.left + plotW} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#d9d3ea" : C.grid} strokeWidth={0.8} />
            <Text x={m.left - 6} y={y(t) + 2.5} textAnchor="end" style={{ fontSize: 6.5, fill: C.muted, fontFamily: "Jakarta" }}>
              {fmtValue(t, unit)}
            </Text>
          </G>
        ))}
        {ticksX.map((i) => (
          <Text
            key={`x${i}`}
            x={x(i)}
            y={height - 5}
            textAnchor={n <= 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
            style={{ fontSize: 6.5, fill: C.muted, fontFamily: "Jakarta" }}
          >
            {xTickLabel(days[i], days[0], days[n - 1])}
          </Text>
        ))}
        {series.map((sr, k) => (sr.area ? <Path key={`a${k}`} d={areaPath(pts[k], m.top + plotH, true)} fill={`url(#g${k})`} /> : null))}
        {series.map((sr, k) => (
          <Path
            key={`l${k}`}
            d={linePath(pts[k], true)}
            fill="none"
            stroke={sr.color}
            strokeWidth={1.6}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={sr.dashed ? "4 3" : undefined}
          />
        ))}
        {refLines.map((r) => (
          <G key={r.label}>
            <Line x1={m.left} x2={m.left + plotW} y1={y(r.value)} y2={y(r.value)} stroke="#b3a8cf" strokeWidth={0.8} strokeDasharray="3 3" />
            <Rect x={m.left + plotW - 6 - r.label.length * 3.2} y={y(r.value) - 10} width={r.label.length * 3.2 + 6} height={9} rx={3} fill={C.white} fillOpacity={0.92} />
            <Text x={m.left + plotW - 3} y={y(r.value) - 3.5} textAnchor="end" style={{ fontSize: 6.5, fill: C.muted, fontFamily: "Jakarta" }}>
              {r.label}
            </Text>
          </G>
        ))}
        {n === 1 &&
          series.map((sr, k) => (pts[k][0] ? <Circle key={`p${k}`} cx={pts[k][0]!.x} cy={pts[k][0]!.y} r={3.5} fill={sr.color} stroke={C.white} strokeWidth={1.5} /> : null))}
        {showEnd &&
          series.map((sr, k) => {
            if (lastIdx[k] < 0) return null;
            const lx = m.left + plotW + 8;
            const v = sr.values[lastIdx[k]]!;
            const label = endValues ? `${short(sr.name, 14)} · ${fmtValue(v, unit)}` : short(sr.name, 12);
            return (
              <G key={`e${k}`}>
                <Line x1={lx} x2={lx + 8} y1={endYs[k]} y2={endYs[k]} stroke={sr.color} strokeWidth={1.8} strokeLinecap="round" strokeDasharray={sr.dashed ? "2 1.5" : undefined} />
                <Text x={lx + 12} y={endYs[k] + 2.5} style={{ fontSize: 7, fill: C.inkSoft, fontFamily: "Jakarta" }}>
                  {label}
                </Text>
              </G>
            );
          })}
      </Svg>
      {n === 1 && (
        <Text style={{ fontSize: 7, color: C.muted, marginTop: 4, textAlign: "center" }}>
          O histórico começou em {fmtDate(days[0])}: a linha ganha forma a cada dia de registro.
        </Text>
      )}
    </View>
  );
}

/* ───────────── Tabelas ───────────── */

function UtilBar({ value, zone, width = 70 }: { value: number; zone: Zone; width?: number }) {
  const scaleMax = 120;
  const w = Math.max(2, (Math.min(value, scaleMax) / scaleMax) * width);
  return (
    <Svg width={width} height={5}>
      <Rect x={0} y={0} width={width} height={5} rx={2.5} fill={C.brand50} />
      <Rect x={0} y={0} width={w} height={5} rx={2.5} fill={zone === "vermelha" ? "#e11d48" : zone === "amarela" ? "#f59e0b" : C.brand600} />
    </Svg>
  );
}

function AllocationTable({ data }: { data: ReportData }) {
  const cols = data.consolidated
    ? [{ w: 2.2 }, { w: 1.3 }, { w: 0.9 }, { w: 1.2 }, { w: 1 }, { w: 0.8 }, { w: 2 }]
    : [{ w: 2.6 }, { w: 1 }, { w: 1.3 }, { w: 1.1 }, { w: 0.9 }, { w: 2.2 }];
  const heads = [
    "Colaboradora",
    ...(data.consolidated ? ["Carteira"] : []),
    "Clientes",
    "Horas alocadas",
    "Utilização média",
    "Pico",
    "No fim do período",
  ];
  if (data.collaborators.length === 0) return <Text style={s.sub}>Nenhuma colaboradora no período.</Text>;
  return (
    <View>
      <View style={[s.row, { backgroundColor: C.canvas, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 10 }]} fixed>
        {heads.map((h, i) => (
          <Text key={h} style={[s.th, { flex: cols[i].w, textAlign: i === 0 || (data.consolidated && i === 1) ? "left" : i === heads.length - 1 ? "right" : "center" }]}>
            {h}
          </Text>
        ))}
      </View>
      {data.collaborators.map((c) => {
        const cells: React.ReactNode[] = [
          <View key="n" style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.color ?? "#c9c2dc" }} />
            <View>
              <Text style={{ fontSize: 8.5, fontWeight: 600 }}>{c.name}</Text>
              <Text style={{ fontSize: 7, color: C.muted }}>{c.role}</Text>
            </View>
          </View>,
          ...(data.consolidated ? [<Text key="p" style={[s.td, { color: C.inkSoft }]}>{c.portfolioName ?? "—"}</Text>] : []),
          <Text key="c" style={[s.td, { textAlign: "center", fontWeight: 600 }]}>
            {c.end ? c.end.clients : "—"}
            {c.end && c.startClients != null && c.startClients !== c.end.clients ? (
              <Text style={{ color: C.muted, fontWeight: 400 }}> (era {c.startClients})</Text>
            ) : null}
          </Text>,
          <Text key="h" style={[s.td, { textAlign: "center", color: C.inkSoft }]}>
            {c.end ? `${fmtHours(c.end.allocated)} / ${fmtHours(c.end.capacity)}` : "—"}
          </Text>,
          <Text key="a" style={[s.td, { textAlign: "center" }]}>{c.avgUtilization == null ? "—" : fmtPct(c.avgUtilization)}</Text>,
          <Text key="k" style={[s.td, { textAlign: "center", color: C.inkSoft }]}>{c.peakUtilization == null ? "—" : fmtPct(c.peakUtilization)}</Text>,
          c.end ? (
            <View key="z" style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
              <UtilBar value={c.end.utilization} zone={c.end.zone} width={56} />
              <Text style={{ fontSize: 8.5, fontWeight: 700, color: ZONE[c.end.zone].fg, width: 34, textAlign: "right" }}>{fmtPct(c.end.utilization)}</Text>
            </View>
          ) : (
            <Text key="z" style={{ fontSize: 7.5, color: C.muted, textAlign: "right" }}>
              Saiu do time
            </Text>
          ),
        ];
        return (
          <View key={c.id} style={[s.row, { alignItems: "center", paddingVertical: 6, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: C.line }]} wrap={false}>
            {cells.map((cell, i) => (
              <View key={i} style={{ flex: cols[i].w }}>
                {cell}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

function ClientsByCollaborator({ data }: { data: ReportData }) {
  if (data.clientsByCollaborator.length === 0) return <Text style={s.sub}>Nenhum cliente na carteira.</Text>;
  return (
    <View style={{ gap: 10 }}>
      {data.clientsByCollaborator.map((g) => {
        const color = data.collaborators.find((c) => c.id === g.id)?.color ?? (g.id ? "#c9c2dc" : "#f59e0b");
        return (
          <View key={g.id ?? "none"} style={[s.card, { padding: 0 }, g.id ? {} : { borderColor: "#fde68a" }]} wrap={g.clients.length > 18}>
            <View
              style={[
                s.row,
                { alignItems: "center", paddingVertical: 9, paddingHorizontal: 12, backgroundColor: g.id ? C.brand50 : "#fffbeb", borderTopLeftRadius: 12, borderTopRightRadius: 12 },
              ]}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontWeight: 700 }}>
                  {g.name}
                  {g.role ? <Text style={{ fontSize: 8, fontWeight: 400, color: C.muted }}>  ·  {g.role}</Text> : null}
                  {data.consolidated && g.portfolioName ? <Text style={{ fontSize: 8, fontWeight: 400, color: C.muted }}>  ·  {g.portfolioName}</Text> : null}
                </Text>
              </View>
              <Text style={{ fontSize: 8, color: C.inkSoft, marginRight: 10 }}>
                {plural(g.clients.length, "cliente", "clientes")} · {fmtHours(g.allocated)}
                {g.id ? ` de ${fmtHours(g.capacity)}` : "/sem"}
              </Text>
              {g.zone && (
                <Text style={{ fontSize: 8, fontWeight: 700, color: ZONE[g.zone].fg, backgroundColor: ZONE[g.zone].bg, paddingVertical: 2, paddingHorizontal: 7, borderRadius: 8 }}>
                  {fmtPct(g.utilization)}
                </Text>
              )}
            </View>
            {g.clients.length === 0 ? (
              <Text style={{ fontSize: 8, color: C.muted, paddingVertical: 8, paddingHorizontal: 12 }}>Nenhum cliente atribuído.</Text>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 6, paddingVertical: 4 }}>
                {g.clients.map((cl, i) => (
                  <View key={`${cl.name}-${i}`} style={{ width: "33.33%", flexDirection: "row", alignItems: "center", paddingVertical: 4, paddingHorizontal: 6 }} wrap={false}>
                    <Text style={{ flex: 1, fontSize: 8.5 }}>{short(cl.name, 34)}</Text>
                    <Text
                      style={{
                        fontSize: 6.5,
                        fontWeight: 700,
                        color: cl.clusterColor,
                        backgroundColor: `${cl.clusterColor}1a`,
                        paddingVertical: 1.5,
                        paddingHorizontal: 5,
                        borderRadius: 6,
                        marginRight: 6,
                      }}
                    >
                      {cl.cluster}
                    </Text>
                    <Text style={{ fontSize: 8, color: C.inkSoft, width: 24, textAlign: "right" }}>{fmtHours(cl.hours)}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

function Footer({ data }: { data: ReportData }) {
  return (
    <View style={s.footer} fixed>
      <Text>Jovens Gênios · Gestão de CS · {data.scopeLabel}</Text>
      <Text>Uso interno</Text>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

/* ───────────── Utilidades ───────────── */

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function short(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
