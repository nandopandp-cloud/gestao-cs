import { ViewTransition } from "react";

/**
 * O template é recriado a cada troca de página: a página antiga sai com um
 * fade rápido, a nova entra subindo de leve e seus blocos aparecem em cascata.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div className="stagger">{children}</div>
    </ViewTransition>
  );
}
