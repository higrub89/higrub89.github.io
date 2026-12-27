# Cloudflare D1 Database for optional isolated telemetry Worker (opt-in).
#
# Status: Disabled by default so the apex portfolio (rubenhiguita.dev) stays
# strictly read-only. To enable, declare in variables.tf:
#
#   variable "enable_telemetry_d1" {
#     description = "Provision optional Cloudflare D1 database for telemetry.<domain>."
#     type        = bool
#     default     = false
#   }
#
# Then provision with TF_VAR_enable_telemetry_d1=true and bind the generated
# database ID inside workers/telemetry/wrangler.jsonc. Zero hardcoded IDs or secrets.

resource "cloudflare_d1_database" "telemetry" {
  count = var.enable_telemetry_d1 ? 1 : 0

  account_id            = var.cloudflare_account_id
  name                  = "rubenhiguita-telemetry"
  primary_location_hint = "weur"
  read_replication = {
    mode = "disabled"
  }
}
