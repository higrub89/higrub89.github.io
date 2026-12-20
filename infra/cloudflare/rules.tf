# Zone-level Cloudflare Rulesets (Redirect, WAF Custom Rules, Rate Limiting).
# Free Tier budget:
#   - http_request_dynamic_redirect : 1/10 rules
#   - http_request_firewall_custom  : 3/5 rules
#   - http_ratelimit                : 1/1 rule

locals {
  waf_legacy_probes_expression = join(" ", [
    "(not starts_with(lower(http.request.uri.path), \"/.well-known/\"))",
    "and (",
    join(" or ", [
      "starts_with(lower(http.request.uri.path), \"/wp-\")",
      "lower(http.request.uri.path) eq \"/xmlrpc.php\"",
      "starts_with(lower(http.request.uri.path), \"/.env\")",
      "starts_with(lower(http.request.uri.path), \"/.git/\")",
      "lower(http.request.uri.path) eq \"/.git\"",
      "starts_with(lower(http.request.uri.path), \"/phpmyadmin\")",
      "starts_with(lower(http.request.uri.path), \"/cgi-bin/\")",
      "ends_with(lower(http.request.uri.path), \".php\")",
      "ends_with(lower(http.request.uri.path), \".asp\")",
      "ends_with(lower(http.request.uri.path), \".aspx\")",
      "ends_with(lower(http.request.uri.path), \".jsp\")",
    ]),
    ")",
  ])

  waf_readonly_methods_expression = "(http.host eq \"${var.domain}\") and (not http.request.method in {\"GET\" \"HEAD\" \"OPTIONS\"})"

  waf_traversal_fields = [
    "http.request.uri.path",
    "raw.http.request.uri.path",
    "http.request.uri.query",
    "raw.http.request.uri",
  ]

  waf_traversal_expression = "(${join(" or ", flatten([
    for field in local.waf_traversal_fields : [
      "${field} contains \"..\"",
      "${field} contains \"../\"",
      "${field} contains \"..\\\\\"",
      "lower(${field}) contains \"%2e%2e\"",
      "lower(${field}) contains \"%00\"",
    ]
  ]))})"
}

resource "cloudflare_ruleset" "redirect_www" {
  zone_id     = var.cloudflare_zone_id
  name        = "default"
  description = "Canonical redirect from www.${var.domain} to ${var.domain}"
  kind        = "zone"
  phase       = "http_request_dynamic_redirect"

  rules = [
    {
      description = "Canonical 301 redirect www.${var.domain} -> ${var.domain}"
      enabled     = true
      expression  = "(http.host eq \"www.${var.domain}\")"
      action      = "redirect"

      action_parameters = {
        from_value = {
          preserve_query_string = true
          status_code           = 301
          target_url = {
            expression = "concat(\"https://${var.domain}\", http.request.uri.path)"
          }
        }
      }
    }
  ]
}

resource "cloudflare_ruleset" "waf_custom" {
  zone_id     = var.cloudflare_zone_id
  name        = "default"
  description = "Perimeter WAF custom rules (3/5 Free Tier)"
  kind        = "zone"
  phase       = "http_request_firewall_custom"

  rules = [
    {
      description = "Block legacy scanner probes and dynamic extensions (excluding /.well-known/)"
      enabled     = true
      expression  = local.waf_legacy_probes_expression
      action      = "block"
    },
    {
      description = "Block non-read-only HTTP methods on ${var.domain}"
      enabled     = true
      expression  = local.waf_readonly_methods_expression
      action      = "block"
    },
    {
      description = "Block path traversal and null-byte payloads across URI path, query, and raw URI"
      enabled     = true
      expression  = local.waf_traversal_expression
      action      = "block"
    }
  ]
}

resource "cloudflare_ruleset" "api_ratelimit" {
  zone_id     = var.cloudflare_zone_id
  name        = "default"
  description = "Edge rate limiting for /api/* endpoints (1/1 Free Tier)"
  kind        = "zone"
  phase       = "http_ratelimit"

  rules = [
    {
      description = "Rate limit /api/* at 30 req / 10s per colo and client IP"
      enabled     = true
      expression  = "starts_with(http.request.uri.path, \"/api/\")"
      action      = "block"

      ratelimit = {
        characteristics     = ["cf.colo.id", "ip.src"]
        period              = 10
        requests_per_period = 30
        mitigation_timeout  = 10
      }
    }
  ]
}
