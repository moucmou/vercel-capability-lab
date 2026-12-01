import { cookies } from "next/headers";
import { LAB_COOKIES } from "@/lib/lab-constants";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function envFlag(name: string): boolean | null {
  const value = process.env[name];
  if (value === undefined) return null;
  return value === "1" || value.toLowerCase() === "true";
}

export async function GET(request: Request) {
  const store = await cookies();
  const variant =
    request.headers.get("x-cap-variant") ??
    store.get(LAB_COOKIES.variant)?.value ??
    "a";
  const safeVariant = variant === "b" ? "b" : "a";

  const flags = {
    newDashboard: envFlag("FLAG_NEW_DASHBOARD") ?? safeVariant === "a",
    checkoutV2: envFlag("FLAG_CHECKOUT_V2") ?? safeVariant === "b",
    aiSummary: envFlag("FLAG_AI_SUMMARY") ?? false,
  };

  return Response.json(
    {
      ok: true,
      variant: safeVariant,
      flags,
      sources: {
        newDashboard: process.env.FLAG_NEW_DASHBOARD ? "env" : "variant",
        checkoutV2: process.env.FLAG_CHECKOUT_V2 ? "env" : "variant",
        aiSummary: process.env.FLAG_AI_SUMMARY ? "env" : "default",
      },
      note: "Local flag evaluation. Vercel Flags Explorer and overrides are a platform-only capability.",
      timestamp: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
