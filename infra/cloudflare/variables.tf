variable "cloudflare_account_id" {
  description = "Cloudflare Account ID (32-character hexadecimal identifier). Supply via TF_VAR_cloudflare_account_id."
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.cloudflare_account_id))
    error_message = "cloudflare_account_id must be a 32-character lowercase hexadecimal string."
  }
}

variable "cloudflare_zone_id" {
  description = "Cloudflare Zone ID for the target domain (32-character hexadecimal identifier). Supply via TF_VAR_cloudflare_zone_id."
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.cloudflare_zone_id))
    error_message = "cloudflare_zone_id must be a 32-character lowercase hexadecimal string."
  }
}

variable "domain" {
  description = "Canonical apex domain managed in Cloudflare."
  type        = string
  default     = "rubenhiguita.dev"

  validation {
    condition     = can(regex("^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$", var.domain))
    error_message = "domain must be a valid lowercase FQDN without trailing dot."
  }
}

variable "email_routing_destination" {
  description = "Verified personal destination email address for Cloudflare Email Routing aliases. Supply via TF_VAR_email_routing_destination."
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", var.email_routing_destination))
    error_message = "email_routing_destination must be a valid email address."
  }
}

variable "enable_r2_files" {
  description = "Manage the live Cloudflare R2 bucket and custom domain for files.<domain> in OpenTofu. Keep false until imported via imports.tf."
  type        = bool
  default     = false
}

variable "r2_files_bucket_name" {
  description = "Cloudflare R2 bucket name for public static files and binary artifacts."
  type        = string
  default     = "rubenhiguita-files"

  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$", var.r2_files_bucket_name))
    error_message = "r2_files_bucket_name must be 3-63 characters of lowercase letters, digits, or hyphens."
  }
}

variable "r2_files_location" {
  description = "Best-effort geographical location hint for the R2 bucket (WEUR, EEUR, WNAM, ENAM, APAC, OC)."
  type        = string
  default     = "WEUR"

  validation {
    condition     = contains(["WEUR", "EEUR", "WNAM", "ENAM", "APAC", "OC"], upper(var.r2_files_location))
    error_message = "r2_files_location must be one of WEUR, EEUR, WNAM, ENAM, APAC, or OC."
  }
}

variable "enable_status_kv" {
  description = "Provision or manage the Cloudflare Workers KV namespace for /api/status history (kv.tf). Cron trigger (*/15 * * * *) performs 96 writes/day (~9.6% of Free Tier 1,000 writes/day limit). Keep false until ready to provision or import."
  type        = bool
  default     = false
}

variable "enable_telemetry_d1" {
  description = "Provision or manage the optional Cloudflare D1 database for the isolated telemetry.rubenhiguita.dev Worker (d1.tf). Keeps the apex domain strictly read-only. Keep false until ready to provision or import."
  type        = bool
  default     = false
}
