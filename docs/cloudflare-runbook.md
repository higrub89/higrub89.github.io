# Runbook Operativo: Explotación Integral de `rubenhiguita.dev` en Cloudflare

Este runbook documenta la configuración real desplegada en Cloudflare (Free Tier = **0 €**) para `rubenhiguita.dev` (Fase A activa) y los componentes planificados en espera (Fase B).

---

## 1. Despliegue, CI/CD & PR Previews (Activo)

### CI/CD en GitHub Actions (`.github/workflows/deploy.yml`)
- **Wrangler fijado**: versión exacta `4.176.0` en todos los jobs (`verify`, `preview`, `deploy`).
- **Secrets requeridos en GitHub** (*Settings → Secrets and variables → Actions*):
  - `CLOUDFLARE_API_TOKEN` (plantilla *Edit Cloudflare Workers*, acotado a cuenta + zona `rubenhiguita.dev`)
  - `CLOUDFLARE_ACCOUNT_ID`
- **Secret de Producción en Cloudflare Worker** (`rubenhiguita-dev`):
  - `GITHUB_TOKEN` (Fine-grained PAT solo lectura pública) para elevar `/api/ci` de 60 a 5.000 req/h con Edge Cache de `900s`.
- **Job `verify`**: valida sintaxis de `src/worker.js`, ausencia de referencias legacy (`higrub89.github.io`, `hotmail.com`), paridad de `?v=` de `/assets/css/obsidian.css` entre `index.html`, `en/index.html` y `src/worker.js`, dry-run del bundle y smoke tests en `wrangler dev` (incluidos `Link` Early Hints solo en `text/html` y `X-Robots-Tag: noindex, nofollow` en `*.workers.dev`).
- **Job `preview` (Pull Requests internos)**:
  - Guard estricto contra forks (`github.event.pull_request.head.repo.full_name == github.repository`).
  - Publica `npx wrangler versions upload --preview-alias "pr-<N>"` con `X-Robots-Tag: noindex, nofollow` aplicado por `src/worker.js` en todo hostname `*.workers.dev`.
  - Ejecuta smoke checks de CLI dossier, cabeceras y diagnóstico no bloqueante de `/api/ci` (reportando `conclusion`/`httpStatus` sin asumir acceso al `GITHUB_TOKEN` de Producción) y comenta/actualiza el enlace en el PR.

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
- **Early Hints (`103`)**: `on`, emparejado con la cabecera `Link` emitida por `src/worker.js` exclusivamente en respuestas `text/html` (preload de `/assets/css/obsidian.css?v=...` y preconnect a fuentes/iconos).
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

## 5. Observabilidad Nativa (Sin Web Analytics JS)

- **Telemetría activa**: **Cloudflare Zone Analytics** + **Workers Observability** (`observability.enabled: true` en `wrangler.jsonc`), ambos 100% en el edge y sin inyectar JavaScript ni cookies en el cliente.
- **Web Analytics JS omitido deliberadamente**: no se inyecta `static.cloudflareinsights.com` para mantener `script-src 'self'` y `connect-src 'self'` sin excepciones de analítica de terceros.
- **Activos externos actuales en HTML**: `index.html` y `en/index.html` siguen cargando hojas de estilo y fuentes desde `https://fonts.googleapis.com` / `https://fonts.gstatic.com` y `https://cdnjs.cloudflare.com` (Font Awesome), reflejados explícitamente en las directivas `style-src` y `font-src` de la CSP en `src/worker.js` y `_headers`.

---

## 6. Subdominios de Alto Valor — Fase B (Planificados / En espera)

### A. CDN de CV y Binarios (`files.rubenhiguita.dev` con Cloudflare R2 — En espera)
1. Activar **R2 Object Storage** en Cloudflare Dashboard (10 GB/mes gratis y **0 € de egress**).
2. Crear bucket `rubenhiguita-files` (`locationHint: weur`) y conectar Custom Domain `files.rubenhiguita.dev` (`minTLS: 1.3`).
3. Subir `cv.pdf` con `Content-Type: application/pdf` y añadir en `_redirects`:
   `/cv https://files.rubenhiguita.dev/cv.pdf 302`

### B. Homelab / SSH Seguro sin Puertos Abiertos (`lab.rubenhiguita.dev` / `ssh.rubenhiguita.dev` — En espera)
1. Activar **Cloudflare Zero Trust Free** (hasta 50 usuarios, 0 €).
2. Crear túnel gestionado (`cloudflared`) e instalarlo como servicio `systemd` en el host Linux destino.
3. Proteger los hostnames con **Cloudflare Access** restringido exclusivamente a `higuitaruben1989@gmail.com` (OTP o GitHub IdP) y Browser-rendered SSH si se habilita SSH.

---

## 7. Verificación Externa Post-Deploy

```bash
# 1. CLI Dossier (sin cabecera Link) y HTML (con Link Early Hints y sin X-Robots-Tag)
curl -sI -A "curl/8.5.0" https://rubenhiguita.dev/
curl -sI -A "Mozilla/5.0" https://rubenhiguita.dev/ | grep -iE "^http/|^link:|^x-robots-tag:|^strict-transport|^vary:"

# 2. Telemetría CI en vivo
curl -s https://rubenhiguita.dev/api/ci | python3 -m json.tool

# 3. WAF Custom Rules (esperado: 403 en probes, 200 en /.well-known/security.txt)
curl -s -o /dev/null -w "wp-login   -> %{http_code}\n" https://rubenhiguita.dev/wp-login.php
curl -s -o /dev/null -w ".env       -> %{http_code}\n" https://rubenhiguita.dev/.env
curl -s -o /dev/null -w ".git/HEAD  -> %{http_code}\n" https://rubenhiguita.dev/.git/HEAD
curl -s -o /dev/null -w "POST /     -> %{http_code}\n" -X POST https://rubenhiguita.dev/
curl -s -o /dev/null -w "traversal  -> %{http_code}\n" --path-as-is "https://rubenhiguita.dev/../etc/passwd"
curl -s -o /dev/null -w "well-known -> %{http_code}\n" https://rubenhiguita.dev/.well-known/security.txt

# 4. Rate Limiting en /api/* (30 req / 10s -> últimos deben responder 429)
seq 1 35 | xargs -P 10 -I{} curl -s -o /dev/null -w "%{http_code}\n" https://rubenhiguita.dev/api/nonexistent | sort | uniq -c

# 5. DNSSEC, CAA y DMARC
dig +short rubenhiguita.dev DS @1.1.1.1
dig +short rubenhiguita.dev CAA @1.1.1.1
dig +short _dmarc.rubenhiguita.dev TXT @1.1.1.1
```
