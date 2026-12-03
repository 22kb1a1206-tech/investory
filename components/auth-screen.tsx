"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, ArrowRight, Boxes, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui";
import { api } from "@/lib/api";

type Mode = "signin" | "signup" | "forgot" | "reset" | "verify";

const TITLES: Record<Mode, string> = {
  signin: "Sign in to SmartStock",
  signup: "Create your workspace",
  forgot: "Forgot password",
  reset: "Choose a new password",
  verify: "Verify your email",
};

const SUBTITLES: Record<Mode, string> = {
  signin: "Enter your credentials to access your inventory workspace.",
  signup: "Set up your organization and start tracking stock in minutes.",
  forgot: "Enter your email address and we will send you a reset link.",
  reset: "Create a strong password with at least 8 characters.",
  verify: "Confirming your email address to activate your account.",
};

export function AuthScreen({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [actionUrl, setActionUrl] = useState("");
  const [actionLabel, setActionLabel] = useState("");
  const autoVerifiedRef = useRef(false);

  const verify = useCallback(async () => {
    if (!token || token.length < 20) {
      const msg = "Verification token is missing or invalid. Please use the link from your email.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }
    setPending(true);
    setErrorMessage("");
    setMessage("");
    try {
      const data = await api<{ ok: boolean; message?: string }>("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      const successMsg = data.message || "Email verified successfully. You can now sign in.";
      setMessage(successMsg);
      toast.success(successMsg);
      setTimeout(() => {
        router.push("/signin");
      }, 1200);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Email verification failed";
      setErrorMessage(errMsg);
      toast.error(errMsg);
    } finally {
      setPending(false);
    }
  }, [router, token]);

  useEffect(() => {
    if (mode === "verify" && token && !autoVerifiedRef.current) {
      autoVerifiedRef.current = true;
      void verify();
    }
  }, [mode, token, verify]);

  function validateForm(form: FormData): boolean {
    const errors: Record<string, string> = {};
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const organizationName = String(form.get("organizationName") ?? "").trim();

    if (mode === "signup") {
      if (name.length < 2) errors.name = "Name must be at least 2 characters.";
      if (organizationName.length < 2) errors.organizationName = "Organization name must be at least 2 characters.";
    }
    if (mode !== "reset" && mode !== "verify") {
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = "Please enter a valid email address.";
      }
    }
    if (mode !== "forgot" && mode !== "verify") {
      if (password.length < 8) {
        errors.password = "Password must be at least 8 characters.";
      }
    }
    if (mode === "signup" || mode === "reset") {
      if (password !== confirmPassword) {
        errors.confirmPassword = "Passwords do not match.";
      }
    }
    if (mode === "reset" && (!token || token.length < 20)) {
      setErrorMessage("Password reset token is missing or invalid. Request a new reset link.");
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      const firstError = Object.values(errors)[0];
      toast.error(firstError);
      return false;
    }
    return true;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    setErrorMessage("");
    setMessage("");
    setActionUrl("");
    setActionLabel("");

    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    if (!validateForm(form)) return;
    if (mode === "reset" && (!token || token.length < 20)) return;

    setPending(true);
    try {
      if (mode === "signin") {
        const email = String(form.get("email") ?? "").trim();
        const password = String(form.get("password") ?? "");
        let result;
        try {
          result = await signIn("credentials", {
            email,
            password,
            redirect: false,
          });
        } catch {
          throw new Error("Network error. Please check your connection and try again.");
        }

        if (!result) {
          throw new Error("Unable to sign in right now. Please try again.");
        }

        if (result.error) {
          const code = result.code ?? result.error;
          const errText =
            code === "unverified"
              ? "Please verify your email address before signing in."
              : code === "rate_limited"
                ? "Too many login attempts. Please try again in 15 minutes."
                : code === "locked"
                  ? "This account is temporarily locked due to failed attempts. Try again later."
                  : code === "no_organization"
                    ? "This account is not assigned to a workspace. Contact your administrator."
                    : code === "db_unavailable"
                      ? "Database is currently unavailable. Please try again shortly."
                      : code === "service_unavailable"
                        ? "Authentication service rate limiter is unavailable. Contact support."
                        : code === "CallbackRouteError" || code === "Configuration"
                          ? "Sign-in is temporarily unavailable. Please try again in a moment."
                          : "Invalid email or password.";
          throw new Error(errText);
        }

        toast.success("Signed in successfully! Redirecting...");
        const target = params.get("callbackUrl") || "/dashboard";
        router.push(target);
        router.refresh();
        return;
      }

      if (mode === "signup") {
        const data = await api<{ userId: string; message?: string; devVerificationUrl?: string }>("/api/auth/signup", {
          method: "POST",
          body: JSON.stringify({
            name: String(form.get("name") ?? "").trim(),
            email: String(form.get("email") ?? "").trim(),
            password: String(form.get("password") ?? ""),
            organizationName: String(form.get("organizationName") ?? "").trim(),
          }),
        });
        const successMsg = data.message || "Workspace created! Please verify your email before signing in.";
        setMessage(successMsg);
        setActionUrl(data.devVerificationUrl ?? "");
        setActionLabel("Verify email now");
        toast.success(successMsg);
        formEl.reset();
        return;
      }

      if (mode === "forgot") {
        const data = await api<{ ok: boolean; message?: string; devResetUrl?: string }>("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: String(form.get("email") ?? "").trim() }),
        });
        const successMsg =
          data.message ||
          (data.devResetUrl
            ? "Your password reset link is ready."
            : "If an account with that email exists, a reset link is on the way.");
        setMessage(successMsg);
        setActionUrl(data.devResetUrl ?? "");
        setActionLabel("Reset password");
        toast.success(successMsg);
        return;
      }

      if (mode === "reset") {
        const data = await api<{ ok: boolean; message?: string }>("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ token, password: String(form.get("password") ?? "") }),
        });
        const successMsg = data.message || "Password updated successfully. You can now sign in.";
        toast.success(successMsg);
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

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5 text-foreground transition hover:opacity-90">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Boxes size={20} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="text-xl font-semibold tracking-tight">SmartStock</span>
          </Link>
        </div>

        <Card className="p-6 sm:p-8 shadow-md">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight">{TITLES[mode]}</h1>
            <p className="mt-1.5 text-sm text-muted">{SUBTITLES[mode]}</p>
          </div>

          {mode === "verify" ? (
            <div className="space-y-4">
              {!token && (
                <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span>No verification token found in the URL. Open the link from your registration confirmation.</span>
                </div>
              )}
              <Button className="w-full gap-2" disabled={pending || !token} onClick={verify}>
                {pending && <Loader2 size={16} className="animate-spin" />}
                {pending ? "Verifying email..." : "Verify email"}
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-4">
              {mode === "signup" && (
                <>
                  <div>
                    <Label>Full name</Label>
                    <Input
                      name="name"
                      placeholder="Alex Morgan"
                      autoComplete="name"
                      disabled={pending}
                      required
                      minLength={2}
                      onChange={() => fieldErrors.name && setFieldErrors((e) => ({ ...e, name: "" }))}
                    />
                    {fieldErrors.name && <p className="mt-1 text-xs text-danger">{fieldErrors.name}</p>}
                  </div>
                  <div>
                    <Label>Organization / Workspace name</Label>
                    <Input
                      name="organizationName"
                      placeholder="Acme Logistics"
                      autoComplete="organization"
                      disabled={pending}
                      required
                      minLength={2}
                      onChange={() => fieldErrors.organizationName && setFieldErrors((e) => ({ ...e, organizationName: "" }))}
                    />
                    {fieldErrors.organizationName && <p className="mt-1 text-xs text-danger">{fieldErrors.organizationName}</p>}
                  </div>
                </>
              )}

              {mode !== "reset" && (
                <div>
                  <Label>Email address</Label>
                  <Input
                    name="email"
                    type="email"
                    placeholder="you@company.com"
                    autoComplete="email"
                    disabled={pending}
                    required
                    onChange={() => fieldErrors.email && setFieldErrors((e) => ({ ...e, email: "" }))}
                  />
                  {fieldErrors.email && <p className="mt-1 text-xs text-danger">{fieldErrors.email}</p>}
                </div>
              )}

              {mode !== "forgot" && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-sm font-medium">{mode === "reset" ? "New password" : "Password"}</label>
                    {mode === "signin" && (
                      <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
                        Forgot password?
                      </Link>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      disabled={pending}
                      required
                      minLength={8}
                      className="pr-10"
                      onChange={() => fieldErrors.password && setFieldErrors((e) => ({ ...e, password: "" }))}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted transition hover:text-foreground"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.password && <p className="mt-1 text-xs text-danger">{fieldErrors.password}</p>}
                  {mode === "signup" && !fieldErrors.password && (
                    <p className="mt-1 text-xs text-muted">Minimum 8 characters.</p>
                  )}
                </div>
              )}

              {(mode === "signup" || mode === "reset") && (
                <div>
                  <Label>Confirm password</Label>
                  <div className="relative">
                    <Input
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      disabled={pending}
                      required
                      minLength={8}
                      className="pr-10"
                      onChange={() => fieldErrors.confirmPassword && setFieldErrors((e) => ({ ...e, confirmPassword: "" }))}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted transition hover:text-foreground"
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && <p className="mt-1 text-xs text-danger">{fieldErrors.confirmPassword}</p>}
                </div>
              )}

              <Button disabled={pending} type="submit" className="w-full gap-2">
                {pending && <Loader2 size={16} className="animate-spin" />}
                {pending
                  ? mode === "signin"
                    ? "Signing in..."
                    : mode === "signup"
                      ? "Creating workspace..."
                      : "Please wait..."
                  : mode === "signin"
                    ? "Sign in"
                    : mode === "signup"
                      ? "Create workspace"
                      : mode === "forgot"
                        ? "Send reset link"
                        : "Update password"}
              </Button>
            </form>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {message && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 space-y-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-100"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-teal-700 dark:text-teal-400" />
                <p>{message}</p>
              </div>
              {actionUrl && (
                <Link
                  href={actionUrl}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white transition hover:bg-teal-800"
                >
                  {actionLabel} <ArrowRight size={15} />
                </Link>
              )}
              {mode === "signup" && !actionUrl && (
                <p className="text-xs text-teal-900/80 dark:text-teal-200/80">
                  Open the verification email we sent, then return here to sign in.
                </p>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm text-muted">
            {mode !== "signin" && (
              <Link href="/signin" className="font-medium text-primary hover:underline">
                Back to sign in
              </Link>
            )}
            {mode !== "signup" && (
              <Link href="/signup" className="font-medium text-primary hover:underline">
                Create a workspace
              </Link>
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
