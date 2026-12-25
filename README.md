# rubenhiguita.dev

Bilingual (ES/EN) systems engineering portfolio and edge telemetry service deployed on **Cloudflare Workers Static Assets** (`0 €` Free Tier).

## Architecture Highlights

- **Zero Third-Party Runtime Origins**: Self-hosted variable WOFF2 fonts (`Cinzel`, `Inter`, `JetBrains Mono`) and a single 10-icon SVG sprite (`/assets/images/icons.svg`). Zero external CDNs, zero trackers, zero cookies.
- **Strict CSP Level 3**: `default-src 'none'` with zero `'unsafe-inline'` and full header parity enforced by automated tests between `_headers` and `src/headers.ts`.
- **Fail-Closed Asset Assembly**: `scripts/build.mjs` builds a strict whitelist `dist/` directory with SHA-256 content-hashed CSS/JS URLs and matching `103` Early Hints.
- **Typed Edge Worker (`src/worker.ts`)**:
  - `GET /` & `GET /en/`: Responsive WCAG 2.1 AA HTML (strict ES/EN separation).
  - `GET /notes/` & `GET /en/notes/`: Zero-JS, strict-CSP engineering notes index generated from `content/vault-notes.json` (synced via `make publish-site` in `~/Workspace/engineering-vault`).
  - `curl https://rubenhiguita.dev` (or `Accept: text/plain`): ANSI terminal dossier enriched with cached CI status.
  - `Accept: application/json` / `GET /api/profile`: JSON Resume machine-readable profile.
  - `GET /api/ci`: Edge-cached (`900s`) GitHub Actions telemetry with weak `ETag` (`304`) and fail-closed cache protection against degraded `403` responses.
  - `GET /api/health`: Edge PoP / TLS / HTTP protocol diagnostics.
- **Observability & Verification**: Cloudflare Workers Logs + Traces enabled (`wrangler.jsonc`), structured JSON logging, `@cloudflare/vitest-plugin` runtime tests, invariant checks, and SHA-pinned GitHub Actions CI/CD with post-deploy production verification.

## Local Workflow

```bash
npm ci
make test     # build:check + tsc --noEmit + invariants + workerd runtime tests
make verify   # full test suite + wrangler deploy --dry-run
make dev      # local Cloudflare Workers runtime on http://127.0.0.1:8787
```

Operational Cloudflare configuration and runbook: [docs/cloudflare-runbook.md](docs/cloudflare-runbook.md).
