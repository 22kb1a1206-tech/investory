export const ROLES = [
  "super_admin",
  "admin",
  "manager",
  "staff",
  "viewer",
] as const;

export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "products:read",
  "products:write",
  "products:delete",
  "categories:write",
  "suppliers:read",
  "suppliers:write",
  "stock:read",
  "stock:operate",
  "stock:adjust",
  "stock:override_expired",
  "purchases:read",
  "purchases:write",
  "sales:read",
  "sales:write",
  "reports:read",
  "reports:export",
  "users:read",
  "users:write",
  "roles:assign_admin",
  "webhooks:manage",
  "audit:read",
  "settings:write",
  "notifications:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: Role[] = ["super_admin", "admin", "manager", "staff", "viewer"];
const OPERATORS: Role[] = ["super_admin", "admin", "manager", "staff"];
const MANAGERS: Role[] = ["super_admin", "admin", "manager"];
const ADMINS: Role[] = ["super_admin", "admin"];

const MATRIX: Record<Permission, Role[]> = {
  "products:read": ALL,
  "products:write": MANAGERS,
  "products:delete": ADMINS,
  "categories:write": MANAGERS,
  "suppliers:read": ALL,
  "suppliers:write": ADMINS,
  "stock:read": ALL,
  "stock:operate": OPERATORS,
  "stock:adjust": MANAGERS,
  "stock:override_expired": ADMINS,
  "purchases:read": [...MANAGERS, "viewer"],
  "purchases:write": MANAGERS,
  "sales:read": ALL,
  "sales:write": OPERATORS,
  "reports:read": [...MANAGERS, "viewer"],
  "reports:export": MANAGERS,
  "users:read": ADMINS,
  "users:write": ADMINS,
  "roles:assign_admin": ["super_admin"],
  "webhooks:manage": ADMINS,
  "audit:read": ADMINS,
  "settings:write": ADMINS,
  "notifications:read": ALL,
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function hasPermission(
  role: string | undefined,
  permission: Permission,
  platformRole?: string | null,
) {
  if (platformRole === "super_admin") return true;
  if (!role || !isRole(role)) return false;
  return MATRIX[permission].includes(role);
}

export function assertRoleAssignable(actorRole: string, nextRole: Role, platformRole?: string | null) {
  if (nextRole === "super_admin" && platformRole !== "super_admin") {
    throw new Error("Only a super admin can assign the super admin role");
  }
  if (nextRole === "admin" && actorRole !== "super_admin" && actorRole !== "admin" && platformRole !== "super_admin") {
    throw new Error("You cannot assign this role");
  }
}
