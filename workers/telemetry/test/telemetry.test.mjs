import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  MAX_BODY_BYTES,
  handleRequest,
  validatePayload,
  validateTimestampWindow,
  verifyHmacSignature,
} from "../src/index.ts";

const TEST_SECRET = "test-aegis-ingest-secret-do-not-use-in-prod";
const FIXED_NOW = 1_798_330_000;

function sign(secret, timestamp, body) {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

function createMockDb() {
  const inserts = [];
  const rows = [
    {
      source: "aegis-node-01",
      metric: "bus_voltage",
      unit: "mV",
      sample_count: 12,
      avg_value: 28120.5,
      min_value: 27980,
      max_value: 28400,
      last_ts: FIXED_NOW - 5,
    },
  ];
  return {
    inserts,
    db: {
      prepare(sql) {
        return {
          bind(...params) {
            return {
              async run() {
                inserts.push({ sql, params });
                return { success: true };
              },
              async all() {
                return { results: rows };
              },
            };
          },
          async all() {
            return { results: rows };
          },
        };
      },
    },
  };
}

test("validateTimestampWindow accepts +/-60s and rejects stale or future headers", () => {
  assert.deepEqual(validateTimestampWindow(String(FIXED_NOW), FIXED_NOW), {
    ok: true,
    timestamp: FIXED_NOW,
  });
  assert.deepEqual(validateTimestampWindow(String(FIXED_NOW - 60), FIXED_NOW), {
    ok: true,
    timestamp: FIXED_NOW - 60,
  });
  assert.equal(validateTimestampWindow(String(FIXED_NOW - 61), FIXED_NOW).ok, false);
  assert.equal(validateTimestampWindow(String(FIXED_NOW + 61), FIXED_NOW).ok, false);
  assert.equal(validateTimestampWindow("not-a-number", FIXED_NOW).ok, false);
  assert.equal(validateTimestampWindow(null, FIXED_NOW).ok, false);
});

test("verifyHmacSignature validates matching SHA-256 HMAC and rejects tampering", async () => {
  const bodyText = JSON.stringify({ source: "node-1", metric: "temp", value: 31.5, unit: "C", ts: FIXED_NOW });
  const bodyBytes = new TextEncoder().encode(bodyText);
  const sig = sign(TEST_SECRET, String(FIXED_NOW), bodyText);

  assert.equal(await verifyHmacSignature(TEST_SECRET, String(FIXED_NOW), bodyBytes, sig), true);
  assert.equal(await verifyHmacSignature(TEST_SECRET, String(FIXED_NOW), bodyBytes, `sha256=${sig}`), true);
  assert.equal(
    await verifyHmacSignature(TEST_SECRET, String(FIXED_NOW), new TextEncoder().encode(`${bodyText} `), sig),
    false
  );
  assert.equal(await verifyHmacSignature(TEST_SECRET, String(FIXED_NOW - 1), bodyBytes, sig), false);
  assert.equal(await verifyHmacSignature(TEST_SECRET, String(FIXED_NOW), bodyBytes, "deadbeef"), false);
});

test("validatePayload enforces strict schema and rejects SQLi-like identifiers", () => {
  const valid = validatePayload({
    source: "aegis-node-01",
    metric: "voltage_mv",
    value: 28450,
    unit: "mV",
    ts: FIXED_NOW,
  });
  assert.equal(valid.ok, true);

  assert.equal(
    validatePayload({
      source: "node'; DROP TABLE telemetry_events;--",
      metric: "voltage_mv",
      value: 28450,
      unit: "mV",
      ts: FIXED_NOW,
    }).ok,
    false
  );
  assert.equal(
    validatePayload({
      source: "aegis-node-01",
      metric: "voltage_mv",
      value: Number.NaN,
      unit: "mV",
      ts: FIXED_NOW,
    }).ok,
    false
  );
  assert.equal(
    validatePayload({
      source: "aegis-node-01",
      metric: "voltage_mv",
      value: 100,
      unit: "mV",
      ts: -1,
    }).ok,
    false
  );
});

test("POST /ingest accepts valid signed frame and inserts via parameterized D1 query", async () => {
  const mock = createMockDb();
  const body = JSON.stringify({
    source: "aegis-node-01",
    metric: "voltage_mv",
    value: 28450,
    unit: "mV",
    ts: FIXED_NOW,
  });
  const ts = String(FIXED_NOW);
  const req = new Request("https://telemetry.rubenhiguita.dev/ingest", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Aegis-Timestamp": ts,
      "X-Aegis-Signature": `sha256=${sign(TEST_SECRET, ts, body)}`,
    },
    body,
  });

  const res = await handleRequest(req, { TELEMETRY_DB: mock.db, AEGIS_INGEST_SECRET: TEST_SECRET }, FIXED_NOW);
  assert.equal(res.status, 201);
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(mock.inserts.length, 1);
  assert.ok(mock.inserts[0].sql.includes("VALUES (?1, ?2, ?3, ?4, ?5)"));
  assert.deepEqual(mock.inserts[0].params, ["aegis-node-01", "voltage_mv", 28450, "mV", FIXED_NOW]);
});

test("POST /ingest rejects oversized bodies, expired timestamps, and bad signatures", async () => {
  const mock = createMockDb();
  const ts = String(FIXED_NOW);

  // Oversized body (> 16 KiB)
  const hugeBody = "x".repeat(MAX_BODY_BYTES + 1);
  const hugeReq = new Request("https://telemetry.rubenhiguita.dev/ingest", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Aegis-Timestamp": ts,
      "X-Aegis-Signature": sign(TEST_SECRET, ts, hugeBody),
    },
    body: hugeBody,
  });
  const hugeRes = await handleRequest(hugeReq, { TELEMETRY_DB: mock.db, AEGIS_INGEST_SECRET: TEST_SECRET }, FIXED_NOW);
  assert.equal(hugeRes.status, 413);

  // Expired timestamp
  const validBody = JSON.stringify({
    source: "aegis-node-01",
    metric: "temp_dc",
    value: 315,
    unit: "dC",
    ts: FIXED_NOW,
  });
  const staleTs = String(FIXED_NOW - 120);
  const staleReq = new Request("https://telemetry.rubenhiguita.dev/ingest", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Aegis-Timestamp": staleTs,
      "X-Aegis-Signature": sign(TEST_SECRET, staleTs, validBody),
    },
    body: validBody,
  });
  const staleRes = await handleRequest(staleReq, { TELEMETRY_DB: mock.db, AEGIS_INGEST_SECRET: TEST_SECRET }, FIXED_NOW);
  assert.equal(staleRes.status, 401);

  // Bad signature
  const badSigReq = new Request("https://telemetry.rubenhiguita.dev/ingest", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Aegis-Timestamp": ts,
      "X-Aegis-Signature": "0".repeat(64),
    },
    body: validBody,
  });
  const badSigRes = await handleRequest(badSigReq, { TELEMETRY_DB: mock.db, AEGIS_INGEST_SECRET: TEST_SECRET }, FIXED_NOW);
  assert.equal(badSigRes.status, 401);

  assert.equal(mock.inserts.length, 0);
});

test("GET /summary returns cached read-only aggregation with strict security headers", async () => {
  const mock = createMockDb();
  const req = new Request("https://telemetry.rubenhiguita.dev/summary", { method: "GET" });
  const res = await handleRequest(req, { TELEMETRY_DB: mock.db, AEGIS_INGEST_SECRET: TEST_SECRET }, FIXED_NOW);

  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Cache-Control"), "public, max-age=60");
  assert.equal(res.headers.get("X-Frame-Options"), "DENY");
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(res.headers.get("Content-Security-Policy"), "default-src 'none'; frame-ancestors 'none'");

  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.metrics.length, 1);
  assert.equal(json.metrics[0].source, "aegis-node-01");
});
