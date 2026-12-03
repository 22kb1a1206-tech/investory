import bcrypt from "bcryptjs";
import { slugify } from "@/lib/utils";
import { randomToken, sha256 } from "@/lib/crypto";
import { appUrl, sendEmail } from "@/server/email";
import { dbConnect } from "@/server/db";
import { Membership, Organization, User, VerificationToken } from "@/server/models";
import { writeAudit } from "@/server/audit";
import { publishEvent } from "@/server/webhooks";

const VERIFY_HOURS = 24;
const RESET_MINUTES = 30;

export async function signupAccount(input: {
  name: string;
  email: string;
  password: string;
  organizationName: string;
  ip?: string;
}) {
  await dbConnect();
  const email = input.email.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) throw new Error("An account with this email already exists");
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({ name: input.name, email, passwordHash });
  const base = slugify(input.organizationName) || "organization";
  let slug = base;
  let suffix = 1;
  while (await Organization.findOne({ slug })) {
    slug = `${base}-${suffix++}`;
  }
  const organization = await Organization.create({ name: input.organizationName, slug });
  await Membership.create({
    userId: user._id,
    organizationId: organization._id,
    role: "admin",
  });
  user.activeOrganizationId = organization._id;
  await user.save();
  const token = await issueToken(String(user._id), "verify", VERIFY_HOURS * 60);
  const url = appUrl(`/verify-email?token=${token}`);
  await sendEmail({
    to: email,
    subject: "Verify your SmartStock email",
    text: `Confirm your email to activate ${input.organizationName}: ${url}`,
  });
  await writeAudit({
    organizationId: String(organization._id),
    userId: String(user._id),
    userEmail: email,
    action: "signup",
    entity: "user",
    entityId: String(user._id),
    ip: input.ip,
  });
  await publishEvent(String(organization._id), "user.created", { userId: String(user._id), email });
  return {
    userId: String(user._id),
    devVerificationUrl: process.env.NODE_ENV === "production" ? undefined : url,
  };
}

export async function verifyEmail(token: string) {
  await dbConnect();
  const record = await consumeToken(token, "verify");
  await User.updateOne({ _id: record.userId }, { emailVerified: new Date(), failedLoginAttempts: 0, lockedUntil: null });
  return { ok: true };
}

export async function requestPasswordReset(email: string) {
  await dbConnect();
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return { ok: true };
  const token = await issueToken(String(user._id), "reset", RESET_MINUTES);
  const url = appUrl(`/reset-password?token=${token}`);
  await sendEmail({
    to: user.email,
    subject: "Reset your SmartStock password",
    text: `This link expires in 30 minutes: ${url}`,
  });
  return {
    ok: true,
    devResetUrl: process.env.NODE_ENV === "production" ? undefined : url,
  };
}

export async function resetPassword(token: string, password: string) {
  await dbConnect();
  const record = await consumeToken(token, "reset");
  const passwordHash = await bcrypt.hash(password, 12);
  await User.updateOne({ _id: record.userId }, { passwordHash, failedLoginAttempts: 0, lockedUntil: null });
  return { ok: true };
}

async function issueToken(userId: string, type: "verify" | "reset", minutes: number) {
  const token = randomToken(32);
  await VerificationToken.create({
    userId,
    type,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + minutes * 60 * 1000),
  });
  return token;
}

async function consumeToken(token: string, type: "verify" | "reset") {
  const record = await VerificationToken.findOne({
    tokenHash: sha256(token),
    type,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!record) throw new Error("This link is invalid or has expired");
  record.usedAt = new Date();
  await record.save();
  return record;
}
