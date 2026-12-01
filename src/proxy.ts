import { NextResponse, type NextRequest } from "next/server";
import { LAB_COOKIES, LAB_TENANTS, type LabTenant } from "@/lib/lab-constants";
import { verifySession } from "@/lib/session";

function resolveTenant(request: NextRequest): LabTenant {
  const query = request.nextUrl.searchParams.get("tenant");
  if (query && (LAB_TENANTS as readonly string[]).includes(query)) {
    return query as LabTenant;
  }

  const cookie = request.cookies.get(LAB_COOKIES.tenant)?.value;
  if (cookie && (LAB_TENANTS as readonly string[]).includes(cookie)) {
    return cookie as LabTenant;
  }

  const host = request.headers.get("host") ?? "";
  if (host.startsWith("globex.")) return "globex";
  if (host.startsWith("initech.")) return "initech";
  return "acme";
}

function pickVariant(request: NextRequest) {
  const existing = request.cookies.get(LAB_COOKIES.variant)?.value;
  if (existing === "a" || existing === "b") return existing;
  return Math.random() < 0.5 ? "a" : "b";
}

function applyHeaders(
  response: NextResponse,
  context: {
    pathname: string;
    requestId: string;
    tenant: LabTenant;
    variant: string;
  },
) {
  response.headers.set("x-cap-proxy", "hit");
  response.headers.set("x-cap-proxy-path", context.pathname);
  response.headers.set(
    "x-cap-proxy-runtime",
    process.env.NEXT_RUNTIME ?? "unknown",
  );
  response.headers.set("x-cap-request-id", context.requestId);
  response.headers.set("x-cap-tenant", context.tenant);
  response.headers.set("x-cap-variant", context.variant);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestId = crypto.randomUUID();
  const tenant = resolveTenant(request);
  const variant = pickVariant(request);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-cap-proxy", "hit");
  requestHeaders.set("x-cap-proxy-path", pathname);
  requestHeaders.set(
    "x-cap-proxy-runtime",
    process.env.NEXT_RUNTIME ?? "unknown",
  );
  requestHeaders.set("x-cap-request-id", requestId);
  requestHeaders.set("x-cap-tenant", tenant);
  requestHeaders.set("x-cap-variant", variant);

  const context = { pathname, requestId, tenant, variant };

  if (pathname === "/proxy-redirect") {
    const response = NextResponse.redirect(
      new URL("/redirect/target", request.url),
      307,
    );
    applyHeaders(response, context);
    return response;
  }

  if (pathname === "/proxy-rewrite") {
    const response = NextResponse.rewrite(
      new URL("/api/proxy-rewrite-target", request.url),
      { request: { headers: requestHeaders } },
    );
    applyHeaders(response, context);
    return response;
  }

  if (pathname === "/protected") {
    const token = request.cookies.get(LAB_COOKIES.session)?.value;
    const session = token ? await verifySession(token) : null;
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set(
        "next",
        `${pathname}${request.nextUrl.search}`,
      );
      const response = NextResponse.redirect(loginUrl, 307);
      applyHeaders(response, context);
      return response;
    }
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  applyHeaders(response, context);
  response.cookies.set(LAB_COOKIES.variant, variant, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });
  response.cookies.set(LAB_COOKIES.tenant, tenant, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });

  return response;
}

export const config = {
  matcher: [
    "/api/((?!no-proxy).*)",
    "/protected",
    "/actions",
    "/render/:path*",
    "/proxy-redirect",
    "/proxy-rewrite",
  ],
};
