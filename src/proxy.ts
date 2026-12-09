import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth/server";

// Neon Auth middleware: refreshes the session cookie and completes the OAuth verifier
// exchange. Only runs on routes that need a signed-in user; the rest of the app is guest-first.
export default async function proxy(req: NextRequest) {
  if (!isAuthConfigured()) return NextResponse.redirect(new URL("/login", req.url));
  return getAuth().middleware({ loginUrl: "/login" })(req);
}

export const config = {
  matcher: ["/admin/:path*", "/auth/callback", "/settings/:path*"],
};
