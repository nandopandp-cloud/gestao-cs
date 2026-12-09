"use client";

import clsx from "clsx";
import { CheckCircle2, XCircle } from "lucide-react";
import { createContext, use, useCallback, useState, type ReactNode } from "react";
import type { ActionResult } from "@/app/actions";

type Toast = { id: number; kind: "success" | "error"; text: string; ms: number; leaving?: boolean };
type Notify = (kind: Toast["kind"], text: string) => void;

const ToastContext = createContext<Notify | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => {
    // Marca como "saindo" para animar a saída e só então remove.
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x)));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 220);
  }, []);

  const notify = useCallback<Notify>(
    (kind, text) => {
      const id = Date.now() + Math.random();
      const ms = kind === "error" ? 7000 : 4000;
      setToasts((t) => [...t.slice(-3), { id, kind, text, ms }]);
      setTimeout(() => dismiss(id), ms);
    },
    [dismiss],
  );

  return (
    <ToastContext value={notify}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 z-[100] flex flex-col gap-2 sm:left-auto sm:w-[380px] lg:bottom-4" aria-live="polite">
        {toasts.map((t) => (
          <button
            type="button"
            key={t.id}
            onClick={() => dismiss(t.id)}
            title="Fechar"
            className={clsx(
              "pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border bg-white px-4 py-3 text-left text-sm shadow-lg shadow-brand-950/10",
              t.kind === "success" ? "border-emerald-200" : "border-rose-200",
            )}
            style={{
              animation: t.leaving
                ? "toast-out 0.22s ease-in both"
                : "toast-in 0.45s cubic-bezier(0.34,1.4,0.64,1) both",
            }}
          >
            <span className="shrink-0" style={{ animation: "pop 0.5s cubic-bezier(0.34,1.56,0.64,1) 0.12s both" }}>
              {t.kind === "success" ? (
                <CheckCircle2 className="mt-0.5 size-4 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 size-4 text-rose-600" />
              )}
            </span>
            <p className="whitespace-pre-line text-ink">{t.text}</p>
            {/* Tempo restante até o aviso sumir. */}
            <span
              aria-hidden
              className={clsx("absolute bottom-0 left-0 h-0.5 w-full origin-left", t.kind === "success" ? "bg-emerald-400/70" : "bg-rose-400/70")}
              style={{ animation: `toast-timer ${t.ms}ms linear both` }}
            />
          </button>
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const notify = use(ToastContext);
  if (!notify) throw new Error("useToast precisa estar dentro de ToastProvider");
  return {
    notify,
    /** Mostra o resultado de uma Server Action e devolve se deu certo. */
    result(r: ActionResult): boolean {
      if (r.ok) {
        if (r.message) notify("success", r.message);
        return true;
      }
      notify("error", r.error);
      return false;
    },
  };
}
