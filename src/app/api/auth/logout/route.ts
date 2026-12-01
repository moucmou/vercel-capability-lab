import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST() {
  const response = NextResponse.json(
    { ok: true, loggedOut: true },
    { headers: { "cache-control": "no-store" } },
  );
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
