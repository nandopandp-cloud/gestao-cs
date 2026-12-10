import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { resolveAccess } from "@/lib/access";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      authorization: {
        params: {
          prompt: "select_account",
          // Sugere ao Google mostrar apenas contas do domínio da empresa.
          // A trava real é o callback signIn abaixo (administradores + e-mails vinculados às carteiras).
          hd: "jovensgenios.com",
        },
      },
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 12, // 12 horas
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return false;
      if (!profile?.email_verified) return false;
      return (await resolveAccess(profile.email)) !== null;
    },
  },
});
