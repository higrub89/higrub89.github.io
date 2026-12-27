import profileData from "../content/profile.data.json";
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

interface LocalizedText {
  es: string;
  en: string;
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

function pick(text: LocalizedText, lang: Lang): string {
  return text[lang];
}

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

function resolveEndpoints(lang: Lang): Record<string, string> {
  const origin = profileData.origin;
  const prefix = lang === "es" ? "" : "/en";
  return {
    ci: profileData.endpoints.ci,
    health: profileData.endpoints.health,
    lab: pick(profileData.endpoints.lab, lang),
    casaCali: pick(profileData.endpoints.casaCali, lang),
    blueprint: pick(profileData.endpoints.blueprint, lang),
    wasmCan: `${origin}${prefix}/lab/wasm-can/`,
    notes: pick(profileData.endpoints.notes, lang),
    notesFeed: `${origin}${prefix}/notes/feed.xml`,
    tools: `${origin}${prefix}/tools/`,
    resume: pick(profileData.endpoints.resume, lang),
    status: `${origin}${prefix}/status/`,
    cv: profileData.endpoints.cv,
    cvSha256: profileData.endpoints.cvSha256,
    sshKeys: profileData.endpoints.sshKeys,
    whoami: `${origin}/api/whoami`,
    notesApi: `${origin}/api/notes`,
    statusApi: `${origin}/api/status`,
  };
}

const CLI_PROJECT_SUMMARY: Record<string, { label: string; spec: string }> = {
  webserv: { label: "Webserv", spec: "C++98 · epoll" },
  inception: { label: "Inception", spec: "Docker · TLSv1.3" },
  minishell: { label: "Minishell", spec: "C99 · AST · IPC" },
  philosophers: { label: "Philosophers", spec: "C99 · pthreads · TSan" },
  aegis: { label: "AEGIS", spec: "C17 · Rust no_std · DO-178C" },
  cctg: { label: "CCTG", spec: "C++17 · SocketCAN · MQTT" },
};

export function renderCliDossier(
  lang: Lang,
  ciMap?: ReadonlyMap<string, RepoCiStatus>
): Response {
  const isEs = lang === "es";
  const endpoints = resolveEndpoints(lang);

  const subtitle = pick(profileData.basics.label, lang);

  const locationLine = isEs
    ? "MADRID, ES · RED 42 · GRUPO SONOVISION (ILS)"
    : "MADRID, ES · 42 NETWORK · SONOVISION GROUP (ILS)";

  const stackHeading = isEs ? "[TECNOLOGÍAS BASE]" : "[CORE STACK]";
  const arsenalHeading = isEs ? "[ARSENAL OPERATIVO]" : "[OPERATIONAL ARSENAL]";
  const linksHeading = isEs ? "[PUNTOS DE ACCESO Y ENLACES]" : "[ENDPOINTS & LINKS]";

  const tip = isEs
    ? "Consejo: curl -s https://rubenhiguita.dev/api/ci | jq ."
    : "Tip: curl -s https://rubenhiguita.dev/api/ci | jq .";

  const projectLines = profileData.projects.map((proj) => {
    const meta = CLI_PROJECT_SUMMARY[proj.id] ?? {
      label: proj.name,
      spec: proj.keywords.slice(0, 3).join(" · "),
    };
    const url = pick(proj.url, lang);
    return `  • ${meta.label.padEnd(13)} ${url.padEnd(50)} (${meta.spec})${formatCiTag(ciMap?.get(proj.id), lang)}`;
  });

  const lines = [
    "",
    `${ANSI.gold}${ANSI.bold}  ${profileData.basics.name.toUpperCase()}${ANSI.reset}`,
    `${ANSI.dim}  ${subtitle}${ANSI.reset}`,
    `${ANSI.gold}  ──────────────────────────────────────────────────────────────${ANSI.reset}`,
    `  ${ANSI.green}●${ANSI.reset} ${locationLine}`,
    "",
    `${ANSI.gold}  ${stackHeading}${ANSI.reset}`,
    "  C (C99/C11/C17) · C++ (C++98/C++17/C++23) · Rust no_std · POSIX.1-2017",
    "  pthreads · epoll · SocketCAN · Valgrind · ASan · TSan · Docker · GNU Make",
    "",
    `${ANSI.gold}  ${arsenalHeading}${ANSI.reset}`,
    ...projectLines,
    "",
    `${ANSI.gold}  ${linksHeading}${ANSI.reset}`,
    "  Web (ES)     https://rubenhiguita.dev/",
    "  Web (EN)     https://rubenhiguita.dev/en/",
    `  ${(isEs ? "Herramientas" : "Tools").padEnd(12)} ${endpoints.tools}`,
    `  ${(isEs ? "Currículum" : "Resume").padEnd(12)} ${endpoints.resume}`,
    `  ${(isEs ? "Estado" : "Status").padEnd(12)} ${endpoints.status}`,
    `  ${(isEs ? "Lab 3D" : "3D Lab").padEnd(12)} ${endpoints.lab}`,
    `  Casa Cali    ${endpoints.casaCali}`,
    `  Blueprint    ${endpoints.blueprint}`,
    `  WASM CAN     ${endpoints.wasmCan}`,
    `  ${(isEs ? "Notas" : "Notes").padEnd(12)} ${endpoints.notes}`,
    `  Feed Atom    ${endpoints.notesFeed}`,
    `  CV (PDF)     ${endpoints.cv}`,
    `  SHA-256      ${endpoints.cvSha256}`,
    `  CI JSON      ${endpoints.ci}`,
    `  ${(isEs ? "Perfil" : "Profile").padEnd(12)} ${profileData.origin}/api/profile?lang=${lang}`,
    `  ${(isEs ? "Salud Edge" : "Edge Check").padEnd(12)} ${endpoints.health}`,
    `  Whoami       ${endpoints.whoami}`,
    `  ${(isEs ? "Notas API" : "Notes API").padEnd(12)} ${endpoints.notesApi}`,
    `  ${(isEs ? "Estado API" : "Status API").padEnd(12)} ${endpoints.statusApi}`,
    `  GitHub       ${profileData.origin}/gh`,
    `  LinkedIn     ${profileData.origin}/li`,
    `  ${(isEs ? "Claves SSH" : "SSH Keys").padEnd(12)} ${endpoints.sshKeys}`,
    `  ${(isEs ? "Correo" : "Email").padEnd(12)} ${profileData.basics.email}`,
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
    $schema: profileData.$schema,
    basics: {
      name: profileData.basics.name,
      label: pick(profileData.basics.label, lang),
      email: profileData.basics.email,
      url: pick(profileData.basics.url, lang),
      resumeUrl: pick(profileData.basics.resumeUrl, lang),
      summary: pick(profileData.basics.summary, lang),
      location: {
        city: profileData.basics.location.city,
        countryCode: profileData.basics.location.countryCode,
        region: pick(profileData.basics.location.display, lang),
      },
      profiles: profileData.basics.profiles.map((p) => ({
        network: p.network,
        username: p.username,
        url: p.url,
      })),
    },
    work: profileData.experience.map((item) => ({
      name: !isEs && item.organizationEn ? item.organizationEn : item.organization,
      position: pick(item.role, lang),
      location: pick(item.location, lang),
      period: pick(item.period, lang),
      highlights: item.highlights[lang],
    })),
    education: profileData.education.map((edu) => ({
      institution: edu.institution,
      area: pick(edu.area, lang),
    })),
    projects: profileData.projects.map((proj) => ({
      id: proj.id,
      name: proj.name,
      url: pick(proj.url, lang),
      repository: proj.repository,
      description: pick(proj.description, lang),
      keywords: [...proj.keywords],
    })),
    skills: profileData.skills.map((group) => ({
      name: pick(group.name, lang),
      keywords: [...group.keywords],
    })),
    meta: {
      canonical: `${profileData.origin}/api/profile?lang=${lang}`,
      updated: profileData.updated,
      language: lang,
      endpoints: resolveEndpoints(lang),
    },
  };
}
