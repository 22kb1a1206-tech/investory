import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { dbConnect } from "@/server/db";
import { Membership, Organization, User } from "@/server/models";
import { writeAudit } from "@/server/audit";
import { clientKey, rateLimit } from "@/server/redis";

class LoginRejected extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 8, updateAge: 60 * 60 },
  pages: { signIn: "/signin" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "").toLowerCase().trim();
        const password = String(credentials?.password ?? "");
        if (!email || !password) throw new LoginRejected("invalid");
        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
        const limited = await rateLimit(`login:${clientKey(ip, email)}`, 8, 15 * 60);
        if (!limited.ok) {
          throw new LoginRejected(limited.degraded ? "service_unavailable" : "rate_limited");
        }
        try {
          await dbConnect();
        } catch (err) {
          console.error("[auth] database connection failed:", err);
          throw new LoginRejected("db_unavailable");
        }
        const user = await User.findOne({ email });
        if (!user) throw new LoginRejected("invalid");
        if (user.lockedUntil && user.lockedUntil > new Date()) throw new LoginRejected("locked");
        const matches = await bcrypt.compare(password, user.passwordHash);
        if (!matches) {
          user.failedLoginAttempts += 1;
          if (user.failedLoginAttempts >= 8) {
            user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
            user.failedLoginAttempts = 0;
          }
          await user.save();
          throw new LoginRejected("invalid");
        }
        if (!user.emailVerified) throw new LoginRejected("unverified");
        const membership = await Membership.findOne({
          userId: user._id,
          organizationId: user.activeOrganizationId,
          status: "active",
        });
        const fallback = membership ?? (await Membership.findOne({ userId: user._id, status: "active" }));
        if (!fallback && user.platformRole !== "super_admin") throw new LoginRejected("no_organization");
        const organization = await Organization.findById(fallback?.organizationId ?? user.activeOrganizationId);
        if (!organization) throw new LoginRejected("no_organization");
        user.failedLoginAttempts = 0;
        user.lockedUntil = null;
        user.activeOrganizationId = organization._id;
        await user.save();
        await writeAudit({
          organizationId: String(organization._id),
          userId: String(user._id),
          userEmail: user.email,
          action: "login",
          entity: "session",
          ip,
        });
        return {
          id: String(user._id),
          email: user.email,
          name: user.name,
          role: fallback?.role ?? "super_admin",
          organizationId: String(organization._id),
          organizationName: organization.name,
          platformRole: user.platformRole,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
        token.organizationId = user.organizationId;
        token.organizationName = user.organizationName;
        token.platformRole = user.platformRole;
        token.email = user.email;
        token.name = user.name;
      }
      if (trigger === "update" && session && typeof (session as { name?: string }).name === "string") {
        token.name = (session as { name: string }).name;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid ?? "";
      session.user.role = token.role ?? "viewer";
      session.user.organizationId = token.organizationId ?? "";
      session.user.organizationName = token.organizationName ?? "";
      session.user.platformRole = token.platformRole;
      return session;
    },
  },
  events: {
    async signOut(message) {
      const token = "token" in message ? message.token : undefined;
      if (!token?.uid) return;
      await writeAudit({
        organizationId: token.organizationId,
        userId: token.uid,
        userEmail: token.email ?? "",
        action: "logout",
        entity: "session",
      });
    },
  },
});
