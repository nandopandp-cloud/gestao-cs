"use client";

import { useEffect, useRef, useState } from "react";

/** Separa "1.234,5h" em prefixo, número e sufixo (formato pt-BR). */
function parse(text: string) {
  const m = /^(\D*?)(-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:,\d+)?)([\s\S]*)$/.exec(text);
  if (!m) return null;
  const [, prefix, num, suffix] = m;
  const decimals = num.includes(",") ? num.split(",")[1].length : 0;
  const value = Number(num.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(value) ? { prefix, value, suffix, decimals } : null;
}

const ease = (t: number) => 1 - Math.pow(1 - t, 4);

/**
 * Número que "conta" até o valor ao aparecer e a cada mudança.
 * Mantém o mesmo formato do texto recebido (casas decimais, sufixos como h ou %).
 */
export function AnimatedNumber({ value, duration = 900 }: { value: string | number; duration?: number }) {
  const text = String(value);
  const parsed = parse(text);
  const target = parsed?.value ?? 0;
  const [shown, setShown] = useState<number | null>(null);
  const from = useRef(0);
  const raf = useRef(0);

  useEffect(() => {
    if (!parsed) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = performance.now();
    const origin = from.current;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const v = origin + (target - origin) * ease(t);
      setShown(v);
      if (t < 1) raf.current = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf.current);
      from.current = target;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration]);

  if (!parsed) return <>{text}</>;
  const v = shown ?? 0;
  const formatted = v.toLocaleString("pt-BR", { minimumFractionDigits: parsed.decimals, maximumFractionDigits: parsed.decimals });
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {parsed.prefix}
        {formatted}
        {parsed.suffix}
      </span>
    </>
  );
}
