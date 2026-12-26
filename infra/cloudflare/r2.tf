# Cloudflare R2 Object Storage & Custom Domain (Phase B — live, brownfield opt-in).
#
# Status: rubenhiguita-files and files.rubenhiguita.dev are already active in
# production (free tier: 10 GB-month/month Standard storage, 0 EUR egress, r2.dev
# disabled). Keep var.enable_r2_files = false until the live bucket is imported
# into OpenTofu state via imports.tf, then set TF_VAR_enable_r2_files=true.
#
# Live resources:
#   - Bucket:        rubenhiguita-files (location = "WEUR", Standard class)
#   - Custom Domain: files.rubenhiguita.dev (TLS >= 1.3)

resource "cloudflare_r2_bucket" "files" {
  count = var.enable_r2_files ? 1 : 0

  account_id    = var.cloudflare_account_id
  name          = var.r2_files_bucket_name
  location      = var.r2_files_location
  storage_class = "Standard"
}

resource "cloudflare_r2_custom_domain" "files" {
  count = var.enable_r2_files ? 1 : 0

  account_id  = var.cloudflare_account_id
  bucket_name = cloudflare_r2_bucket.files[0].name
  domain      = "files.${var.domain}"
  enabled     = true
  min_tls     = "1.3"
  zone_id     = var.cloudflare_zone_id
}
