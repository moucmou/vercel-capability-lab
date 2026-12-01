import { unstable_cache } from "next/cache";
import { INSTANCE_ID } from "@/lib/state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const getCachedTime = unstable_cache(
  async (token: string) => ({
    token,
    cachedAt: new Date().toISOString(),
    instanceId: INSTANCE_ID,
  }),
  ["cap-time"],
  { revalidate: 30, tags: ["cap-time"] },
);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "default";
  const value = await getCachedTime(token);

  return Response.json(
    {
      ok: true,
      ...value,
      servedAt: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store",
        "x-cap-cache": "unstable_cache",
      },
    },
  );
}
