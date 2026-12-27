# Brownfield import templates for existing live Cloudflare Phase A resources.
#
# All IDs are intentionally omitted from Git so no Zone IDs, Account IDs, or
# resource identifiers are hardcoded in version control.
#
# To adopt the live zone into OpenTofu state without recreating resources:
#   1. Export CLOUDFLARE_API_TOKEN, TF_VAR_cloudflare_account_id,
#      TF_VAR_cloudflare_zone_id, and TF_VAR_email_routing_destination.
#   2. Query live resource IDs via Cloudflare API (see infra/cloudflare/README.md).
#   3. Run `tofu import` commands below (or temporarily uncomment import blocks
#      in a local, untracked override file such as imports.local.tf) and verify
#      zero unintended drift with `tofu plan`.
#
# Cloudflare Provider v5 import ID formats:
#   - cloudflare_dns_record            : "<zone_id>/<dns_record_id>"
#   - cloudflare_ruleset               : "zones/<zone_id>/<ruleset_id>"
#   - cloudflare_email_routing_rule    : "<zone_id>/<rule_identifier>"
#   - cloudflare_email_routing_catch_all: "<zone_id>"
#   - cloudflare_r2_bucket             : "<account_id>/<bucket_name>/<jurisdiction>"
#   - cloudflare_workers_kv_namespace  : "<ACCOUNT_ID>/<KV_NAMESPACE_ID>"
#   (Note: cloudflare_r2_custom_domain does not implement ImportState in provider v5;
#    create it directly via OpenTofu when enabling var.enable_r2_files = true.)
#
# Example declarative import blocks (copy into an untracked *.local.tf file):
#
# import {
#   to = cloudflare_dns_record.www
#   id = "<zone_id>/<www_record_id>"
# }
#
# import {
#   to = cloudflare_dns_record.caa["issue_letsencrypt"]
#   id = "<zone_id>/<caa_issue_letsencrypt_id>"
# }
#
# import {
#   to = cloudflare_dns_record.caa["issuewild_letsencrypt"]
#   id = "<zone_id>/<caa_issuewild_letsencrypt_id>"
# }
#
# import {
#   to = cloudflare_dns_record.caa["issue_google"]
#   id = "<zone_id>/<caa_issue_google_id>"
# }
#
# import {
#   to = cloudflare_dns_record.caa["issuewild_google"]
#   id = "<zone_id>/<caa_issuewild_google_id>"
# }
#
# import {
#   to = cloudflare_dns_record.dmarc
#   id = "<zone_id>/<dmarc_record_id>"
# }
#
# import {
#   to = cloudflare_ruleset.redirect_www
#   id = "zones/<zone_id>/<dynamic_redirect_ruleset_id>"
# }
#
# import {
#   to = cloudflare_ruleset.waf_custom
#   id = "zones/<zone_id>/<waf_custom_ruleset_id>"
# }
#
# import {
#   to = cloudflare_ruleset.api_ratelimit
#   id = "zones/<zone_id>/<ratelimit_ruleset_id>"
# }
#
# import {
#   to = cloudflare_email_routing_rule.aliases["contact"]
#   id = "<zone_id>/<contact_rule_id>"
# }
#
# import {
#   to = cloudflare_email_routing_rule.aliases["ruben"]
#   id = "<zone_id>/<ruben_rule_id>"
# }
#
# import {
#   to = cloudflare_email_routing_rule.aliases["security"]
#   id = "<zone_id>/<security_rule_id>"
# }
#
# import {
#   to = cloudflare_email_routing_catch_all.drop
#   id = "<zone_id>"
# }
#
# Phase B (only after R2 activation and var.enable_r2_files = true):
#
# import {
#   to = cloudflare_r2_bucket.files[0]
#   id = "<account_id>/rubenhiguita-files/default"
# }
#
# Note: cloudflare_r2_custom_domain does not support `tofu import` in provider v5;
# let OpenTofu create `cloudflare_r2_custom_domain.files[0]` directly.
#
# Workers KV (live namespace `rubenhiguita-status`, bound as `STATUS_KV` in wrangler.jsonc;
# set var.enable_status_kv = true before importing into OpenTofu state):
#
# import {
#   to = cloudflare_workers_kv_namespace.status[0]
#   id = "<ACCOUNT_ID>/<KV_NAMESPACE_ID>"
# }
