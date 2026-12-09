"use client";

import clsx from "clsx";
import { CheckCircle2, XCircle } from "lucide-react";
import { createContext, use, useCallback, useState, type ReactNode } from "react";
import type { ActionResult } from "@/app/actions";

type Toast = { id: number; kind: "success" | "error"; text: string };
type Notify = (kind: Toast["kind"], text: string) => void;

const ToastContext = createContext<Notify | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback<Notify>((kind, text) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 7000 : 4000);
  }, []);

  return (
    <ToastContext value={notify}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 z-[100] flex flex-col gap-2 sm:left-auto sm:w-[380px] lg:bottom-4" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={clsx(
              "pointer-events-auto flex animate-fade-up items-start gap-3 rounded-xl border bg-white px-4 py-3 text-sm shadow-lg shadow-brand-950/10",
              t.kind === "success" ? "border-emerald-200" : "border-rose-200",
            )}
          >
            {t.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
            )}
            <p className="whitespace-pre-line text-ink">{t.text}</p>
          </div>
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
