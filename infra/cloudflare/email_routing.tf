# Cloudflare Email Routing rules for @rubenhiguita.dev.
# Destination address is injected via the sensitive variable
# var.email_routing_destination and is never hardcoded in HCL.

locals {
  email_routing_aliases = toset([
    "contact",
    "ruben",
    "security",
  ])
}

resource "cloudflare_email_routing_rule" "aliases" {
  for_each = local.email_routing_aliases

  zone_id = var.cloudflare_zone_id
  name    = "Forward ${each.key}@${var.domain}"
  enabled = true

  matchers = [
    {
      type  = "literal"
      field = "to"
      value = "${each.key}@${var.domain}"
    }
  ]

  actions = [
    {
      type  = "forward"
      value = [var.email_routing_destination]
    }
  ]
}

resource "cloudflare_email_routing_catch_all" "drop" {
  zone_id = var.cloudflare_zone_id
  name    = "Drop unmatched recipients (catch-all disabled)"
  enabled = false

  matchers = [
    {
      type = "all"
    }
  ]

  actions = [
    {
      type = "drop"
    }
  ]
}
