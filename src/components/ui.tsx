import clsx from "clsx";
import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Flame } from "lucide-react";
import { fmtPct, type Settings, type Zone, ZONE_META } from "@/lib/capacity";
import { AnimatedNumber } from "@/components/client/animated-number";

export const ZONE_STYLES: Record<Zone, { text: string; bg: string; bar: string; ring: string; border: string; dot: string }> = {
  verde: {
    text: "text-emerald-700",
    bg: "bg-emerald-50",
    bar: "bg-emerald-500",
    ring: "ring-emerald-200",
    border: "border-emerald-200",
    dot: "bg-emerald-500",
  },
  amarela: {
    text: "text-amber-700",
    bg: "bg-amber-50",
    bar: "bg-amber-400",
    ring: "ring-amber-200",
    border: "border-amber-200",
    dot: "bg-amber-400",
  },
  vermelha: {
    text: "text-rose-700",
    bg: "bg-rose-50",
    bar: "bg-rose-500",
    ring: "ring-rose-200",
    border: "border-rose-300",
    dot: "bg-rose-500",
  },
};

export function ZoneIcon({ zone, className }: { zone: Zone; className?: string }) {
  const Icon = zone === "verde" ? CheckCircle2 : zone === "amarela" ? AlertTriangle : Flame;
  return <Icon className={clsx("size-3.5", className)} aria-hidden />;
}

export function ZoneBadge({ zone, size = "sm", quiet }: { zone: Zone; size?: "sm" | "md"; /** sem animação de pulso */ quiet?: boolean }) {
  const s = ZONE_STYLES[zone];
  return (
    <span
      className={clsx(
        "chip ring-1 ring-inset",
        s.bg,
        s.text,
        s.ring,
        size === "md" && "px-3 py-1 text-sm",
        zone === "vermelha" && !quiet && "animate-pulse-ring",
      )}
    >
      <ZoneIcon zone={zone} />
      {ZONE_META[zone].label}
    </span>
  );
}

/** Barra de utilização com marcadores dos limites da Zona Verde e Amarela. */
export function UtilBar({
  utilization,
  zone,
  settings,
  className,
  showMarkers = true,
  preview,
  tone = "zone",
}: {
  utilization: number;
  zone: Zone;
  settings: Pick<Settings, "greenMax" | "yellowMax">;
  className?: string;
  showMarkers?: boolean;
  /** Utilização projetada (ex.: ao arrastar um cliente). */
  preview?: { utilization: number; zone: Zone } | null;
  /** "brand": barra na cor da marca (a zona fica no percentual ao lado). */
  tone?: "zone" | "brand";
}) {
  const scaleMax = Math.max(120, settings.yellowMax + 15);
  const pct = (v: number) => `${Math.min(100, (Math.max(0, Number.isFinite(v) ? v : scaleMax) / scaleMax) * 100)}%`;
  return (
    <div className={clsx("relative h-2.5 rounded-full bg-brand-50", className)}>
      {preview && (
        <div
          className={clsx("absolute inset-y-0 left-0 rounded-full opacity-35 transition-all", ZONE_STYLES[preview.zone].bar)}
          style={{ width: pct(preview.utilization) }}
        />
      )}
      <div
        className={clsx(
          "bar-grow absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-500",
          tone === "brand" ? "bg-gradient-to-r from-brand-500 to-brand-600" : ZONE_STYLES[zone].bar,
        )}
        style={{ width: pct(utilization) }}
      />
      {showMarkers && (
        <>
          <span
            className={clsx("absolute -inset-y-1 w-px", tone === "brand" ? "bg-ink/15" : "bg-emerald-600/40")}
            style={{ left: pct(settings.greenMax) }}
            title={`Limite Zona Verde (${settings.greenMax}%)`}
          />
          <span
            className={clsx("absolute -inset-y-1 w-px", tone === "brand" ? "bg-ink/45" : "bg-rose-600/50")}
            style={{ left: pct(settings.yellowMax) }}
            title={`Limite Zona Amarela (${settings.yellowMax}%)`}
          />
        </>
      )}
    </div>
  );
}

export function UtilPct({ utilization, zone, className }: { utilization: number; zone: Zone; className?: string }) {
  return <span className={clsx("font-extrabold tabular-nums", ZONE_STYLES[zone].text, className)}>{fmtPct(utilization)}</span>;
}

const AVATAR_COLORS = [
  "bg-brand-100 text-brand-700",
  "bg-sky-100 text-sky-700",
  "bg-pink-100 text-pink-700",
  "bg-teal-100 text-teal-700",
  "bg-orange-100 text-orange-700",
  "bg-indigo-100 text-indigo-700",
  "bg-lime-100 text-lime-800",
];

export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  /** Foto da colaboradora; sem foto, mostra as iniciais. */
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const sizing = clsx(
    size === "sm" && "size-7 text-[11px]",
    size === "md" && "size-10 text-sm",
    size === "lg" && "size-14 text-lg",
    size === "xl" && "size-20 text-2xl",
  );
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={clsx("shrink-0 rounded-full object-cover ring-2 ring-white", sizing, className)} />;
  }
  return (
    <span
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold",
        AVATAR_COLORS[h % AVATAR_COLORS.length],
        sizing,
        className,
      )}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function ClusterBadge({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span
      className={clsx("chip", className)}
      style={{ backgroundColor: `${color}1a`, color, boxShadow: `inset 0 0 0 1px ${color}33` }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
      {name}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[11px] font-bold tracking-[0.12em] text-brand-500 uppercase sm:text-xs sm:tracking-[0.18em]">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {/* No celular, as ações dividem a largura igualmente. */}
      {actions && <div className="grid auto-cols-fr grid-flow-col gap-2 sm:flex sm:flex-wrap">{actions}</div>}
    </header>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "brand" | Zone;
}) {
  return (
    <div
      className={clsx(
        "card relative overflow-hidden p-5",
        tone === "brand" && "border-brand-700 bg-brand-900 text-white",
        tone === "vermelha" && "border-rose-200 bg-rose-50/60",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={clsx("text-xs font-bold tracking-wide uppercase", tone === "brand" ? "text-brand-300" : "text-muted")}>
          {label}
        </p>
        {icon && (
          <span
            className={clsx(
              "rounded-lg p-1.5",
              tone === "brand" ? "bg-white/10 text-brand-200" : "bg-brand-50 text-brand-600",
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="mt-3 text-3xl font-extrabold tracking-tight tabular-nums">{value}</div>
      {hint && <div className={clsx("mt-1.5 text-xs", tone === "brand" ? "text-brand-200" : "text-muted")}>{hint}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 rounded-2xl bg-brand-50 p-4 text-brand-500">{icon}</div>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SectionTitle({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-extrabold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

/** Cabeçalho de card com ícone de traço fino, título e descrição curta. */
export function PanelHeader({
  icon,
  title,
  description,
  actions,
  className,
}: {
  icon: ReactNode;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex items-start justify-between gap-4", className)}>
      <div className="flex min-w-0 items-start gap-3 sm:gap-3.5">
        <span className="mt-0.5 text-brand-600 [&>svg]:size-5 [&>svg]:stroke-[1.6] sm:[&>svg]:size-6">{icon}</span>
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-ink sm:text-lg">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {actions}
    </div>
  );
}

/** Card de indicador do Painel e dos Relatórios. */
export function KpiCard({
  icon,
  label,
  value,
  unit,
  hint,
  highlight,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={clsx(
        "min-w-0 rounded-2xl border p-4 sm:p-5",
        highlight ? "border-brand-200 bg-gradient-to-br from-brand-50 to-brand-100/70 shadow-sm shadow-brand-200/40" : "card",
      )}
    >
      <span className="text-brand-600 [&>svg]:size-5 [&>svg]:stroke-[1.6] sm:[&>svg]:size-6">{icon}</span>
      <p className="mt-2 text-xs font-medium text-ink-soft sm:mt-3 sm:text-sm">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-ink tabular-nums sm:mt-1.5 sm:text-3xl">
        {typeof value === "string" || typeof value === "number" ? <AnimatedNumber value={value} /> : value}
        {unit && <span className={clsx("text-base text-ink-soft sm:text-xl", unit.startsWith("/") ? "font-medium" : "ml-1 font-bold sm:ml-1.5")}>{unit}</span>}
      </p>
      {hint && <div className="mt-1 text-xs text-muted sm:mt-1.5 sm:text-sm">{hint}</div>}
    </div>
  );
}
