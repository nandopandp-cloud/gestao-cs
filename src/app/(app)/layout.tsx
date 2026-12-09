import { FolderLock } from "lucide-react";
import { signOut } from "@/auth";
import { cookies } from "next/headers";
import { AppFrame } from "@/components/client/sidebar";
import { ToastProvider } from "@/components/client/toast";
import { getSnapshot } from "@/lib/data";
import { toScopeInfo } from "@/lib/session";
import { SIDEBAR_COOKIE } from "@/lib/ui-prefs";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ team, scope }, jar] = await Promise.all([getSnapshot(), cookies()]);
  const { user } = scope;
  const withoutPortfolio = !scope.isAdmin && scope.portfolioId == null;

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <ToastProvider>
      <AppFrame
        initialCollapsed={jar.get(SIDEBAR_COOKIE)?.value === "recolhido"}
        mainClassName="relative isolate"
        sidebar={{
          user: { name: user.name, email: user.email, image: user.image, role: user.role },
          scope: toScopeInfo(scope),
          overloaded: team.zoneCounts.vermelha,
          unassigned: team.unassignedCount,
          signOutAction,
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 right-0 -z-10 h-[460px] w-full max-w-[760px] bg-[radial-gradient(ellipse_at_top_right,var(--color-brand-100)_0%,rgb(236_228_255/0.45)_35%,transparent_70%)]"
        />
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          {withoutPortfolio ? (
            <div className="card mx-auto mt-10 flex max-w-lg flex-col items-center px-8 py-14 text-center">
              <div className="mb-4 rounded-2xl bg-brand-50 p-4 text-brand-500">
                <FolderLock className="size-7" />
              </div>
              <h1 className="text-xl font-extrabold">Nenhuma carteira vinculada</h1>
              <p className="mt-2 text-sm text-muted">
                Sua conta ({user.email}) ainda não está vinculada a uma carteira. Peça ao administrador para cadastrar seu e-mail como
                gestora em Configurações → Carteiras.
              </p>
            </div>
          ) : (
            children
          )}
        </div>
      </AppFrame>
    </ToastProvider>
  );
}
