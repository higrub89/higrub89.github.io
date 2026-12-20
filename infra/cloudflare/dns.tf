# DNS records for rubenhiguita.dev (Cloudflare Provider v5).
#
# Note: Cloudflare Email Routing automatically manages apex MX, SPF, and DKIM
# (cf2024-1._domainkey) records; those records are intentionally excluded here
# because the Cloudflare API forbids direct deletion/mutation of Email Routing
# DNS records (error 1046).

locals {
  caa_records = {
    issue_letsencrypt = {
      tag   = "issue"
      value = "letsencrypt.org"
    }
    issuewild_letsencrypt = {
      tag   = "issuewild"
      value = "letsencrypt.org"
    }
    issue_google = {
      tag   = "issue"
      value = "pki.goog"
    }
    issuewild_google = {
      tag   = "issuewild"
      value = "pki.goog"
    }
  }
}

resource "cloudflare_dns_record" "www" {
  zone_id = var.cloudflare_zone_id
  name    = "www.${var.domain}"
  type    = "AAAA"
  content = "100::"
  ttl     = 1
  proxied = true
  comment = "Originless placeholder for canonical www -> apex 301 redirect"
}

resource "cloudflare_dns_record" "caa" {
  for_each = local.caa_records

  zone_id = var.cloudflare_zone_id
  name    = var.domain
  type    = "CAA"
  ttl     = 1
  comment = "Restrict TLS certificate issuance (${each.value.tag}) to ${each.value.value}"

  data = {
    flags = 0
    tag   = each.value.tag
    value = each.value.value
  }
}

resource "cloudflare_dns_record" "dmarc" {
  zone_id = var.cloudflare_zone_id
  name    = "_dmarc.${var.domain}"
  type    = "TXT"
  content = "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:contact@${var.domain}"
  ttl     = 1
  comment = "Strict DMARC reject policy for ${var.domain}"
}
