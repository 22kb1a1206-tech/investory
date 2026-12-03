import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold">You do not have access</h1>
      <p className="mt-2 text-muted">Your role does not include this action. Ask an admin if you need a different permission.</p>
      <Link href="/dashboard" className="mt-6 text-primary">Back to dashboard</Link>
    </main>
  );
}
