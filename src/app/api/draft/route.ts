import { draftMode } from "next/headers";
import { LAB_DEMO_SECRETS } from "@/lib/lab-constants";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const secret = url.searchParams.get("secret");
  const allowed = new Set(
    [LAB_DEMO_SECRETS.draft, process.env.DRAFT_SECRET].filter(
      (value): value is string => Boolean(value),
    ),
  );

  if (!secret || !allowed.has(secret)) {
    return Response.json(
      { ok: false, error: "UNAUTHORIZED" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  const mode = await draftMode();
  const disable = Boolean(url.searchParams.get("disable"));

  if (disable) {
    mode.disable();
  } else {
    mode.enable();
  }

  return Response.json(
    {
      ok: true,
      enabled: !disable,
      timestamp: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
