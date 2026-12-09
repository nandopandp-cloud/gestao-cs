"use client";

import { preload, useFormStatus } from "react-dom";
import { LoadingOverlay } from "@/components/brand-loader";

/** Botão "Entrar com Google": enquanto redireciona, cobre a tela com o loading da marca. */
export function GoogleButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  // Baixa o mascote antes do clique, para o loading aparecer completo.
  preload("/icon-jg.png", { as: "image" });
  return (
    <>
      <button
        type="submit"
        disabled={pending}
        className="group flex h-14 w-full items-center justify-center gap-3 rounded-2xl border border-[#e6e1f2] bg-white text-[17px] font-semibold text-ink shadow-[0_8px_24px_-10px_rgba(37,22,70,0.25)] transition duration-300 ease-out hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-[0_14px_30px_-12px_rgba(116,68,204,0.4)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:translate-y-0 active:scale-[0.99] disabled:cursor-wait lg:h-16 lg:text-lg"
      >
        {children}
      </button>
      {pending && <LoadingOverlay label="Conectando com o Google" delay={0} />}
    </>
  );
}
