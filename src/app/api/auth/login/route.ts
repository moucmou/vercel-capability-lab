import { NextResponse } from "next/server";
import {
  createSession,
  sessionCookieOptions,
  SESSION_COOKIE,
} from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DEMO = {
  email: "demo@capability.test",
  password: "cap-lab",
  name: "Capability Operator",
};

function isSecure(request: Request) {
  return (
    new URL(request.url).protocol === "https:" ||
    (request.headers.get("x-forwarded-proto") ?? "").includes("https")
  );
}

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown } = {};
  try {
    body = (await request.json()) as { email?: unknown; password?: unknown };
  } catch {
    body = {};
  }

  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (email !== DEMO.email || password !== DEMO.password) {
    return NextResponse.json(
      { ok: false, error: "INVALID_CREDENTIALS" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  const token = await createSession(email, DEMO.name);
  const response = NextResponse.json(
    { ok: true, email, name: DEMO.name },
    { headers: { "cache-control": "no-store" } },
  );
  response.cookies.set(
    SESSION_COOKIE,
    token,
    sessionCookieOptions(isSecure(request)),
  );
  return response;
}
