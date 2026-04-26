import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { syncUserNode } from "@/lib/db";
import { runQuery } from "@/lib/neo4j";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "placeholder_id",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "placeholder_secret",
    }),
    CredentialsProvider({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "you@example.com" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const rows = await runQuery<{ id: string; name: string; email: string }>(
          `MATCH (u:User {email: $email})
           RETURN u.id AS id, u.name AS name, u.email AS email`,
          { email: credentials.email }
        );

        const user = rows[0];

        if (!user) {
          // Auto-create for dev — swap for bcrypt in production
          const userId = `user-${credentials.email.split("@")[0]}`;
          await syncUserNode(userId, {
            name: credentials.email.split("@")[0],
            email: credentials.email,
          });
          return { id: userId, name: credentials.email.split("@")[0], email: credentials.email };
        }

        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      if (user.id) {
        await syncUserNode(user.id, { name: user.name, email: user.email });
      }
      return true;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        (session.user as any).id = token.sub;
        (session.user as any).role = token.role ?? "user";
      }
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        try {
          const rows = await runQuery<{ role: string }>(
            `MATCH (u:User {id: $userId}) RETURN coalesce(u.role, 'user') AS role`,
            { userId: user.id }
          );
          token.role = rows[0]?.role ?? "user";
        } catch {
          token.role = "user";
        }
      }
      return token;
    },
  },
  pages: { signIn: "/auth/signin" },
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET ?? (() => {
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXTAUTH_SECRET environment variable is required in production");
  }
  return "dev-secret-change-in-production";
})(),
};
