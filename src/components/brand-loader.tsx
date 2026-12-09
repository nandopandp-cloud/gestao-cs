import clsx from "clsx";
import Image from "next/image";

/**
 * Loading da marca: o mascote dentro de um anel que gira em gradiente,
 * com quatro barrinhas que sobem como o gráfico de crescimento.
 */
export function BrandLoader({
  label = "Carregando",
  size = "md",
  tone = "light",
  className,
}: {
  label?: string;
  size?: "sm" | "md" | "lg";
  /** "light": sobre fundo claro; "dark": sobre o roxo da marca. */
  tone?: "light" | "dark";
  className?: string;
}) {
  const box = size === "lg" ? 88 : size === "sm" ? 48 : 68;
  const icon = Math.round(box * 0.6);
  const r = box / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <div role="status" aria-live="polite" className={clsx("flex flex-col items-center gap-3", className)}>
      <div className="relative grid place-items-center" style={{ width: box, height: box }}>
        <span
          aria-hidden
          className={clsx("absolute inset-1 animate-pulse rounded-full blur-xl", tone === "dark" ? "bg-brand-400/40" : "bg-brand-300/45")}
        />
        <svg aria-hidden width={box} height={box} viewBox={`0 0 ${box} ${box}`} className="absolute inset-0 animate-spin-slow">
          <defs>
            <linearGradient id={`bl-${box}-${tone}`} x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor={tone === "dark" ? "#ffffff" : "#7444cc"} />
              <stop offset="1" stopColor={tone === "dark" ? "#c5a9f2" : "#c5a9f2"} stopOpacity="0.15" />
            </linearGradient>
          </defs>
          <circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke={tone === "dark" ? "rgb(255 255 255 / 0.12)" : "#ece4ff"} strokeWidth="3" />
          <circle
            cx={box / 2}
            cy={box / 2}
            r={r}
            fill="none"
            stroke={`url(#bl-${box}-${tone})`}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${c * 0.32} ${c}`}
          />
        </svg>
        <Image
          src="/icon-jg.png"
          alt=""
          width={icon}
          height={icon}
          priority
          unoptimized
          className="relative animate-float rounded-[28%] shadow-lg shadow-brand-900/20 [animation-duration:2.4s]"
          style={{ width: icon, height: icon }}
        />
      </div>

      <div aria-hidden className="flex h-4 items-end gap-[3px]">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={clsx("w-[5px] origin-bottom rounded-full", tone === "dark" ? "bg-white/80" : "bg-gradient-to-t from-brand-600 to-brand-400")}
            style={{ height: `${55 + i * 15}%`, animation: `eq 1s ${i * 0.12}s ease-in-out infinite` }}
          />
        ))}
      </div>

      <p className={clsx("font-semibold", size === "lg" ? "text-base" : "text-sm", tone === "dark" ? "text-white/90" : "text-ink-soft")}>
        {label}
        <span className="inline-flex w-4">
          <Dots />
        </span>
      </p>
    </div>
  );
}

function Dots() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <span key={i} className="animate-pulse" style={{ animationDelay: `${i * 0.2}s` }}>
          .
        </span>
      ))}
    </>
  );
}

/**
 * Loading da plataforma: cobre a tela com um véu desfocado e centraliza o
 * loading da marca. É o mesmo em toda espera longa (troca de página,
 * primeira abertura e login com Google).
 */
export function LoadingOverlay({ label, delay = 0.12 }: { label: string; delay?: number }) {
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-[#f6f4fb]/75 backdrop-blur-md lg:pl-[var(--sidebar-w,0px)]"
      style={{ animation: `fade-in 0.3s ease-out ${delay}s both` }}
    >
      <div aria-hidden className="pointer-events-none absolute size-[420px] max-w-[90vw] rounded-full bg-brand-200/45 blur-3xl" />
      <BrandLoader label={label} size="lg" className="relative" />
    </div>
  );
}
