/**
 * Temporary Makers Edge Function for the KV migration POC.
 *
 * Route (Makers edge-functions convention): /api/kv-import
 * The project must bind the KV namespace to the variable name `my_kv`.
 *
 * This function is intentionally narrow: authenticated import + read-back
 * verification only. It is removed from the validation branch after the POC.
 */
const MIGRATION_TOKEN = "cap-lab-kv-migration-20261202";

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export default async function onRequest({ request }) {
  if (request.method !== "POST") {
    return json({ ok: false, error: "POST_REQUIRED" }, 405);
  }
  if (request.headers.get("x-migration-token") !== MIGRATION_TOKEN) {
    return json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }

  const kv = typeof my_kv !== "undefined" ? my_kv : globalThis.my_kv;
  if (!kv || typeof kv.put !== "function" || typeof kv.get !== "function") {
    return json(
      { ok: false, error: "KV_BINDING_MISSING", expectedVariable: "my_kv" },
      503,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "INVALID_JSON" }, 400);
  }

  if (Array.isArray(body?.readKeys)) {
    const values = [];
    for (const key of body.readKeys.slice(0, 100)) {
      if (typeof key !== "string" || key.length === 0 || key.length > 512) {
        values.push({ key: key ?? null, error: "INVALID_KEY" });
        continue;
      }
      values.push({ key, value: await kv.get(key) });
    }
    return json({ ok: true, values });
  }

  if (Array.isArray(body?.deleteKeys)) {
    const results = [];
    for (const key of body.deleteKeys.slice(0, 100)) {
      if (typeof key !== "string" || key.length === 0 || key.length > 512) {
        results.push({ key: key ?? null, ok: false, error: "INVALID_KEY" });
        continue;
      }
      await kv.delete(key);
      results.push({ key, ok: (await kv.get(key)) === null });
    }
    return json({ ok: results.every((item) => item.ok), results });
  }

  const entries = Array.isArray(body?.entries) ? body.entries : [];
  if (entries.length === 0 || entries.length > 100) {
    return json({ ok: false, error: "INVALID_BATCH" }, 400);
  }

  const written = [];
  const verify = [];
  for (const entry of entries) {
    if (
      typeof entry?.key !== "string" ||
      typeof entry?.value !== "string" ||
      entry.key.length === 0 ||
      entry.key.length > 512
    ) {
      verify.push({ key: entry?.key ?? null, ok: false, error: "INVALID_ENTRY" });
      continue;
    }
    try {
      await kv.put(entry.key, entry.value);
      written.push(entry.key);
    } catch (error) {
      verify.push({
        key: entry.key,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  for (const entry of entries) {
    if (!written.includes(entry.key)) continue;
    try {
      const value = await kv.get(entry.key);
      verify.push({
        key: entry.key,
        ok: value === entry.value,
        observedBytes:
          typeof value === "string"
            ? new TextEncoder().encode(value).length
            : null,
      });
    } catch (error) {
      verify.push({
        key: entry.key,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return json({
    ok: verify.length === entries.length && verify.every((item) => item.ok),
    written: written.length,
    verify,
    note: "TTL is not set by runtime put(); ttlSeconds in the payload is metadata only.",
  });
}
