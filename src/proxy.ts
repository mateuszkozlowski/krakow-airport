import { NextResponse, type NextRequest } from "next/server";
import { claudeRoute } from "./lib/claude-routes";
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(
    "x-krk-locale",
    request.nextUrl.pathname.split("/")[1] === "en" ? "en" : "pl",
  );
  const route = claudeRoute(request.nextUrl.pathname);
  if (route) {
    headers.set("x-krk-design-path", route.path);
    const destination = request.nextUrl.clone();
    destination.pathname = "/api/claude-page";
    return NextResponse.rewrite(destination, { request: { headers } });
  }
  return NextResponse.next({ request: { headers } });
}
export const config = {
  matcher: ["/((?!api|_next|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)"],
};
