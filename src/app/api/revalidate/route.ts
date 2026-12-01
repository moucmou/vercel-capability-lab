import { revalidatePath, revalidateTag } from "next/cache";
import { isLabAuthorized } from "@/lib/lab-auth";
import { LAB_DEMO_SECRETS } from "@/lib/lab-constants";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (
    !isLabAuthorized(
      request,
      "REVALIDATE_SECRET",
      LAB_DEMO_SECRETS.revalidate,
    )
  ) {
    return Response.json(
      { ok: false, error: "UNAUTHORIZED" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  let body: { path?: unknown; tag?: unknown } = {};
  try {
    body = (await request.json()) as { path?: unknown; tag?: unknown };
  } catch {
    body = {};
  }

  const path = typeof body.path === "string" ? body.path : null;
  const tag = typeof body.tag === "string" ? body.tag : null;

  if (path) revalidatePath(path);
  if (tag) revalidateTag(tag, "max");

  return Response.json(
    {
      ok: true,
      revalidatedPath: path,
      revalidatedTag: tag,
      revalidatedAt: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
