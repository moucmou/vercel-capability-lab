import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { LAB_COOKIES } from "@/lib/lab-constants";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function isSecure(request: Request) {
  return (
    new URL(request.url).protocol === "https:" ||
    (request.headers.get("x-forwarded-proto") ?? "").includes("https")
  );
}

export async function GET() {
  const store = await cookies();
  return Response.json(
    {
      ok: true,
      cookies: {
        [LAB_COOKIES.httpOnly]: store.get(LAB_COOKIES.httpOnly)?.value ?? null,
        [LAB_COOKIES.public]: store.get(LAB_COOKIES.public)?.value ?? null,
      },
      timestamp: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const secure = isSecure(request);
  const response = NextResponse.json(
    {
      ok: true,
      attributes: {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
      },
      timestamp: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );

  response.cookies.set(LAB_COOKIES.httpOnly, "http-only-value", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: 60 * 10,
  });
  response.cookies.set(LAB_COOKIES.public, "public-value", {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: 60 * 10,
  });

  return response;
}
