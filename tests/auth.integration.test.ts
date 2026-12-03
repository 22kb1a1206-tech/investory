import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.AUTH_SECRET = "test-secret-test-secret-test-secret";
process.env.AUTH_URL = "http://localhost:3000";

let memory: MongoMemoryServer;

beforeAll(async () => {
  memory = await MongoMemoryServer.create();
  process.env.MONGODB_URI = memory.getUri();
});

afterAll(async () => {
  await mongoose.disconnect();
  await memory.stop();
});

describe("auth & account lifecycle", () => {
  it("registers a workspace, prevents duplicate email, verifies email, and resets password", async () => {
    const { dbConnect } = await import("@/server/db");
    const { User, Organization, Membership } = await import("@/server/models");
    const { signupAccount, verifyEmail, requestPasswordReset, resetPassword } = await import("@/server/accounts");
    await dbConnect();

    const signupResult = await signupAccount({
      name: "Alice Tester",
      email: "Alice@Example.com",
      password: "Password123!",
      organizationName: "Alice Warehouse",
      ip: "127.0.0.1",
    });

    expect(signupResult.userId).toBeTruthy();
    expect(signupResult.message).toContain("Account created");
    expect(signupResult.devVerificationUrl).toContain("/verify-email?token=");

    const savedUser = await User.findOne({ email: "alice@example.com" });
    expect(savedUser).not.toBeNull();
    expect(savedUser?.emailVerified).toBeNull();
    expect(await bcrypt.compare("Password123!", savedUser!.passwordHash)).toBe(true);

    const org = await Organization.findById(savedUser!.activeOrganizationId);
    expect(org?.name).toBe("Alice Warehouse");

    const membership = await Membership.findOne({ userId: savedUser!._id, organizationId: org!._id });
    expect(membership?.role).toBe("admin");

    await expect(
      signupAccount({
        name: "Alice Duplicate",
        email: "alice@example.com",
        password: "Password123!",
        organizationName: "Another Org",
      }),
    ).rejects.toThrow("An account with this email already exists");

    const verifyToken = new URL(signupResult.devVerificationUrl!).searchParams.get("token")!;
    const verifyRes = await verifyEmail(verifyToken);
    expect(verifyRes.ok).toBe(true);

    const verifiedUser = await User.findById(savedUser!._id);
    expect(verifiedUser?.emailVerified).not.toBeNull();

    // Token cannot be reused
    await expect(verifyEmail(verifyToken)).rejects.toThrow("invalid or has expired");

    const resetReq = await requestPasswordReset("alice@example.com");
    expect(resetReq.ok).toBe(true);
    expect(resetReq.devResetUrl).toContain("/reset-password?token=");

    const resetToken = new URL(resetReq.devResetUrl!).searchParams.get("token")!;
    const resetRes = await resetPassword(resetToken, "NewPassword456!");
    expect(resetRes.ok).toBe(true);

    const updatedUser = await User.findById(savedUser!._id);
    expect(await bcrypt.compare("NewPassword456!", updatedUser!.passwordHash)).toBe(true);
  });
});
