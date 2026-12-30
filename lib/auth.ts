import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { upstream } from "./api";
import type { Role } from "./types";
export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 2 * 60 * 60 },
  pages: { signIn: "/login" },
  secret: process.env.NEXTAUTH_SECRET,
  providers: [CredentialsProvider({ name: "Campus account", credentials: { username: { label: "Username", type: "text" }, password: { label: "Password", type: "password" } },
    async authorize(credentials) {
      if (!credentials?.username || !credentials.password) return null;
      try {
        const { accessToken, user } = await upstream<{ accessToken: string; user: { id?: string; user_id?: string; name: string; role: string } }>("/auth/login", { method: "POST", body: JSON.stringify(credentials), cache: "no-store" });
        const role = user.role.toLowerCase();
        if (!accessToken || (role !== "student" && role !== "staff")) return null;
        return { id: user.id || user.user_id || credentials.username, name: user.name, role: role as Role, accessToken };
      } catch { return null; }
    } })],
  callbacks: {
    jwt({ token, user }) { if (user) { token.role = user.role; token.accessToken = user.accessToken; } return token; },
    session({ session, token }) { if (session.user) { session.user.role = token.role as Role; session.user.id = token.sub || ""; } return session; }
  }
};
