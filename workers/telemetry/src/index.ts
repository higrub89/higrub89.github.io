export const MAX_BODY_BYTES = 16 * 1024;
export const ANTI_REPLAY_WINDOW_SECONDS = 60;

const IDENTIFIER_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const UNIT_RE = /^[a-zA-Z0-9/%._-]{1,16}$/;
const HEX_SHA256_RE = /^(?:sha256=)?([0-9a-f]{64})$/i;

export interface TelemetryPayload {
  source: string;
  metric: string;
  value: number;
  unit: string;
  ts: number;
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  run(): Promise<{ success: boolean }>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

export interface TelemetryEnv {
  TELEMETRY_DB: D1DatabaseLike;
  AEGIS_INGEST_SECRET?: string;
}

export function buildSecurityHeaders(extra: Record<string, string> = {}): Headers {
  const headers = new Headers({
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-site",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Content-Type": "application/json; charset=utf-8",
    ...extra,
  });
  return headers;
}

function jsonResponse(body: unknown, status: number, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildSecurityHeaders(extraHeaders),
  });
}

export function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) {
      return null;
    }
    bytes[i] = byte;
  }
  return bytes;
}

export function validateTimestampWindow(
  rawTimestamp: string | null,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  windowSeconds: number = ANTI_REPLAY_WINDOW_SECONDS
): { ok: true; timestamp: number } | { ok: false; reason: string } {
  if (!rawTimestamp || !/^\d{10}$/.test(rawTimestamp.trim())) {
    return { ok: false, reason: "invalid_timestamp_header" };
  }
  const parsed = Number.parseInt(rawTimestamp.trim(), 10);
  if (!Number.isSafeInteger(parsed)) {
    return { ok: false, reason: "invalid_timestamp_header" };
  }
  if (Math.abs(nowSeconds - parsed) > windowSeconds) {
    return { ok: false, reason: "timestamp_outside_window" };
  }
  return { ok: true, timestamp: parsed };
}

export async function verifyHmacSignature(
  secret: string,
  timestamp: string,
  rawBody: Uint8Array,
  signatureHeader: string | null
): Promise<boolean> {
  if (!secret || !signatureHeader) {
    return false;
  }
  const match = HEX_SHA256_RE.exec(signatureHeader.trim());
  if (!match?.[1]) {
    return false;
  }
  const signatureBytes = hexToBytes(match[1]);
  if (!signatureBytes || signatureBytes.length !== 32) {
    return false;
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const prefix = encoder.encode(`${timestamp}.`);
  const signedInput = new Uint8Array(prefix.length + rawBody.length);
  signedInput.set(prefix, 0);
  signedInput.set(rawBody, prefix.length);

  return crypto.subtle.verify("HMAC", key, signatureBytes, signedInput);
}

export function validatePayload(input: unknown): { ok: true; payload: TelemetryPayload } | { ok: false; reason: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, reason: "payload_must_be_object" };
  }
  const rec = input as Record<string, unknown>;
  const { source, metric, value, unit, ts } = rec;

  if (typeof source !== "string" || !IDENTIFIER_RE.test(source)) {
    return { ok: false, reason: "invalid_source" };
  }
  if (typeof metric !== "string" || !IDENTIFIER_RE.test(metric)) {
    return { ok: false, reason: "invalid_metric" };
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return { ok: false, reason: "invalid_value" };
  }
  if (typeof unit !== "string" || !UNIT_RE.test(unit)) {
    return { ok: false, reason: "invalid_unit" };
  }
  if (typeof ts !== "number" || !Number.isSafeInteger(ts) || ts <= 0) {
    return { ok: false, reason: "invalid_ts" };
  }

  return {
    ok: true,
    payload: { source, metric, value, unit, ts },
  };
}

export async function readBodyWithLimit(
  request: Request,
  maxBytes: number = MAX_BODY_BYTES
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; reason: "payload_too_large" }> {
  const declaredLen = request.headers.get("Content-Length");
  if (declaredLen !== null) {
    const parsedLen = Number.parseInt(declaredLen, 10);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, reason: "payload_too_large" };
    }
  }

  if (!request.body) {
    return { ok: true, bytes: new Uint8Array(0) };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (!value) {
      continue;
    }
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return { ok: false, reason: "payload_too_large" };
    }
    chunks.push(value);
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes: out };
}

export async function handleRequest(
  request: Request,
  env: TelemetryEnv,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/ingest") {
    if (request.method !== "POST") {
      return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: "POST" });
    }
    if (!env.AEGIS_INGEST_SECRET) {
      return jsonResponse({ error: "ingest_unconfigured" }, 503);
    }

    const contentType = request.headers.get("Content-Type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return jsonResponse({ error: "unsupported_media_type" }, 415);
    }

    const tsCheck = validateTimestampWindow(request.headers.get("X-Aegis-Timestamp"), nowSeconds);
    if (!tsCheck.ok) {
      return jsonResponse({ error: tsCheck.reason }, 401);
    }

    const bodyResult = await readBodyWithLimit(request, MAX_BODY_BYTES);
    if (!bodyResult.ok) {
      return jsonResponse({ error: bodyResult.reason }, 413);
    }

    const signatureValid = await verifyHmacSignature(
      env.AEGIS_INGEST_SECRET,
      String(tsCheck.timestamp),
      bodyResult.bytes,
      request.headers.get("X-Aegis-Signature")
    );
    if (!signatureValid) {
      return jsonResponse({ error: "invalid_signature" }, 401);
    }

    let decoded: unknown;
    try {
      decoded = JSON.parse(new TextDecoder().decode(bodyResult.bytes));
    } catch {
      return jsonResponse({ error: "invalid_json" }, 400);
    }

    const payloadCheck = validatePayload(decoded);
    if (!payloadCheck.ok) {
      return jsonResponse({ error: payloadCheck.reason }, 400);
    }

    const { source, metric, value, unit, ts } = payloadCheck.payload;
    await env.TELEMETRY_DB.prepare(
      "INSERT INTO telemetry_events (source, metric, value, unit, ts) VALUES (?1, ?2, ?3, ?4, ?5)"
    )
      .bind(source, metric, value, unit, ts)
      .run();

    return jsonResponse({ ok: true, stored: { source, metric, ts } }, 201, {
      "Cache-Control": "no-store",
    });
  }

  if (url.pathname === "/summary") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: "GET, HEAD" });
    }

    const { results } = await env.TELEMETRY_DB.prepare(
      "SELECT source, metric, unit, COUNT(*) AS sample_count, ROUND(AVG(value), 4) AS avg_value, MIN(value) AS min_value, MAX(value) AS max_value, MAX(ts) AS last_ts FROM telemetry_events GROUP BY source, metric, unit ORDER BY last_ts DESC LIMIT 100"
    ).all();

    if (request.method === "HEAD") {
      return new Response(null, {
        status: 200,
        headers: buildSecurityHeaders({
          "Cache-Control": "public, max-age=60",
        }),
      });
    }

    return jsonResponse(
      { ok: true, updated_at: nowSeconds, metrics: results },
      200,
      { "Cache-Control": "public, max-age=60" }
    );
  }

  return jsonResponse({ error: "not_found" }, 404, { "Cache-Control": "no-store" });
}

export default {
  fetch(request: Request, env: TelemetryEnv): Promise<Response> {
    return handleRequest(request, env);
  },
};
