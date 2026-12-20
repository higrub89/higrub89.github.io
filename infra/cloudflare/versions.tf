terraform {
  required_version = ">= 1.8.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }

  # Remote state (optional once R2 is activated in Cloudflare Dashboard):
  # backend "s3" {
  #   bucket                      = "rubenhiguita-tofu-state"
  #   key                         = "cloudflare/terraform.tfstate"
  #   region                      = "auto"
  #   skip_credentials_validation = true
  #   skip_metadata_api_check     = true
  #   skip_region_validation      = true
  #   skip_requesting_account_id  = true
  #   skip_s3_checksum            = true
  #   use_path_style              = true
  # }
}

# Authentication is read exclusively from the CLOUDFLARE_API_TOKEN environment variable.
provider "cloudflare" {}
