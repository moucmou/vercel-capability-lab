export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET() {
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key) {
    return Response.json(
      {
        status: "skipped",
        detail: "AI_GATEWAY_API_KEY is not configured",
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(
      "https://ai-gateway.vercel.sh/v1/chat/completions",
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${key}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: "openai/gpt-4o-mini",
          messages: [
            { role: "user", content: "Reply with the single word OK." },
          ],
          max_tokens: 4,
        }),
        signal: controller.signal,
      },
    );
    const text = await response.text();

    if (!response.ok) {
      return Response.json(
        {
          status: "error",
          error: `AI Gateway HTTP ${response.status}: ${text.slice(0, 200)}`,
        },
        { status: 500, headers: { "cache-control": "no-store" } },
      );
    }

    return Response.json(
      {
        status: "ok",
        detail: `AI Gateway HTTP ${response.status}: ${text.slice(0, 160)}`,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  } finally {
    clearTimeout(timer);
  }
}
