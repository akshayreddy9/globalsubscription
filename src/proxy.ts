import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, verifySessionToken } from "@/lib/admin/session";
import { getRouteIndex } from "@/lib/route-index";
import { resolveRoute } from "@/lib/routing";

/** Matches no route, so Next serves the root not-found page with a real 404 status. */
const NOT_FOUND_PATH = "/_not-found/_/_/_/_";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Admin area: an optimistic cookie check so signed-out visitors go straight to the login
  // page. Every admin page and action verifies the session again on the server.
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const ok = await verifySessionToken(request.cookies.get(ADMIN_COOKIE)?.value);
    if (!ok) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = pathname === "/admin" ? "" : `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
    return;
  }

  const route = resolveRoute(pathname, await getRouteIndex());
  if (route.kind === "redirect") {
    const url = request.nextUrl.clone();
    url.pathname = route.location;
    return NextResponse.redirect(url, 308);
  }
  if (route.kind === "not_found") return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url));
}

export const config = {
  matcher: ["/admin/:path*", "/category/:path*", "/product/:path*", "/policies/:path*", "/guides/:path*", "/((?!_next|_not-found|api|.*\\..*).*/)"],
};
