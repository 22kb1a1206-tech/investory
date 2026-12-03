import type { Role } from "@/lib/rbac";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role | string;
      organizationId: string;
      organizationName: string;
      platformRole?: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    role: string;
    organizationId: string;
    organizationName: string;
    platformRole?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: string;
    organizationId?: string;
    organizationName?: string;
    platformRole?: string | null;
  }
}
