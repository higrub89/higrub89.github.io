# Runbook Operativo: Explotación Integral de `rubenhiguita.dev` en Cloudflare

Este runbook documenta la configuración real desplegada en Cloudflare (Free Tier = **0 €**) para `rubenhiguita.dev` (Fase A activa) y los componentes planificados en espera (Fase B).

---

## 1. Despliegue, CI/CD & PR Previews (Activo)

### CI/CD en GitHub Actions (`.github/workflows/deploy.yml`)
- **Supply-chain hardening**: `permissions: {}` global, todas las GitHub Actions fijadas por commit SHA completo, `npm ci` determinista con `package-lock.json` (`wrangler@4.176.0`) y `.github/dependabot.yml` semanal.
- **Secrets requeridos en GitHub** (*Settings → Secrets and variables → Actions*):
  - `CLOUDFLARE_API_TOKEN` (plantilla *Edit Cloudflare Workers*, acotado a cuenta + zona `rubenhiguita.dev`)
  - `CLOUDFLARE_ACCOUNT_ID`
- **Secret de Producción en Cloudflare Worker** (`rubenhiguita-dev`):
  - `GITHUB_TOKEN` (Fine-grained PAT solo lectura pública) para elevar `/api/ci` de 60 a 5.000 req/h con Edge Cache de `900s` y soporte `ETag`/`304`.
- **Salida fail-closed (`dist/`)**: `scripts/build.mjs` ensambla únicamente activos públicos en lista blanca, calcula hashes SHA-256 para CSS/JS, genera `dist/index.html`, `dist/en/index.html`, `dist/404.html` y `src/generated-assets.ts` (Early Hints locales).
- **Job `verify`**: ejecuta `npm run build`, `npm test` (`build:check`, `tsc --noEmit`, `test/invariants.test.mjs`, tests en runtime real `workerd` con `@cloudflare/vitest-plugin`), `wrangler deploy --dry-run` y smoke tests E2E en `wrangler dev`.
- **Job `preview` (Pull Requests internos)**:
  - Guard estricto contra forks (`github.event.pull_request.head.repo.full_name == github.repository`).
  - Publica `npx wrangler versions upload --preview-alias "pr-<N>"` con `X-Robots-Tag: noindex, nofollow` aplicado por `src/worker.ts` en todo hostname `*.workers.dev`.
  - Ejecuta smoke checks de CLI dossier, CSP estricta, `/api/health`, cabeceras y diagnóstico no bloqueante de `/api/ci`, comentando el enlace en el PR.
- **Job `deploy` (Producción)**: despliega con Wrangler y ejecuta una verificación post-deploy obligatoria contra `https://rubenhiguita.dev/` (CSP sin `unsafe-inline`, Early Hints locales, `/api/health`, `/api/profile` y dossier CLI).

---

## 2. Redirect Canónico `www.rubenhiguita.dev` → `rubenhiguita.dev` (Activo)

- **DNS**: `www.rubenhiguita.dev AAAA 100::` (`proxied`).
- **Redirect Rule (`http_request_dynamic_redirect`)**:
  - Expresión: `(http.host eq "www.rubenhiguita.dev")`
  - Destino dinámico: `concat("https://rubenhiguita.dev", http.request.uri.path)`
  - Código: `301` | Preserve query string: **ON**.

---

## 3. Endurecimiento Perimetral, WAF, Rate Limiting & Rendimiento (Activo)

### DNS & SSL/TLS
- **SSL/TLS Mode**: `Full (Strict)`
- **Always Use HTTPS**: `on`
- **Minimum TLS Version**: `1.3`
- **Automatic HTTPS Rewrites**: `on`
- **Edge HSTS (`security_header`)**: `max-age=63072000; includeSubDomains; preload; nosniff`
- **DNSSEC**: activo (`DS` validado con flag `ad`)
- **Registros CAA en `@`**: `issue` e `issuewild` restringidos a `letsencrypt.org` y `pki.goog` (necesario `issuewild` para renovaciones wildcard de Cloudflare Edge Certificates).

### Rendimiento Edge
- **HTTP/3 (QUIC)**: `on`
- **Brotli**: `on`
- **Early Hints (`103`)**: `on`, emparejado con la cabecera `Link` generada automáticamente en `src/generated-assets.ts` y emitida por `src/worker.ts` exclusivamente en respuestas `text/html` (preload local de `/assets/css/obsidian.css?v=...` y fuentes `.woff2` `latin`, sin orígenes de terceros).
- **TLS 1.3 `0-RTT`**: `off` (desactivado explícitamente).
- **Bot Fight Mode**: `false` (desactivado para no desafiar ni romper el dossier CLI `curl https://rubenhiguita.dev`).

### WAF Custom Rules (`http_request_firewall_custom`, 3/5 Free Tier)
1. **Scanners y probes dinámicos legacy (`block`)**: bloquea rutas `/wp-*`, `/xmlrpc.php`, `/.env`, `/.git/`, `/phpmyadmin`, `/cgi-bin/` y extensiones `.php`, `.asp`, `.aspx`, `.jsp`, excluyendo explícitamente `/.well-known/`.
2. **Métodos HTTP no read-only (`block`)**: bloquea en `rubenhiguita.dev` todo método distinto de `GET`, `HEAD`, `OPTIONS`.
3. **Path traversal y null-byte (`block`)**: inspecciona `http.request.uri.path`, `raw.http.request.uri.path`, `http.request.uri.query` y `raw.http.request.uri` frente a `..`, `../`, `..\\`, `%2e%2e` y `%00`.

### Rate Limiting (`http_ratelimit`, 1/1 Free Tier)
- **Ruta**: `starts_with(http.request.uri.path, "/api/")`
- **Umbral**: `30 req / 10 s` por `["cf.colo.id", "ip.src"]`, `mitigation_timeout: 10s`, acción `block` (`HTTP 429`).

---

## 4. Email Profesional Propio (`@rubenhiguita.dev`)

### Recepción (Cloudflare Email Routing — Activo)
- **Estado**: habilitado y sincronizado (`MX`: `route1/2/3.mx.cloudflare.net`, `SPF`: `v=spf1 include:_spf.mx.cloudflare.net ~all`, `DKIM`: `cf2024-1._domainkey`).
- **Destino verificado**: `higuitaruben1989@gmail.com`.
- **Alias activos (`forward`)**:
  - `contact@rubenhiguita.dev`
  - `ruben@rubenhiguita.dev`
  - `security@rubenhiguita.dev`
- **Catch-all**: desactivado con acción `drop`.
- **DMARC estricto (`_dmarc.rubenhiguita.dev`)**:
  `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:contact@rubenhiguita.dev`

### Envío Saliente (En espera — Solo recepción por ahora)
- Cuando se active el envío saliente desde `@rubenhiguita.dev`, el plan acordado es **Resend** usando subdominio dedicado `send.rubenhiguita.dev` (sin alterar los `MX` apex de Cloudflare Email Routing) + **DKIM alineado** verificado antes de enviar ningún correo, preservando `_dmarc` en `p=reject`.

---

## 5. Observabilidad Nativa y Cero Terceros (Zero Third-Party)

- **Telemetría activa**: **Cloudflare Zone Analytics** + **Workers Logs y Traces** (`observability.enabled: true`, `logs.enabled: true`, `traces.enabled: true` en `wrangler.jsonc`) con logging estructurado JSON en `src/worker.ts`, 100% en el edge y sin cookies ni JavaScript de terceros.
- **Zero Third-Party Runtime**: tipografías variables `.woff2` (`Cinzel`, `Inter`, `JetBrains Mono`) e iconos SVG (`assets/images/icons.svg`) auto-alojados en el propio edge con `Cache-Control: immutable`, permitiendo **CSP Nivel 3 estricta** (`default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; script-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`) sin `'unsafe-inline'`.

---

## 6. Infraestructura como Código (OpenTofu + Cloudflare Provider v5)

La configuración perimetral de Fase A y la plantilla opt-in de R2 (Fase B) están versionadas declarativamente en [`infra/cloudflare/`](../infra/cloudflare/README.md) usando **OpenTofu (`>= 1.8.0`)** y **Cloudflare Provider v5 (`~> 5.0`)**:

- **Archivos gestionados**:
  - `versions.tf`: restricciones de OpenTofu/provider y plantilla opcional de estado remoto en R2 (S3-compatible).
  - `variables.tf`: `cloudflare_account_id`, `cloudflare_zone_id`, `email_routing_destination` (todos `sensitive = true`, sin valores por defecto ni literales en Git), `domain` (`rubenhiguita.dev`), `enable_r2_files`, `enable_status_kv` y `enable_telemetry_d1` (todos `false` por defecto).
  - `dns.tf`: `www` `AAAA 100::` (`proxied`), registros `CAA` en `@` (`issue` e `issuewild` para `letsencrypt.org` y `pki.goog`) y `_dmarc` `TXT` estricto. Los registros `MX`/`SPF`/`DKIM` gestionados automáticamente por Cloudflare Email Routing quedan excluidos para evitar colisiones con la API (error `1046`).
  - `rules.tf`: `cloudflare_ruleset` para redirect dinámico `www` → apex (`301`), 3 reglas WAF custom (3/5 Free Tier) y 1 regla Rate Limiting `/api/*` (`30 req / 10s`, 1/1 Free Tier).
  - `email_routing.tf`: reglas `forward` para `contact@`, `ruben@` y `security@rubenhiguita.dev` hacia `var.email_routing_destination`, más catch-all `drop` (`enabled = false`).
  - `r2.tf`: `cloudflare_r2_bucket` (`rubenhiguita-files`, `location = "WEUR"`) y `cloudflare_r2_custom_domain` (`files.rubenhiguita.dev`, `min_tls = "1.3"`), condicionados a `count = var.enable_r2_files ? 1 : 0`.
  - `kv.tf`: `cloudflare_workers_kv_namespace` (`rubenhiguita-status`) y output `status_kv_namespace_id` para historial de `/api/status`, condicionado a `count = var.enable_status_kv ? 1 : 0` (namespace live activo y vinculado como `STATUS_KV` en `wrangler.jsonc`; listo para importación brownfield vía `imports.tf`).
  - `d1.tf`: `cloudflare_d1_database` (`rubenhiguita-telemetry`, `primary_location_hint = "weur"`, `read_replication.mode = "disabled"`) para el Worker aislado `telemetry.rubenhiguita.dev`, condicionado a `count = var.enable_telemetry_d1 ? 1 : 0`.
  - `imports.tf`: plantillas de importación brownfield con sintaxis v5 para adoptar los recursos vivos sin recrearlos ni introducir IDs en Git.
- **Validación automática en CI (`.github/workflows/infra-plan.yml`)**:
  - Se dispara en Pull Requests que toquen `infra/**` o `.github/workflows/infra-plan.yml` y en `workflow_dispatch`.
  - `permissions: {}` global (`contents: read` en job), acciones fijadas por commit SHA completo (`actions/checkout`, `opentofu/setup-opentofu` con OpenTofu `1.13.12`).
  - Ejecuta `tofu fmt -check -diff -recursive infra`, `tofu -chdir=infra/cloudflare init -backend=false -input=false`, `tofu -chdir=infra/cloudflare validate` y un guard de higiene que impide correos personales, IDs o tokens hardcodeados en `*.tf`.
- **Adopción y detección de drift local**: exportar `CLOUDFLARE_API_TOKEN`, `TF_VAR_cloudflare_account_id`, `TF_VAR_cloudflare_zone_id` y `TF_VAR_email_routing_destination`, importar los recursos existentes siguiendo `infra/cloudflare/imports.tf` y ejecutar `tofu -chdir=infra/cloudflare plan` para verificar drift cero.

---

## 7. Política Estricta de Límite Gratuito (`0 €/mes`) y R2 (`files.rubenhiguita.dev` — Activo)

### A. Política Obligatoria de Coste `0 €` (Regla de Proyecto)
Todo el stack de `rubenhiguita.dev` **debe mantenerse siempre dentro de las cuotas gratuitas de Cloudflare**:

| Servicio | Cuota Gratuita Mensual | Salvaguarda Aplicada |
| :--- | :--- | :--- |
| **R2 Storage (`Standard`)** | **`10 GB-month / mes`** | Solo clase `Standard` (**prohibido `InfrequentAccess`**, que cobra recuperación `$0.01/GB` y permanencia mínima 30 días). Uso actual: `< 100 KB` (`< 0.001%`). |
| **R2 Operaciones Clase A** *(escrituras/listados)* | **`1.000.000 / mes`** | Subidas únicamente manuales/CI al actualizar el CV o artefactos; cero bucles ni listados automáticos. |
| **R2 Operaciones Clase B** *(lecturas)* | **`10.000.000 / mes`** | `Cache-Control: public, max-age=86400, stale-while-revalidate=604800` en cada objeto + dominio `r2.dev` desactivado (`enabled: false`). El Cron de estado añade `~2.880` checks `HEAD`/mes (`~0,03%`). |
| **R2 Egress (ancho de banda saliente)** | **Gratis ilimitado** | `0 €` independientemente del volumen servido. |
| **Workers KV (`rubenhiguita-status`, activo — `STATUS_KV`)** | **`1.000` writes/día · `100.000` reads/día · `1 GB`** | Vinculado como `STATUS_KV` en `wrangler.jsonc`. Cron `*/15 * * * *` = **`96 writes/día`** (`9,6%` del límite). **0 writes** en peticiones de usuario. |
| **D1 (`rubenhiguita-telemetry`, opt-in)** | **`5 GB` storage · `5M` reads/día · `100K` writes/día** | `read_replication.mode = "disabled"`; aislado en `telemetry.rubenhiguita.dev` (`workers/telemetry/`). |
| **WAF / Rate Limit / DNS / Email Routing** | `3/5` WAF, `1/1` Rate Limit | Sin add-ons de pago, sin Web Analytics JS, sin Queues/Hyperdrive de pago. |

> **Recomendación operativa**: configurar en *Cloudflare Dashboard → Manage Account → Notifications* una alerta de **Usage Based Billing** en umbral bajo (p. ej. `$0.01` o `$1`) para recibir aviso inmediato si algún día el consumo se acercara a la cuota gratuita.

### B. CDN de CV y Artefactos (`files.rubenhiguita.dev` con Cloudflare R2 — Activo)
- **Bucket**: `rubenhiguita-files` (`location: WEUR`, `storage_class: Standard`, `jurisdiction: default`).
- **Custom Domain**: `https://files.rubenhiguita.dev` (`minTLS: 1.3`, `enabled: true`).
- **Dominio gestionado `r2.dev`**: **desactivado** (`enabled: false`) para evitar exposición duplicada sin control de caché/reglas de zona.
- **Objetos publicados**:
  - `cv-ruben-higuita.pdf` (`Content-Type: application/pdf`, `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`).
  - `SHA256SUMS` (`Content-Type: text/plain; charset=utf-8`, hash SHA-256 `6ed92ea46cdedeab274fe2eeb459513e854b86ab1a197576c8679e36954d2c4f`).
- **Redirect canónico**: `/cv` en `_redirects` redirige `302` → `https://files.rubenhiguita.dev/cv-ruben-higuita.pdf` (manteniendo copia estática de verificación en `/assets/docs/SHA256SUMS` y `/assets/docs/cv-ruben-higuita.pdf`).
- **Actualización de CV (sin exceder cuotas)**:
  ```bash
  npx wrangler r2 object put rubenhiguita-files/cv-ruben-higuita.pdf \
    --file=assets/docs/cv-ruben-higuita.pdf \
    --content-type="application/pdf" \
    --cache-control="public, max-age=86400, stale-while-revalidate=604800" --remote
  npx wrangler r2 object put rubenhiguita-files/SHA256SUMS \
    --file=dist/assets/docs/SHA256SUMS \
    --content-type="text/plain; charset=utf-8" \
    --cache-control="public, max-age=86400, stale-while-revalidate=604800" --remote
  ```

### C. Homelab / SSH Seguro sin Puertos Abiertos (`lab.rubenhiguita.dev` / `ssh.rubenhiguita.dev` — En espera)
1. Activar **Cloudflare Zero Trust Free** (hasta 50 usuarios, 0 €).
2. Crear túnel gestionado (`cloudflared`) e instalarlo como servicio `systemd` en el host Linux destino.
3. Proteger los hostnames con **Cloudflare Access** restringido exclusivamente al correo autorizado (OTP o GitHub IdP) y Browser-rendered SSH si se habilita SSH.

---

## 8. Capacidades Edge Free Tier (`0 €`) — APIs, Feeds, Status, Wasm Lab & Telemetría Aislada

### A. Edge APIs & Atom Feeds (Read-Only)
- **APIs públicas**:
  - `GET /api/whoami` y `GET /ip`: diagnóstico de red/egress en el edge (IP cliente, metadatos Cloudflare).
  - `GET /api/notes`: índice JSON de notas técnicas.
  - `GET /api/status`: estado actual e historial de checks leído desde KV (**0 writes** en tráfico de usuario).
- **Atom Feeds**:
  - `/notes/feed.xml` (ES) y `/en/notes/feed.xml` (EN).

### B. Status Page + KV Cron Trigger
- **Frecuencia**: `*/15 * * * *` (`96` ejecuciones/día).
- **Consumo Workers KV**: `96 writes/día` (**`9,6%`** del límite Free Tier de `1.000 writes/día`); `0` escrituras disparadas por peticiones HTTP externas.
- **Consumo R2 asociado**: `~2.880` comprobaciones `HEAD` (Clase B) al mes frente a `10.000.000` gratuitas (`~0,03%`).
- **Infraestructura**: namespace `rubenhiguita-status` **activo** y vinculado como `STATUS_KV` en `wrangler.jsonc` (sin IDs de cuenta, tokens ni secretos extra en documentación; presupuesto `96 writes/día = 9.6%` del Free Tier de `1.000 writes/día`). En OpenTofu (`infra/cloudflare/kv.tf`), `enable_status_kv` permanece en `false` por defecto hasta ejecutar la importación brownfield usando la plantilla `cloudflare_workers_kv_namespace.status[0]` de `infra/cloudflare/imports.tf`.

### C. WebAssembly Systems Lab (`/lab/wasm-can/`)
- **Módulo**: Rust `no_std` compilado a WebAssembly con huella `< 8 KiB`.
- **Seguridad**: reutiliza la política existente `LAB_CONTENT_SECURITY_POLICY` en `src/headers.ts` / `src/worker.ts` sin relajar la CSP estricta del resto del sitio.

### D. Worker de Telemetría Aislado Opcional (`workers/telemetry/`)
- **Hostname dedicado**: `telemetry.rubenhiguita.dev` (totalmente separado del apex `rubenhiguita.dev`, que permanece **estrictamente read-only** bajo **WAF Rule #2**).
- **Base de datos**: D1 `rubenhiguita-telemetry` (`5 GB` Free Tier, `infra/cloudflare/d1.tf`, `enable_telemetry_d1 = false` por defecto).
- **Endpoints** (ver [`workers/telemetry/README.md`](../workers/telemetry/README.md)):
  - `POST /ingest`: cuerpo máximo `16 KiB`, validación estricta JSON, inserciones parametrizadas en D1, autenticado con `X-Aegis-Timestamp` (ventana anti-replay **`±60 s`**) y `X-Aegis-Signature` (**HMAC-SHA256** sobre `<ts>.<rawBody>`, secreto `AEGIS_INGEST_SECRET` vía `wrangler secret put`).
  - `GET` / `HEAD /summary`: resumen agregado público read-only (`Cache-Control: public, max-age=60`).

---

## 9. Verificación Externa Post-Deploy

```bash
# 1. CLI Dossier (sin cabecera Link) y HTML (con Link Early Hints y sin X-Robots-Tag)
curl -sI -A "curl/8.5.0" https://rubenhiguita.dev/
curl -sI -A "Mozilla/5.0" https://rubenhiguita.dev/ | grep -iE "^http/|^link:|^x-robots-tag:|^strict-transport|^vary:"

# 2. Telemetría CI en vivo
curl -s https://rubenhiguita.dev/api/ci | python3 -m json.tool

# 3. Nuevas Edge APIs, Atom feeds y Wasm Systems Lab
curl -s -o /dev/null -w "api/whoami    -> %{http_code}\n" https://rubenhiguita.dev/api/whoami
curl -s -o /dev/null -w "ip            -> %{http_code}\n" https://rubenhiguita.dev/ip
curl -s -o /dev/null -w "api/notes     -> %{http_code}\n" https://rubenhiguita.dev/api/notes
curl -s -o /dev/null -w "api/status    -> %{http_code}\n" https://rubenhiguita.dev/api/status
curl -s -o /dev/null -w "feed-es       -> %{http_code}\n" https://rubenhiguita.dev/notes/feed.xml
curl -s -o /dev/null -w "feed-en       -> %{http_code}\n" https://rubenhiguita.dev/en/notes/feed.xml
curl -sI https://rubenhiguita.dev/lab/wasm-can/ | grep -iE "^http/|^content-security-policy:"
# (Opcional, solo si workers/telemetry está desplegado)
curl -s -o /dev/null -w "telemetry     -> %{http_code}\n" https://telemetry.rubenhiguita.dev/summary

# 4. WAF Custom Rules (esperado: 403 en probes, 200 en /.well-known/security.txt)
curl -s -o /dev/null -w "wp-login   -> %{http_code}\n" https://rubenhiguita.dev/wp-login.php
curl -s -o /dev/null -w ".env       -> %{http_code}\n" https://rubenhiguita.dev/.env
curl -s -o /dev/null -w ".git/HEAD  -> %{http_code}\n" https://rubenhiguita.dev/.git/HEAD
curl -s -o /dev/null -w "POST /     -> %{http_code}\n" -X POST https://rubenhiguita.dev/
curl -s -o /dev/null -w "traversal  -> %{http_code}\n" --path-as-is "https://rubenhiguita.dev/../etc/passwd"
curl -s -o /dev/null -w "well-known -> %{http_code}\n" https://rubenhiguita.dev/.well-known/security.txt

# 5. Rate Limiting en /api/* (30 req / 10s -> últimos deben responder 429)
seq 1 35 | xargs -P 10 -I{} curl -s -o /dev/null -w "%{http_code}\n" https://rubenhiguita.dev/api/nonexistent | sort | uniq -c

# 6. DNSSEC, CAA y DMARC
dig +short rubenhiguita.dev DS @1.1.1.1
dig +short rubenhiguita.dev CAA @1.1.1.1
dig +short _dmarc.rubenhiguita.dev TXT @1.1.1.1
```
