import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const PROTECTED = [
  "/dashboard",
  "/inventory",
  "/expiry",
  "/categories",
  "/suppliers",
  "/purchases",
  "/sales",
  "/reports",
  "/notifications",
  "/webhooks",
  "/users",
  "/audit",
  "/settings",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = await getToken({ req: request, secret: process.env.AUTH_SECRET });
  const signedIn = Boolean(token?.uid || token?.email);
  const isProtected = PROTECTED.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (isProtected && !signedIn) {
    const url = new URL("/signin", request.nextUrl.origin);
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }
  if (signedIn && (pathname === "/signin" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/dashboard", request.nextUrl.origin));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|uploads|api/health|api/cron).*)"],
};
