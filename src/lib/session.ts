import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isAllowedEmail } from "@/lib/allowlist";

export type CurrentUser = {
  email: string;
  name: string;
  firstName: string;
  image: string | null;
};

/** Lê a sessão e garante que pertence a uma gestora autorizada. Redireciona para /login caso contrário. */
export async function requireUser(): Promise<CurrentUser> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email || !isAllowedEmail(email)) {
    redirect("/login");
  }
  const name = session?.user?.name?.trim() || email.split("@")[0];
  return {
    email,
    name,
    firstName: name.split(" ")[0],
    image: session?.user?.image ?? null,
  };
}
