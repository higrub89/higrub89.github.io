import { SECURITY_HEADERS } from "./headers";

export type Lang = "es" | "en";

export interface RepoCiStatus {
  id: string;
  repo: string;
  status: string;
  conclusion: string | null;
  branch?: string;
  commit?: string | null;
  updatedAt?: string;
  httpStatus?: number;
  url: string;
}

const ANSI = {
  gold: "\x1b[38;2;197;168;128m",
  green: "\x1b[38;2;74;222;128m",
  red: "\x1b[38;2;248;113;113m",
  amber: "\x1b[38;2;245;158;11m",
  blue: "\x1b[38;2;96;165;250m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
  reset: "\x1b[0m",
} as const;

function formatCiTag(ci: RepoCiStatus | undefined, lang: Lang): string {
  if (!ci) {
    return "";
  }
  if (ci.conclusion === "success") {
    const label = lang === "es" ? "CI CORRECTO" : "CI PASSING";
    return ` ${ANSI.green}[${label}]${ANSI.reset}`;
  }
  if (ci.conclusion === "failure") {
    const label = lang === "es" ? "CI FALLIDO" : "CI FAILING";
    return ` ${ANSI.red}[${label}]${ANSI.reset}`;
  }
  if (ci.status === "in_progress" || ci.status === "queued") {
    const label = lang === "es" ? "CI EN CURSO" : "CI RUNNING";
    return ` ${ANSI.blue}[${label}]${ANSI.reset}`;
  }
  const label = lang === "es" ? "CI SIN DATOS" : "CI UNKNOWN";
  return ` ${ANSI.amber}[${label}]${ANSI.reset}`;
}

export function renderCliDossier(
  lang: Lang,
  ciMap?: ReadonlyMap<string, RepoCiStatus>
): Response {
  const isEs = lang === "es";

  const subtitle = isEs
    ? "Ingeniero de Sistemas · C/C++ de Bajo Nivel, POSIX y Software Embebido"
    : "Systems Engineer · Low-Level C/C++, POSIX & Embedded Software";

  const locationLine = isEs
    ? "MADRID, ES · RED 42 · GRUPO SONOVISION (ILS)"
    : "MADRID, ES · 42 NETWORK · SONOVISION GROUP (ILS)";

  const stackHeading = isEs ? "[TECNOLOGÍAS BASE]" : "[CORE STACK]";
  const arsenalHeading = isEs ? "[ARSENAL OPERATIVO]" : "[OPERATIONAL ARSENAL]";
  const linksHeading = isEs ? "[PUNTOS DE ACCESO Y ENLACES]" : "[ENDPOINTS & LINKS]";

  const tip = isEs
    ? "Consejo: curl -s https://rubenhiguita.dev/api/ci | jq ."
    : "Tip: curl -s https://rubenhiguita.dev/api/ci | jq .";

  const lines = [
    "",
    `${ANSI.gold}${ANSI.bold}  RUBÉN DARÍO HIGUITA RUBIO${ANSI.reset}`,
    `${ANSI.dim}  ${subtitle}${ANSI.reset}`,
    `${ANSI.gold}  ──────────────────────────────────────────────────────────────${ANSI.reset}`,
    `  ${ANSI.green}●${ANSI.reset} ${locationLine}`,
    "",
    `${ANSI.gold}  ${stackHeading}${ANSI.reset}`,
    "  C (C99/C11) · C++ (C++98/C++20) · POSIX.1-2017 · pthreads · epoll",
    "  Valgrind (memcheck/helgrind) · ASan · TSan · Docker · GNU Make",
    "",
    `${ANSI.gold}  ${arsenalHeading}${ANSI.reset}`,
    isEs
      ? `  • Webserv        https://rubenhiguita.dev/proyectos/webserv/      (C++98 · epoll)${formatCiTag(ciMap?.get("webserv"), lang)}`
      : `  • Webserv        https://rubenhiguita.dev/en/projects/webserv/    (C++98 · epoll)${formatCiTag(ciMap?.get("webserv"), lang)}`,
    isEs
      ? `  • Inception      https://rubenhiguita.dev/proyectos/inception/    (Docker · TLSv1.3)${formatCiTag(ciMap?.get("inception"), lang)}`
      : `  • Inception      https://rubenhiguita.dev/en/projects/inception/  (Docker · TLSv1.3)${formatCiTag(ciMap?.get("inception"), lang)}`,
    isEs
      ? `  • Minishell      https://rubenhiguita.dev/proyectos/minishell/    (C99 · AST · IPC)${formatCiTag(ciMap?.get("minishell"), lang)}`
      : `  • Minishell      https://rubenhiguita.dev/en/projects/minishell/  (C99 · AST · IPC)${formatCiTag(ciMap?.get("minishell"), lang)}`,
    isEs
      ? `  • Philosophers   https://rubenhiguita.dev/proyectos/philosophers/ (C99 · pthreads · TSan)${formatCiTag(ciMap?.get("philosophers"), lang)}`
      : `  • Philosophers   https://rubenhiguita.dev/en/projects/philosophers/ (C99 · pthreads · TSan)${formatCiTag(ciMap?.get("philosophers"), lang)}`,
    "",
    `${ANSI.gold}  ${linksHeading}${ANSI.reset}`,
    "  Web (ES)   https://rubenhiguita.dev/",
    "  Web (EN)   https://rubenhiguita.dev/en/",
    isEs
      ? "  Lab 3D     https://rubenhiguita.dev/lab/"
      : "  3D Lab     https://rubenhiguita.dev/en/lab/",
    isEs
      ? "  Casa Cali  https://rubenhiguita.dev/lab/casa-cali/"
      : "  Casa Cali  https://rubenhiguita.dev/en/lab/casa-cali/",
    isEs
      ? "  Blueprint  https://rubenhiguita.dev/lab/blueprint/"
      : "  Blueprint  https://rubenhiguita.dev/en/lab/blueprint/",
    isEs
      ? "  Notas      https://rubenhiguita.dev/notes/"
      : "  Notes      https://rubenhiguita.dev/en/notes/",
    "  CV (PDF)   https://rubenhiguita.dev/cv",
    "  SHA-256    https://rubenhiguita.dev/assets/docs/SHA256SUMS",
    "  CI JSON    https://rubenhiguita.dev/api/ci",
    isEs
      ? "  Perfil     https://rubenhiguita.dev/api/profile?lang=es"
      : "  Profile    https://rubenhiguita.dev/api/profile?lang=en",
    isEs
      ? "  Salud Edge https://rubenhiguita.dev/api/health"
      : "  Edge Check https://rubenhiguita.dev/api/health",
    "  GitHub     https://rubenhiguita.dev/gh",
    "  LinkedIn   https://rubenhiguita.dev/li",
    isEs
      ? "  Claves SSH https://rubenhiguita.dev/keys"
      : "  SSH Keys   https://rubenhiguita.dev/keys",
    isEs
      ? "  Correo     contact@rubenhiguita.dev"
      : "  Email      contact@rubenhiguita.dev",
    "",
    `${ANSI.dim}  ${tip}${ANSI.reset}`,
    "",
  ];

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      Vary: "Accept, User-Agent",
      ...SECURITY_HEADERS,
    },
  });
}

export function buildJsonProfile(lang: Lang): Record<string, unknown> {
  const isEs = lang === "es";

  return {
    $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
    basics: {
      name: "Rubén Darío Higuita Rubio",
      label: isEs
        ? "Ingeniero de Sistemas · Software de Bajo Nivel y Embebido"
        : "Systems Engineer · Low-Level & Embedded Software",
      email: "contact@rubenhiguita.dev",
      url: isEs ? "https://rubenhiguita.dev/" : "https://rubenhiguita.dev/en/",
      summary: isEs
        ? "Ingeniero de Sistemas especializado en C/C++ de bajo nivel, primitivas del kernel POSIX, gestión determinista de memoria y software embebido."
        : "Systems Engineer specializing in Low-Level C/C++, POSIX kernel primitives, deterministic memory management, and embedded software.",
      location: {
        city: "Madrid",
        countryCode: "ES",
      },
      profiles: [
        {
          network: "GitHub",
          username: "higrub89",
          url: "https://github.com/higrub89",
        },
        {
          network: "LinkedIn",
          username: "rubenhiguita",
          url: "https://www.linkedin.com/in/rubenhiguita",
        },
      ],
    },
    education: [
      {
        institution: "42 Madrid (Fundación Telefónica / 42 Network)",
        area: isEs
          ? "Programación de Sistemas en C/C++, UNIX, Redes e Infraestructura"
          : "Systems Programming in C/C++, UNIX Internals, Networking & Infrastructure",
      },
      {
        institution: "CIPFPD La Rioja",
        area: isEs
          ? "Desarrollo de Aplicaciones Multiplataforma (DAM)"
          : "Cross-Platform Application Development (DAM)",
      },
    ],
    projects: [
      {
        name: "Webserv",
        url: isEs
          ? "https://rubenhiguita.dev/proyectos/webserv/"
          : "https://rubenhiguita.dev/en/projects/webserv/",
        repository: "https://github.com/higrub89/webserv",
        description: isEs
          ? "Servidor HTTP/1.1 asíncrono y determinista en C++98 canónico con multiplexación epoll/select y cero fugas de descriptores."
          : "Asynchronous, deterministic HTTP/1.1 server in canonical C++98 with epoll/select multiplexing and zero descriptor leaks.",
        keywords: ["C++98", "epoll", "POSIX", "TCP/IP", "Valgrind"],
      },
      {
        name: "Inception",
        url: isEs
          ? "https://rubenhiguita.dev/proyectos/inception/"
          : "https://rubenhiguita.dev/en/projects/inception/",
        repository: "https://github.com/higrub89/inception",
        description: isEs
          ? "Infraestructura contenerizada multicapa (NGINX TLSv1.3, WordPress-FPM, MariaDB) en redes puente aisladas."
          : "Multi-tier containerized production infrastructure (NGINX TLSv1.3, WordPress-FPM, MariaDB) over isolated Docker bridge networks.",
        keywords: ["Docker", "NGINX", "TLSv1.3", "MariaDB"],
      },
      {
        name: "Minishell POSIX",
        url: isEs
          ? "https://rubenhiguita.dev/proyectos/minishell/"
          : "https://rubenhiguita.dev/en/projects/minishell/",
        repository: "https://github.com/higrub89/minishell",
        description: isEs
          ? "Intérprete de comandos UNIX en C con parser AST, tuberías IPC, manejo seguro de señales y gestión estricta de descriptores."
          : "UNIX command interpreter in C featuring an AST parser, IPC pipes, signal-safe handling, and strict descriptor lifecycle management.",
        keywords: ["C", "AST", "POSIX", "IPC", "Signals"],
      },
      {
        name: "Philosophers",
        url: isEs
          ? "https://rubenhiguita.dev/proyectos/philosophers/"
          : "https://rubenhiguita.dev/en/projects/philosophers/",
        repository: "https://github.com/higrub89/philosophers",
        description: isEs
          ? "Simulación concurrente en C con pthreads y mutexes finos verificada bajo ThreadSanitizer y Helgrind."
          : "Concurrent simulation in C with POSIX threads and fine-grained mutex locking, verified deadlock-free under ThreadSanitizer and Helgrind.",
        keywords: ["C", "pthreads", "Mutex", "ThreadSanitizer", "Helgrind"],
      },
    ],
    skills: [
      {
        name: isEs ? "Sistemas Base y Estándares" : "Core Systems & Standards",
        keywords: ["C99/C11", "C++98/C++20", "POSIX.1-2017", "MISRA-C", "x86/ARM"],
      },
      {
        name: isEs ? "Concurrencia y Protocolos" : "Concurrency & Protocols",
        keywords: ["pthreads", "epoll", "Non-blocking Sockets", "IPC", "TCP/IP", "TLSv1.3"],
      },
      {
        name: isEs ? "Verificación y Herramientas" : "Verification & Toolchain",
        keywords: ["Valgrind", "ASan", "TSan", "GDB", "strace", "GNU Make", "Docker"],
      },
    ],
    meta: {
      canonical: `https://rubenhiguita.dev/api/profile?lang=${lang}`,
      language: lang,
      endpoints: {
        ci: "https://rubenhiguita.dev/api/ci",
        health: "https://rubenhiguita.dev/api/health",
        lab: isEs ? "https://rubenhiguita.dev/lab/" : "https://rubenhiguita.dev/en/lab/",
        casaCali: isEs ? "https://rubenhiguita.dev/lab/casa-cali/" : "https://rubenhiguita.dev/en/lab/casa-cali/",
        blueprint: isEs ? "https://rubenhiguita.dev/lab/blueprint/" : "https://rubenhiguita.dev/en/lab/blueprint/",
        notes: isEs ? "https://rubenhiguita.dev/notes/" : "https://rubenhiguita.dev/en/notes/",
        cv: "https://rubenhiguita.dev/cv",
        cvSha256: "https://rubenhiguita.dev/assets/docs/SHA256SUMS",
        sshKeys: "https://rubenhiguita.dev/keys",
      },
    },
  };
}
