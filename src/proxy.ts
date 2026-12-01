import { NextRequest, NextResponse } from "next/server";

const protectedPrefixes = ["/dashboard", "/discover/apply", "/projects", "/builds", "/admin", "/settings", "/support", "/notifications", "/github", "/onboarding"];

function hasSessionCookie(request: NextRequest) {
  return Boolean(
    request.cookies.get("better-auth.session_token") ??
      request.cookies.get("__Secure-better-auth.session_token"),
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin) {
      const expected = request.nextUrl.origin;
      if (origin !== expected) {
        return NextResponse.json({ type: "about:blank", title: "Origin rejected", status: 403 }, { status: 403 });
      }
    }
  }

  const needsAuth = protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"));
  if (needsAuth && !hasSessionCookie(request)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(login);
    redirect.headers.set("X-Robots-Tag", "noindex, nofollow");
    return redirect;
  }

  const response = NextResponse.next();
  if (needsAuth || pathname.startsWith("/api/me")) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico)$).*)"],
};