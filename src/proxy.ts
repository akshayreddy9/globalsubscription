import { NextResponse, type NextRequest } from "next/server";
import { resolveRoute } from "@/lib/routing";

/** Matches no route, so Next serves the root not-found page with a real 404 status. */
const NOT_FOUND_PATH = "/_not-found/_/_/_/_";

export function proxy(request: NextRequest) {
  const route = resolveRoute(request.nextUrl.pathname);
  if (route.kind === "redirect") {
    const url = request.nextUrl.clone();
    url.pathname = route.location;
    return NextResponse.redirect(url, 308);
  }
  if (route.kind === "not_found") return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url));
}

export const config = {
  matcher: ["/category/:path*", "/product/:path*", "/policies/:path*", "/((?!_next|_not-found|api|.*\\..*).*/)"],
};
