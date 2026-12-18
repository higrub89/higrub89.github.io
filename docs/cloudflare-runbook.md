# Runbook Operativo: Explotación Integral de `rubenhiguita.dev` en Cloudflare

Este runbook cubre las configuraciones en el Dashboard de Cloudflare (Free Tier = **0 €**) complementarias al código del repositorio.

---

## 1. Despliegue Inicial & CI/CD

### Opción A: CLI local (primer deploy inmediato)
```bash
npx wrangler login
npx wrangler deploy
```

### Opción B: GitHub Actions automático
1. En Cloudflare Dashboard → *My Profile → API Tokens → Create Token* → plantilla **Edit Cloudflare Workers**.
2. Copia el token y tu **Account ID** (barra lateral derecha de *Workers & Pages*).
3. En GitHub → *Settings → Secrets and variables → Actions* añade:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
4. (Opcional recomendado) En *Workers & Pages → rubenhiguita-dev → Settings → Variables and Secrets*, añade `GITHUB_TOKEN` (PAT fine-grained solo lectura pública o vacío) para elevar el límite de `/api/ci` de 60 a 5.000 req/h.

---

## 2. Redirect Canónico `www.rubenhiguita.dev` → `rubenhiguita.dev`

1. En **DNS → Records**, añade un registro proxied (nube naranja) para `www`:
   - Tipo: `AAAA` | Name: `www` | IPv6: `100::` | Proxy status: **Proxied**.
2. En **Rules → Redirect Rules → Create rule**:
   - Rule name: `Redirect www to apex`
   - Custom filter expression: `(http.host eq "www.rubenhiguita.dev")`
   - URL redirect: Type `Dynamic` | Expression: `concat("https://rubenhiguita.dev", http.request.uri.path)` | Status: `301` | Preserve query string: **ON**.

---

## 3. Endurecimiento DNS & SSL/TLS

1. **SSL/TLS → Overview**: fijar en **Full (Strict)**.
2. **SSL/TLS → Edge Certificates**:
   - **Always Use HTTPS**: ON
   - **Minimum TLS Version**: **TLS 1.3** (o TLS 1.2 si necesitas compatibilidad extrema; `.dev` moderno soporta TLS 1.3 sin problema)
   - **Automatic HTTPS Rewrites**: ON
   - **Enable HSTS**: `max-age=63072000`, Include subdomains: ON, Preload: ON (`.dev` ya está preloaded por Google).
3. **DNS → Settings → DNSSEC**: pulsar **Enable DNSSEC** (si el registrador es Cloudflare Registrar se configura automáticamente; si es externo, copiar el registro `DS` al registrador).
4. **DNS → Records (Registros CAA)**: restringir qué CAs pueden emitir certificados para tu dominio:
   - `CAA` `@` `0 issue "letsencrypt.org"`
   - `CAA` `@` `0 issue "pki.goog"`
   - `CAA` `@` `0 issuewild ";"` (bloquea wildcards no autorizados si solo emites bajo demanda, o usa `"pki.goog"` / `"letsencrypt.org"` si usas subdominios wildcard)

---

## 4. Email Profesional Propio (`@rubenhiguita.dev`)

### Recepción (Cloudflare Email Routing — Gratis)
1. Ir a **Email → Email Routing → Get started**.
2. Verificar tu buzón personal destino.
3. Crear las direcciones personalizadas:
   - `contact@rubenhiguita.dev` → buzón personal
   - `ruben@rubenhiguita.dev` → buzón personal
   - `security@rubenhiguita.dev` → buzón personal
4. Cloudflare añadirá automáticamente los registros `MX` y el registro `TXT` de **SPF**.

### Antispoofing Estricto (DMARC)
En **DNS → Records**, añade el registro TXT para `_dmarc`:
- Type: `TXT` | Name: `_dmarc`
- Content: `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:contact@rubenhiguita.dev`

*(Nota: si configuras envío saliente mediante un proveedor SMTP como Resend/Brevo free tier, recuerda añadir su `include:...` al registro SPF antes de pasar DMARC a `p=reject`.)*

---

## 5. Analítica Sin Cookies (Cloudflare Web Analytics)

1. Ir a **Analytics & Logs → Web Analytics → Add a site** → `rubenhiguita.dev`.
2. Si el dominio está proxied en Cloudflare, puedes activar el script automáticamente desde el servidor Edge sin modificar tu CSP ni inyectar trackers de terceros.

---

## 6. Subdominios de Alto Valor (0 € en Free Tier)

### A. CDN de CV y Binarios (`files.rubenhiguita.dev` con Cloudflare R2)
1. **R2 Object Storage → Create bucket** (p. ej. `rubenhiguita-files`).
2. **Settings → Custom Domains → Connect Domain**: `files.rubenhiguita.dev`.
3. Sube tu CV (`cv.pdf`) y añade en `_redirects`:
   `/cv https://files.rubenhiguita.dev/cv.pdf 302`
4. Beneficio: 10 GB gratis/mes y **0 € de egress** (sin cargos por transferencia).

### B. Homelab / SSH Seguro sin Puertos Abiertos (`lab.rubenhiguita.dev`)
1. **Zero Trust → Networks → Tunnels → Create a tunnel** (`cloudflared`).
2. Instala `cloudflared` como servicio systemd en tu máquina Linux/homelab.
3. Public Hostname: `lab.rubenhiguita.dev` → servicio local `http://localhost:8080` (o `ssh://localhost:22` con Browser Rendering SSH).
4. **Zero Trust → Access → Applications → Add an application**: protege `lab.rubenhiguita.dev` exigiendo login vía GitHub / OTP por email (gratis hasta 50 usuarios).

---

## 7. Verificación Externa Post-Deploy

```bash
# 1. CLI Dossier
curl https://rubenhiguita.dev

# 2. Telemetría CI en vivo
curl -s https://rubenhiguita.dev/api/ci | jq .

# 3. Aislamiento de archivos sensibles (todos deben ser 404)
curl -I https://rubenhiguita.dev/.git/HEAD
curl -I https://rubenhiguita.dev/wrangler.jsonc

# 4. DNSSEC, CAA y DMARC
dig +dnssec rubenhiguita.dev
dig CAA rubenhiguita.dev
dig TXT _dmarc.rubenhiguita.dev
```
