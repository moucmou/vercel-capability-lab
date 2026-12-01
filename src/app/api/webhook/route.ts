import { hmacSha256Hex } from "@/lib/hash";
import { LAB_DEMO_SECRETS } from "@/lib/lab-constants";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const raw = await request.text();
  const signature = request.headers.get("x-cap-signature") ?? "";
  const secrets = [LAB_DEMO_SECRETS.webhook, process.env.WEBHOOK_SECRET].filter(
    (value): value is string => Boolean(value),
  );

  let verified = false;
  for (const secret of secrets) {
    const expected = await hmacSha256Hex(secret, raw);
    if (expected === signature) {
      verified = true;
      break;
    }
  }

  if (!verified) {
    return Response.json(
      { ok: false, verified: false, error: "INVALID_SIGNATURE" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  let event: unknown = null;
  try {
    event = JSON.parse(raw);
  } catch {
    event = { rawLength: raw.length };
  }

  return Response.json(
    {
      ok: true,
      verified: true,
      bytes: new TextEncoder().encode(raw).byteLength,
      event,
      timestamp: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
