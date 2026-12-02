import { auth } from "@/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const { pathname } = req.nextUrl;

  if (!isLoggedIn) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
});

export const config = {
  // Everything except static assets, Next internals, the login page, the
  // auth API routes, and the health check (REQ-001's "every protected page
  // redirects to sign-in" requirement).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|login|api/auth|api/health).*)"],
};
