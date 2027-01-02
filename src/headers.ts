export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; media-src 'self'; script-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests; require-trusted-types-for 'script'; trusted-types 'none'",
};

export const LAB_CONTENT_SECURITY_POLICY =
  "default-src 'none'; style-src 'self' 'sha256-PXtZZkJMMyc18o/DN1ZEFOJ2qEGq95IQbVaJFMOXOb0='; font-src 'self'; img-src 'self' https://files.rubenhiguita.dev blob: data:; media-src 'self' https://files.rubenhiguita.dev; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' https://files.rubenhiguita.dev blob: data:; worker-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests";

export function isLabPath(pathname: string): boolean {
  return (
    pathname === "/lab" ||
    pathname === "/lab/" ||
    pathname.startsWith("/lab/") ||
    pathname === "/en/lab" ||
    pathname === "/en/lab/" ||
    pathname.startsWith("/en/lab/")
  );
}

export function withHostPolicy(response: Response, hostname: string): Response {
  if (!hostname.endsWith(".workers.dev")) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function applySecurityHeaders(
  response: Response,
  extraHeaders: Record<string, string> = {}
): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  for (const [key, value] of Object.entries(extraHeaders)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
