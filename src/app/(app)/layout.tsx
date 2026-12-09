import { signOut } from "@/auth";
import { Sidebar } from "@/components/client/sidebar";
import { ToastProvider } from "@/components/client/toast";
import { getSnapshot } from "@/lib/data";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { team } = await getSnapshot();

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <ToastProvider>
      <Sidebar
        user={{ name: user.name, email: user.email, image: user.image }}
        overloaded={team.zoneCounts.vermelha}
        unassigned={team.unassignedCount}
        signOutAction={signOutAction}
      />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </ToastProvider>
  );
}
