# Cloudflare Workers KV Namespace for edge status & uptime history.
#
# Free tier budget: 1,000 writes/day, 100,000 reads/day, 1 GB storage.
# Cron trigger (*/15 * * * *) performs 96 writes/day (~9.6% of daily KV quota).
# Keep var.enable_status_kv = false until ready to provision or import.

resource "cloudflare_workers_kv_namespace" "status" {
  count = var.enable_status_kv ? 1 : 0

  account_id = var.cloudflare_account_id
  title      = "rubenhiguita-status"
}

output "status_kv_namespace_id" {
  description = "ID of the Cloudflare Workers KV namespace backing /api/status history (null when disabled)."
  value       = try(cloudflare_workers_kv_namespace.status[0].id, null)
}
