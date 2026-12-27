# Cloudflare Infrastructure as Code (`rubenhiguita.dev`)

Declarative OpenTofu configuration targeting **Cloudflare Provider v5 (`~> 5.0`)** for the perimeter DNS, Rulesets, Email Routing, and optional Phase B R2 object storage of `rubenhiguita.dev`.

## Layout

| File | Scope |
| :--- | :--- |
| `versions.tf` | OpenTofu `>= 1.8.0`, `cloudflare/cloudflare ~> 5.0`, optional R2 S3-compatible remote backend template. |
| `variables.tf` | Validated input variables (all IDs and destination email injected at runtime; zero secrets committed). |
| `dns.tf` | `www` `AAAA 100::` (proxied), apex `CAA` (`letsencrypt.org`, `pki.goog` for `issue` and `issuewild`), `_dmarc` strict `TXT`. |
| `rules.tf` | Dynamic 301 redirect (`www` -> apex), 3 WAF custom rules (Free Tier), 1 `/api/*` rate-limiting rule (30 req / 10s). |
| `email_routing.tf` | Forwarding aliases (`contact`, `ruben`, `security`) via sensitive `var.email_routing_destination`, plus catch-all `drop` (`enabled = false`). |
| `r2.tf` | Opt-in (`enable_r2_files = false`) R2 bucket `rubenhiguita-files` (`WEUR`) and custom domain `files.rubenhiguita.dev` (`TLS 1.3`). |
| `kv.tf` | Opt-in (`enable_status_kv = false`) Workers KV namespace `rubenhiguita-status` backing `/api/status` history (`status_kv_namespace_id` output). |
| `d1.tf` | Opt-in (`enable_telemetry_d1 = false`) D1 database `rubenhiguita-telemetry` (`weur`, `read_replication = disabled`) for the isolated `telemetry.rubenhiguita.dev` Worker. |
| `imports.tf` | Brownfield v5 import ID templates for adopting the live Phase A zone into state. |

## Least-Privilege API Token Permissions

Create a scoped Cloudflare API Token restricted to account + zone `rubenhiguita.dev`:

- **Zone**: `DNS:Edit`, `Dynamic Redirect:Edit`, `Firewall Services:Edit`, `Zone WAF:Edit`, `Email Routing Rules:Edit`
- **Account** *(only when `enable_r2_files = true`)*: `Workers R2 Storage:Edit`
- **Account** *(only when `enable_status_kv = true`)*: `Workers KV Storage:Edit`
- **Account** *(only when `enable_telemetry_d1 = true`)*: `D1:Edit`

## Local Validation (No Credentials Required)

```bash
tofu fmt -check -diff -recursive infra
tofu -chdir=infra/cloudflare init -backend=false
tofu -chdir=infra/cloudflare validate
```

## Runtime Environment Variables

Never commit `.tfvars` files containing secrets, Zone/Account IDs, or personal email addresses. Export them in your shell session:

```bash
export CLOUDFLARE_API_TOKEN="<scoped-api-token>"
export TF_VAR_cloudflare_account_id="<32-hex-account-id>"
export TF_VAR_cloudflare_zone_id="<32-hex-zone-id>"
export TF_VAR_email_routing_destination="<verified-destination-email>"
```

## Brownfield Adoption (Importing Live Phase A Resources)

1. Query live resource identifiers from the Cloudflare API:

```bash
# DNS records
curl -sf -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  "https://api.cloudflare.com/client/v4/zones/${TF_VAR_cloudflare_zone_id}/dns_records" | \
  jq -r '.result[] | "\(.type)\t\(.name)\t\(.id)"'

# Zone rulesets (dynamic redirect, firewall custom, ratelimit)
curl -sf -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  "https://api.cloudflare.com/client/v4/zones/${TF_VAR_cloudflare_zone_id}/rulesets" | \
  jq -r '.result[] | "\(.phase)\t\(.kind)\t\(.id)"'

# Email Routing rules
curl -sf -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  "https://api.cloudflare.com/client/v4/zones/${TF_VAR_cloudflare_zone_id}/email/routing/rules" | \
  jq -r '.result[] | "\(.name)\t\(.id)"'
```

2. Initialize and import each live resource using the v5 ID syntax documented in `imports.tf`:

```bash
tofu -chdir=infra/cloudflare init
tofu -chdir=infra/cloudflare import 'cloudflare_dns_record.www' "${TF_VAR_cloudflare_zone_id}/<www_record_id>"
tofu -chdir=infra/cloudflare import 'cloudflare_dns_record.dmarc' "${TF_VAR_cloudflare_zone_id}/<dmarc_record_id>"
tofu -chdir=infra/cloudflare import 'cloudflare_ruleset.redirect_www' "zones/${TF_VAR_cloudflare_zone_id}/<ruleset_id>"
tofu -chdir=infra/cloudflare import 'cloudflare_ruleset.waf_custom' "zones/${TF_VAR_cloudflare_zone_id}/<ruleset_id>"
tofu -chdir=infra/cloudflare import 'cloudflare_ruleset.api_ratelimit' "zones/${TF_VAR_cloudflare_zone_id}/<ruleset_id>"
tofu -chdir=infra/cloudflare import 'cloudflare_email_routing_rule.aliases["contact"]' "${TF_VAR_cloudflare_zone_id}/<rule_id>"
tofu -chdir=infra/cloudflare import 'cloudflare_email_routing_catch_all.drop' "${TF_VAR_cloudflare_zone_id}"
```

3. Verify zero unintended drift before ever running `apply`:

```bash
tofu -chdir=infra/cloudflare plan
```

## Free-Tier Guardrail (`0 EUR / month` Mandatory Policy)

`rubenhiguita-files` (`WEUR`, `Standard`) and `files.rubenhiguita.dev` (`minTLS: 1.3`, `r2.dev` disabled) are live on R2. To stay strictly within Cloudflare's free tier:

- **Storage**: `<= 10 GB-month / month` — keep `storage_class = "Standard"` only (never use `InfrequentAccess`, which charges retrieval fees and a 30-day minimum).
- **Class A ops** (writes/lists): `<= 1,000,000 / month` — upload only on explicit CV/artifact updates.
- **Class B ops** (reads): `<= 10,000,000 / month` — always set `Cache-Control: public, max-age=86400, stale-while-revalidate=604800` on uploaded objects. The status Cron performs `~2,880` R2 `HEAD` checks/month (`~0.03%` of quota).
- **Egress**: always free (`0 EUR`).

Additional opt-in storage modules follow the same Free Tier (`0 EUR / month`) policy:

- **Workers KV (`rubenhiguita-status`, `kv.tf`)**: `1,000 writes/day`, `100,000 reads/day`, `1 GB` storage. The Cron trigger (`*/15 * * * *`) performs `96 writes/day` (`~9.6%` of daily write quota) and `0` writes on user requests.
- **D1 (`rubenhiguita-telemetry`, `d1.tf`)**: `5 GB` storage, `5,000,000 rows read/day`, `100,000 rows written/day`, `read_replication.mode = "disabled"`. Isolated under `telemetry.rubenhiguita.dev` (`workers/telemetry/`) so the apex `rubenhiguita.dev` stays read-only.

## Adopting / Managing R2 (`files.rubenhiguita.dev`)

`rubenhiguita-files` already exists in the account (provisioned with `r2.dev` disabled). When adopting into OpenTofu state, import `cloudflare_r2_bucket.files[0]` using `imports.tf` and set:

```bash
export TF_VAR_enable_r2_files=true
tofu -chdir=infra/cloudflare plan
```

## Enabling Opt-In KV (`kv.tf`) & D1 (`d1.tf`) Modules

Both modules default to `false`. Enable them independently only when ready to provision or import:

```bash
# Status history Workers KV namespace (outputs status_kv_namespace_id)
export TF_VAR_enable_status_kv=true
tofu -chdir=infra/cloudflare plan

# Isolated telemetry D1 database (bind the created UUID in workers/telemetry/wrangler.jsonc)
export TF_VAR_enable_telemetry_d1=true
tofu -chdir=infra/cloudflare plan
```

Apply only after reviewing the plan output, and never commit generated IDs, `.tfvars` files, or HMAC secrets (`AEGIS_INGEST_SECRET` is set via `wrangler secret put`).

## CI Validation

`.github/workflows/infra-plan.yml` runs on pull requests touching `infra/**` and on manual `workflow_dispatch`, executing `tofu fmt -check -recursive`, `tofu init -backend=false`, `tofu validate`, and static secret hygiene checks with `permissions: {}` and SHA-pinned GitHub Actions.
