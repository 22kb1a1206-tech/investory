import bcrypt from "bcryptjs";
import { assertRoleAssignable, isRole } from "@/lib/rbac";
import type { Actor } from "@/server/actor";
import { writeAudit } from "@/server/audit";
import { Membership, NotificationPreference, Organization, User } from "@/server/models";
import { publishEvent } from "@/server/webhooks";

export async function listMembers(actor: Actor) {
  const memberships = await Membership.find({ organizationId: actor.organizationId }).lean();
  const users = await User.find({ _id: { $in: memberships.map((membership) => membership.userId) } }).lean();
  const byId = new Map(users.map((user) => [String(user._id), user]));
  return memberships.map((membership) => {
    const user = byId.get(String(membership.userId));
    return {
      id: String(membership.userId),
      membershipId: String(membership._id),
      name: user?.name ?? "",
      email: user?.email ?? "",
      role: membership.role,
      status: membership.status,
      emailVerified: Boolean(user?.emailVerified),
    };
  });
}

export async function addMember(actor: Actor, input: { name: string; email: string; password?: string; role: string }) {
  if (!isRole(input.role)) throw new Error("Unknown role");
  assertRoleAssignable(actor.role, input.role, actor.platformRole);
  const email = input.email.toLowerCase();
  let user = await User.findOne({ email });
  if (!user) {
    if (!input.password) throw new Error("A password is required for a new user");
    user = await User.create({
      name: input.name,
      email,
      passwordHash: await bcrypt.hash(input.password, 12),
      emailVerified: new Date(),
      activeOrganizationId: actor.organizationId,
    });
  }
  const existing = await Membership.findOne({ userId: user._id, organizationId: actor.organizationId });
  if (existing) throw new Error("This user is already in the organization");
  await Membership.create({ userId: user._id, organizationId: actor.organizationId, role: input.role });
  if (!user.activeOrganizationId) {
    user.activeOrganizationId = actor.organizationId as unknown as typeof user.activeOrganizationId;
    await user.save();
  }
  await writeAudit({
    organizationId: actor.organizationId,
    userId: actor.userId,
    userEmail: actor.email,
    action: "user.created",
    entity: "membership",
    entityId: String(user._id),
    changes: { role: input.role, email },
    ip: actor.ip,
  });
  await publishEvent(actor.organizationId, "user.created", { userId: String(user._id), role: input.role });
  return { id: String(user._id) };
}

export async function changeRole(actor: Actor, userId: string, role: string) {
  if (!isRole(role)) throw new Error("Unknown role");
  assertRoleAssignable(actor.role, role, actor.platformRole);
  const membership = await Membership.findOne({ userId, organizationId: actor.organizationId });
  if (!membership) throw new Error("User not found");
  const previous = membership.role;
  membership.role = role;
  await membership.save();
  await writeAudit({
    organizationId: actor.organizationId,
    userId: actor.userId,
    userEmail: actor.email,
    action: "role.changed",
    entity: "membership",
    entityId: userId,
    changes: { previous, next: role },
    ip: actor.ip,
  });
  return membership;
}

export async function updateProfile(actor: Actor, name: string) {
  await User.updateOne({ _id: actor.userId }, { name });
  return { ok: true };
}

export async function changePassword(actor: Actor, currentPassword: string, newPassword: string) {
  const user = await User.findById(actor.userId);
  if (!user) throw new Error("User not found");
  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) throw new Error("Current password is incorrect");
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  await writeAudit({
    organizationId: actor.organizationId,
    userId: actor.userId,
    userEmail: actor.email,
    action: "password.changed",
    entity: "user",
    entityId: actor.userId,
    ip: actor.ip,
  });
  return { ok: true };
}

export async function updateOrganization(actor: Actor, input: {
  name: string;
  timezone: string;
  currency: string;
  allowNegativeStock: boolean;
  expiredStockPolicy: "block" | "admin_override";
}) {
  try {
    Intl.DateTimeFormat("en-CA", { timeZone: input.timezone }).format(new Date());
  } catch {
    throw new Error("Unknown timezone");
  }
  const organization = await Organization.findByIdAndUpdate(actor.organizationId, input, { new: true });
  if (!organization) throw new Error("Organization not found");
  await writeAudit({
    organizationId: actor.organizationId,
    userId: actor.userId,
    userEmail: actor.email,
    action: "organization.updated",
    entity: "organization",
    entityId: actor.organizationId,
    changes: input,
    ip: actor.ip,
  });
  return organization;
}

export async function preferencesFor(actor: Actor) {
  return (
    (await NotificationPreference.findOne({ organizationId: actor.organizationId, userId: actor.userId }).lean()) ?? {
      emailLowStock: true,
      emailOutOfStock: true,
      emailExpiring: true,
      emailExpired: true,
      emailPurchase: true,
      emailStockReceived: true,
      inApp: true,
    }
  );
}

export async function savePreferences(actor: Actor, input: Record<string, boolean>) {
  return NotificationPreference.findOneAndUpdate(
    { organizationId: actor.organizationId, userId: actor.userId },
    { ...input, organizationId: actor.organizationId, userId: actor.userId },
    { upsert: true, new: true },
  );
}
