import { after } from "next/server";
import { INSTANCE_ID, completeAfterJob, createAfterJob } from "@/lib/state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 10;

export async function POST() {
  const id = crypto.randomUUID();
  createAfterJob(id);

  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    completeAfterJob(id);
  });

  return Response.json(
    {
      ok: true,
      scheduled: true,
      id,
      instanceId: INSTANCE_ID,
      note: "The response returns immediately; the callback runs after the response is sent.",
    },
    {
      status: 202,
      headers: {
        "cache-control": "no-store",
        "x-cap-after": "scheduled",
      },
    },
  );
}
