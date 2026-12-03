import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { dbConnect } from "../server/db";
import { Membership, Organization, User } from "../server/models";
import { slugify } from "../lib/utils";

const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envLocalPath);
}

async function main() {
  const email = (process.env.SUPERADMIN_EMAIL || "admin@smartstock.local").toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD || "ChangeMe123!";
  const name = process.env.SUPERADMIN_NAME || "SmartStock Admin";
  await dbConnect();
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      emailVerified: new Date(),
      platformRole: "super_admin",
    });
  }
  let organization = await Organization.findOne({ slug: "platform" });
  if (!organization) {
    organization = await Organization.create({ name: "SmartStock Platform", slug: slugify("SmartStock Platform") || "platform", timezone: "UTC" });
  }
  const membership = await Membership.findOne({ userId: user._id, organizationId: organization._id });
  if (!membership) {
    await Membership.create({ userId: user._id, organizationId: organization._id, role: "super_admin" });
  }
  user.platformRole = "super_admin";
  user.emailVerified = user.emailVerified ?? new Date();
  user.activeOrganizationId = organization._id;
  await user.save();
  console.log(`Super admin ready: ${email} / organization ${organization.name}`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
