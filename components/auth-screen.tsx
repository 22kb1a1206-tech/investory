"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button, Input, Label } from "@/components/ui";
import { api } from "@/lib/api";

export function AuthScreen({ mode }: { mode: "signin" | "signup" | "forgot" | "reset" | "verify" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [actionLabel, setActionLabel] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setErrorMessage("");
    setMessage("");
    setActionUrl("");
    setActionLabel("");
    const form = new FormData(event.currentTarget);
    try {
      if (mode === "signin") {
        const result = await signIn("credentials", {
          email: form.get("email"),
          password: form.get("password"),
          redirect: false,
        });
        if (result?.error) {
          const code = result.code ?? result.error;
          const message = code === "unverified"
            ? "Verify your email before signing in."
            : code === "rate_limited"
              ? "Too many attempts. Try again later."
              : code === "locked"
                ? "This account is temporarily locked. Try again later."
                : code === "no_organization"
                  ? "This account is not assigned to a workspace. Contact your administrator."
                  : code === "CallbackRouteError" || code === "Configuration"
                    ? "Sign-in is temporarily unavailable. Please try again in a moment."
                    : "Email or password is incorrect.";
          throw new Error(message);
        }
        router.push(params.get("callbackUrl") || "/dashboard");
        router.refresh();
        return;
      }
      if (mode === "signup") {
        const data = await api<{ devVerificationUrl?: string }>("/api/auth/signup", {
          method: "POST",
          body: JSON.stringify({
            name: form.get("name"),
            email: form.get("email"),
            password: form.get("password"),
            organizationName: form.get("organizationName"),
          }),
        });
        setMessage("Your workspace is ready. Verify your email before signing in.");
        setActionUrl(data.devVerificationUrl ?? "");
        setActionLabel("Verify email");
        return;
      }
      if (mode === "forgot") {
        const data = await api<{ devResetUrl?: string }>("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: form.get("email") }),
        });
        setMessage(data.devResetUrl ? "Your password reset link is ready." : "If the account exists, a reset link is on the way.");
        setActionUrl(data.devResetUrl ?? "");
        setActionLabel("Reset password");
        return;
      }
      if (mode === "reset") {
        await api("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ token: params.get("token"), password: form.get("password") }),
        });
        toast.success("Password updated");
        router.push("/signin");
      }
    } catch (error) {
      const errorText = error instanceof Error ? error.message : "Request failed";
      setErrorMessage(errorText);
      toast.error(errorText);
    } finally {
      setPending(false);
    }
  }

  async function verify() {
    setPending(true);
    try {
      await api("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token: params.get("token") }) });
      toast.success("Email verified");
      router.push("/signin");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verification failed");
    } finally {
      setPending(false);
    }
  }

  const titles = {
    signin: "Sign in",
    signup: "Create your workspace",
    forgot: "Forgot password",
    reset: "Choose a new password",
    verify: "Verify email",
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Link href="/" className="mb-6 font-semibold">SmartStock</Link>
      <h1 className="text-2xl font-semibold">{titles[mode]}</h1>
      {mode === "verify" ? (
        <Button className="mt-6" disabled={pending} onClick={verify}>Verify email</Button>
      ) : (
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <>
              <div><Label>Name</Label><Input name="name" required minLength={2} /></div>
              <div><Label>Organization</Label><Input name="organizationName" required minLength={2} /></div>
            </>
          )}
          {mode !== "reset" && <div><Label>Email</Label><Input name="email" type="email" required /></div>}
          {mode !== "forgot" && <div><Label>Password</Label><Input name="password" type="password" required minLength={8} /></div>}
          <Button disabled={pending} className="w-full">{pending ? "Please wait" : titles[mode]}</Button>
        </form>
      )}
      {errorMessage && <p role="alert" className="mt-4 text-sm text-danger">{errorMessage}</p>}
      {message && (
        <div role="status" aria-live="polite" className="mt-4 space-y-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
          <p>{message}</p>
          {actionUrl && (
            <Link href={actionUrl} className="inline-flex min-h-10 items-center rounded-lg bg-teal-700 px-4 font-medium text-white transition hover:bg-teal-800">
              {actionLabel}
            </Link>
          )}
          {mode === "signup" && !actionUrl && (
            <p className="text-xs text-teal-900/80">Open the verification email we sent, then return here to sign in.</p>
          )}
        </div>
      )}
      <div className="mt-6 flex gap-4 text-sm">
        {mode !== "signin" && <Link href="/signin">Sign in</Link>}
        {mode !== "signup" && <Link href="/signup">Create account</Link>}
        {mode === "signin" && <Link href="/forgot-password">Forgot password</Link>}
      </div>
    </main>
  );
}
