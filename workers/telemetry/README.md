# Telemetry Worker (`telemetry.rubenhiguita.dev`)

Optional, isolated Cloudflare Worker for authenticated D1 telemetry ingestion and public read-only summaries. Kept separate from the read-only apex portfolio (`rubenhiguita.dev`).

## Endpoints

| Method | Path | Auth | Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/ingest` | `X-Aegis-Timestamp` (±60s) + `X-Aegis-Signature` (HMAC-SHA256 over `<ts>.<rawBody>`) | Enforces 16 KiB max body, validates strict JSON schema, inserts into D1 using parameterized bindings. |
| `GET` / `HEAD` | `/summary` | Public (read-only) | Returns aggregated metrics from D1 with `Cache-Control: public, max-age=60` and strict security headers. |

## Setup

1. Provision D1 using `infra/cloudflare/d1.tf` (`enable_telemetry_d1 = true`) or `wrangler d1 create rubenhiguita-telemetry`.
2. Replace `REPLACE_WITH_PROVISIONED_D1_UUID` in `wrangler.jsonc`.
3. Apply the schema:
   ```sh
   wrangler d1 execute rubenhiguita-telemetry --remote --file=schema.sql
   ```
4. Configure the HMAC secret (never commit secrets):
   ```sh
   wrangler secret put AEGIS_INGEST_SECRET
   ```
5. Run tests:
   ```sh
   npm test
   ```
