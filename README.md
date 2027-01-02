# rubenhiguita.dev

Bilingual (ES/EN) systems engineering portfolio and edge telemetry service deployed on **Cloudflare Workers Static Assets** (`0 €` Free Tier).

## Architecture Highlights

- **Zero Third-Party Runtime Origins**: Self-hosted WOFF2 typography (`Space Grotesk`, `Instrument Serif Italic`, `Inter`, `JetBrains Mono`) and a single 10-icon SVG sprite (`/assets/images/icons.svg`). Zero external CDNs, zero trackers, zero cookies.
- **Strict CSP Level 3 + Trusted Types + SRI `sha384`**: `default-src 'none'` with zero `'unsafe-inline'`, `require-trusted-types-for 'script'; trusted-types 'none'` on `/*`, automated SHA-384 Subresource Integrity across all 31 HTML pages, and full header parity enforced by automated tests between `_headers` and `src/headers.ts`.
- **Fail-Closed Asset Assembly**: `scripts/build.mjs` builds a strict whitelist `dist/` directory (`31` HTML pages, `2` Atom feeds, `6` static SVGs, `aegis-can.wasm`, and `CV + SHA256SUMS`) with SHA-256 content-hashed CSS/JS/WASM URLs and matching `103` Early Hints.
- **Typed Edge Worker (`src/worker.ts`)**:
  - `GET /` & `GET /en/`: Responsive WCAG 2.1 AA HTML (strict ES/EN separation, 2-tier header).
  - `GET /proyectos/*` & `GET /en/projects/*`: `12` bilingual architecture briefs (`webserv`, `inception`, `minishell`, `philosophers`, `aegis`, `cctg`).
  - `GET /lab/*` & `GET /en/lab/*`: Interactive 3D WebGL studio (`casa-cali`, `blueprint`) plus the Rust `no_std` WebAssembly CAN-FD frame validator (`wasm-can`, `7.65 KiB`) under scoped `LAB_CONTENT_SECURITY_POLICY`.
  - `GET /notes/` & `GET /en/notes/`: Zero-JS, strict-CSP engineering notes index generated from `content/vault-notes.json` (synced via `make publish-site` in `~/Workspace/engineering-vault`), plus Atom 1.0 feeds (`/notes/feed.xml`, `/en/notes/feed.xml`).
  - `GET /tools/` & `GET /en/tools/`: 100% client-side systems workbench (IPv4 CIDR, POSIX `chmod`, IEEE-754, endianness, and sticky/scrollable `errno`/`open(2)` reference).
  - `GET /resume/` & `GET /en/resume/`: Zero-JS print-ready A4 HTML resume rendered from the shared `content/profile.data.json` source of truth (linked from footer; `/cv` redirects to the R2-hosted PDF).
  - `GET /status/` & `GET /en/status/`: 24h uptime page (`96` ticks) backed by Cloudflare Workers KV (`STATUS_KV`, `*/15 * * * *` Cron Trigger = `96 writes/day`, `9.6%` Free Tier quota) with fail-closed `live-fallback`.
  - `curl https://rubenhiguita.dev` (or `Accept: text/plain`): ANSI terminal dossier enriched with cached CI status.
  - `Accept: application/json` / `GET /api/profile`: JSON Resume machine-readable profile.
  - `GET /api/ci`: Edge-cached (`900s`) GitHub Actions telemetry across `5` public repositories with weak `ETag` (`304`) and fail-closed cache protection against degraded `403` responses.
  - `GET /api/status`: KV-backed (`mode: "kv"`) status snapshot with weak `ETag` (`304`), R2 CDN probe, and `live-fallback` when KV is empty/unbound.
  - `GET /api/notes`: Queryable JSON index (`?q=`, `?tag=`, `?domain=`, `?type=`) over exported Vault notes.
  - `GET /api/whoami`, `/whoami`, `/ip`: Ephemeral (`Cache-Control: no-store`) edge network diagnostics (`CF-Connecting-IP`, colo, ASN, TLS/HTTP).
  - `GET /api/health`: Edge PoP / TLS / HTTP protocol diagnostics.
- **Optional Isolated Telemetry Worker (`workers/telemetry/`)**: Opt-in standalone Worker (`telemetry.rubenhiguita.dev` + D1 Free Tier via `infra/cloudflare/d1.tf`) for HMAC-SHA256-authenticated `POST /ingest` while keeping the apex domain strictly read-only under WAF.
- **Observability & Verification**: Cloudflare Workers Logs + Traces enabled (`wrangler.jsonc`), structured JSON logging, `@cloudflare/vitest-plugin` runtime tests, invariant checks, unit tests (`test/tools.test.mjs`, `wasm/aegis-can`, `workers/telemetry`), and SHA-pinned GitHub Actions CI/CD with post-deploy production verification.

## Local Workflow

```bash
npm ci
make test     # build:check + tsc --noEmit + invariants + tools + workerd runtime tests
make verify   # full test suite + wrangler deploy --dry-run
make dev      # local Cloudflare Workers runtime on http://127.0.0.1:8787
```

Operational Cloudflare configuration and runbook: [docs/cloudflare-runbook.md](docs/cloudflare-runbook.md).
