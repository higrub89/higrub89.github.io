# Cloudflare R2 Object Storage & Custom Domain (Phase B — opt-in).
#
# Prerequisite: R2 requires one-time activation in the Cloudflare Dashboard
# (free tier: 10 GB/month storage, 0 EUR egress). Keep var.enable_r2_files = false
# until activation is complete. Until then, /cv and SHA256SUMS are served directly
# from the Worker's static edge bundle.
#
# Once enabled:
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
