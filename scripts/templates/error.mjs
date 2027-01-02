export function render404(assets) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>404 · ENOENT — Rubén Darío Higuita</title>
    <meta name="robots" content="noindex, nofollow">
    <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32.png">
    <meta name="theme-color" content="#000000">
    <link rel="stylesheet" href="${assets.cssPath}" integrity="${assets.sri.css}">
</head>
<body class="error-page">
    <main class="error-panel">
        <div class="error-code">ERR_ENOENT (404) · RECURSO NO ENCONTRADO</div>
        <h1>Dirección no mapeada</h1>
        <p>La ruta solicitada no existe en <strong>rubenhiguita.dev</strong> o ha sido excluida de producción.</p>
        <div class="error-actions">
            <a href="/">Portafolio (ES)</a>
            <a href="/en/" lang="en">Portfolio (EN)</a>
            <a href="/cv">CV (PDF)</a>
            <a href="/gh">GitHub</a>
        </div>
    </main>
</body>
</html>
`;
}
