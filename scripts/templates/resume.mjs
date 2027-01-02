import { EMAIL, GITHUB_URL, LINKEDIN_URL, SITE_ORIGIN } from "../lib/assets.mjs";
import {
  escapeHtml,
  renderFavicons,
  renderFontPreloads,
  renderFooter,
  renderLangSwitch,
  renderSiteNav,
  svgIcon,
} from "../lib/html.mjs";

function pick(value, lang) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value[lang] ?? value.es ?? value.en ?? "";
  }
  return value ?? "";
}

function getLabels(lang) {
  if (lang === "es") {
    return {
      title: "Currículum — Rubén Darío Higuita Rubio",
      description:
        "Currículum verificable de Rubén Darío Higuita Rubio: Ingeniero de Sistemas C/C++, POSIX, software embebido, telemetría CAN-Bus y soporte logístico integrado (ILS) en defensa.",
      homeLabel: "Inicio",
      breadcrumbLabel: "Currículum",
      badge: "CURRÍCULUM VERIFICABLE · FORMATO IMPRIMIBLE A4",
      downloadPdf: "Descargar CV (PDF)",
      downloadPdfTitle: "Descargar currículum vitae en formato PDF",
      verifySha: "Verificar SHA-256",
      verifyShaTitle: "Consultar suma criptográfica SHA-256 del PDF",
      viewGithub: "GitHub",
      viewLinkedin: "LinkedIn",
      emailLabel: "Correo",
      summaryHeading: "Resumen Profesional",
      experienceHeading: "Experiencia Profesional",
      projectsHeading: "Proyectos de Sistemas",
      skillsHeading: "Competencias Técnicas",
      educationHeading: "Formación y Certificaciones",
      briefLinkLabel: "Ficha de arquitectura",
      repoLinkLabel: "Repositorio",
      numSummary: "01",
      numExperience: "02",
      numProjects: "03",
      numSkills: "04",
      numEducation: "05",
    };
  }

  return {
    title: "Resume — Rubén Darío Higuita Rubio",
    description:
      "Verifiable resume of Rubén Darío Higuita Rubio: Systems Engineer focused on C/C++, POSIX, embedded software, CAN-Bus telemetry, and defense integrated logistic support (ILS).",
    homeLabel: "Home",
    breadcrumbLabel: "Resume",
    badge: "VERIFIABLE RESUME · PRINT-READY A4 FORMAT",
    downloadPdf: "Download CV (PDF)",
    downloadPdfTitle: "Download curriculum vitae as PDF",
    verifySha: "Verify SHA-256",
    verifyShaTitle: "Inspect SHA-256 cryptographic checksum for the PDF",
    viewGithub: "GitHub",
    viewLinkedin: "LinkedIn",
    emailLabel: "Email",
    summaryHeading: "Summary",
    experienceHeading: "Experience",
    projectsHeading: "Systems Projects",
    skillsHeading: "Core Skills",
    educationHeading: "Education",
    briefLinkLabel: "Architecture brief",
    repoLinkLabel: "Repository",
    numSummary: "01",
    numExperience: "02",
    numProjects: "03",
    numSkills: "04",
    numEducation: "05",
  };
}

export function renderResumePage(lang, profileData, site, assets) {
  const isEs = lang === "es";
  const labels = getLabels(lang);
  const currentPath = isEs ? "/resume/" : "/en/resume/";
  const canonicalUrl = `${SITE_ORIGIN}${currentPath}`;
  const esUrl = `${SITE_ORIGIN}/resume/`;
  const enUrl = `${SITE_ORIGIN}/en/resume/`;
  const homePath = isEs ? "/" : "/en/";

  const basics = profileData.basics || {};
  const fullName = basics.name || "Rubén Darío Higuita Rubio";
  const roleLabel = pick(basics.label, lang);
  const summaryText = pick(basics.summary, lang);
  const locationText = pick(basics.location?.display, lang) || basics.location?.city || "Madrid";
  const email = basics.email || EMAIL;
  const cvPath = "/cv";
  const shaPath = "/assets/docs/SHA256SUMS";

  const profiles = Array.isArray(basics.profiles) ? basics.profiles : [];
  const githubProfile = profiles.find((p) => p.network === "GitHub");
  const linkedinProfile = profiles.find((p) => p.network === "LinkedIn");
  const githubUrl = githubProfile?.url || GITHUB_URL;
  const linkedinUrl = linkedinProfile?.url || LINKEDIN_URL;

  const experienceHtml = (Array.isArray(profileData.experience) ? profileData.experience : [])
    .map((item) => {
      const org = !isEs && item.organizationEn ? item.organizationEn : item.organization;
      const role = pick(item.role, lang);
      const period = pick(item.period, lang);
      const loc = pick(item.location, lang);
      const bullets = Array.isArray(item.highlights?.[lang]) ? item.highlights[lang] : [];
      const bulletsHtml = bullets.map((line) => `<li>${escapeHtml(line)}</li>`).join("\n");

      return `<article class="resume-entry">
<div class="resume-entry-head">
<div>
<h3 class="resume-entry-role">${escapeHtml(role)}</h3>
<p class="resume-entry-org">${escapeHtml(org)}</p>
</div>
<div class="resume-entry-meta mono">
<span>${escapeHtml(period)}</span>
${loc ? `<span>${escapeHtml(loc)}</span>` : ""}
</div>
</div>
${bulletsHtml ? `<ul class="resume-bullets">\n${bulletsHtml}\n</ul>` : ""}
</article>`;
    })
    .join("\n");

  const projectsHtml = (Array.isArray(profileData.projects) ? profileData.projects : [])
    .map((proj) => {
      const badge = pick(proj.badge, lang);
      const desc = pick(proj.description, lang);
      const briefPath = proj.briefPath ? pick(proj.briefPath, lang) : "";
      const keywords = (Array.isArray(proj.keywords) ? proj.keywords : [])
        .map((kw) => `<span class="spec">${escapeHtml(kw)}</span>`)
        .join("\n");
      const actions = [
        briefPath
          ? `<a class="resume-inline-link mono" href="${escapeHtml(briefPath)}">${escapeHtml(labels.briefLinkLabel)}</a>`
          : "",
        proj.repository
          ? `<a class="resume-inline-link mono" href="${escapeHtml(proj.repository)}" target="_blank" rel="noopener noreferrer">${escapeHtml(labels.repoLinkLabel)}</a>`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      return `<article class="resume-project">
<div class="resume-project-head">
<h3 class="resume-project-title">${escapeHtml(proj.name)}</h3>
${badge ? `<span class="resume-project-badge mono">${escapeHtml(badge)}</span>` : ""}
</div>
<p class="resume-project-desc">${escapeHtml(desc)}</p>
<div class="resume-project-foot">
<div class="project-specs">
${keywords}
</div>
${actions ? `<div class="resume-project-links">\n${actions}\n</div>` : ""}
</div>
</article>`;
    })
    .join("\n");

  const skillsHtml = (Array.isArray(profileData.skills) ? profileData.skills : [])
    .map((group) => {
      const groupName = pick(group.name, lang);
      const items = (Array.isArray(group.keywords) ? group.keywords : [])
        .map((kw) => `<span class="spec">${escapeHtml(kw)}</span>`)
        .join("\n");

      return `<section class="resume-skill-group">
<h3 class="resume-skill-title mono">${escapeHtml(groupName)}</h3>
<div class="project-specs">
${items}
</div>
</section>`;
    })
    .join("\n");

  const educationHtml = (Array.isArray(profileData.education) ? profileData.education : [])
    .map((edu) => {
      const area = pick(edu.area, lang);
      return `<li class="resume-edu-item">
<h3 class="resume-edu-institution">${escapeHtml(edu.institution)}</h3>
<p class="resume-edu-area">${escapeHtml(area)}</p>
</li>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(labels.title)}</title>
${renderFavicons()}
<link rel="canonical" href="${canonicalUrl}">
<link rel="alternate" hreflang="es" href="${esUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${esUrl}">
<meta name="description" content="${escapeHtml(labels.description)}">
${renderFontPreloads()}
<link rel="stylesheet" href="${assets.cssPath}" integrity="${assets.sri.css}">
<link rel="stylesheet" href="${assets.resumeCssPath}" integrity="${assets.sri.resumeCss}">
</head>
<body class="resume-page">
<a class="skip-link" href="#main">${escapeHtml(site.skipLink)}</a>
<div class="container resume-container">
<header class="brief-header">
<nav class="breadcrumbs mono" aria-label="${escapeHtml(labels.breadcrumbLabel)}">
<a href="${homePath}">${escapeHtml(labels.homeLabel)}</a>
<span aria-hidden="true">/</span>
<span class="crumb-current" aria-current="page">${escapeHtml(labels.breadcrumbLabel)}</span>
</nav>
<div class="header-status">
${renderSiteNav(site, "resume")}
<nav class="lang-switch mono" aria-label="${escapeHtml(site.langSwitchLabel)}">${renderLangSwitch(lang, "/resume/", "/en/resume/")}</nav>
</div>
</header>
<main id="main" class="resume-sheet">
<section class="resume-hero" aria-labelledby="resume-name">
<span class="brief-badge mono resume-badge">${escapeHtml(labels.badge)}</span>
<h1 id="resume-name" class="resume-name">${escapeHtml(fullName)}</h1>
<p class="resume-role">${escapeHtml(roleLabel)}</p>
<address class="resume-contact mono">
<span>${escapeHtml(locationText)}</span>
<span aria-hidden="true">&middot;</span>
<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>
<span aria-hidden="true">&middot;</span>
<a href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(labels.viewGithub)}</a>
<span aria-hidden="true">&middot;</span>
<a href="${escapeHtml(linkedinUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(labels.viewLinkedin)}</a>
</address>
<div class="resume-actions">
<a href="${cvPath}" class="brief-btn brief-btn-primary" title="${escapeHtml(labels.downloadPdfTitle)}">${svgIcon("icon-check-double")}${escapeHtml(labels.downloadPdf)}</a>
<a href="${shaPath}" class="brief-btn" title="${escapeHtml(labels.verifyShaTitle)}">${svgIcon("icon-shield")}${escapeHtml(labels.verifySha)}</a>
</div>
</section>

<section class="resume-section" aria-labelledby="summary-heading">
<h2 class="brief-section-title resume-section-title"><span class="brief-section-num">${labels.numSummary}</span><span id="summary-heading">${escapeHtml(labels.summaryHeading)}</span></h2>
<p class="resume-summary">${escapeHtml(summaryText)}</p>
</section>

<section class="resume-section" aria-labelledby="experience-heading">
<h2 class="brief-section-title resume-section-title"><span class="brief-section-num">${labels.numExperience}</span><span id="experience-heading">${escapeHtml(labels.experienceHeading)}</span></h2>
<div class="resume-entries">
${experienceHtml}
</div>
</section>

<section class="resume-section" aria-labelledby="projects-heading">
<h2 class="brief-section-title resume-section-title"><span class="brief-section-num">${labels.numProjects}</span><span id="projects-heading">${escapeHtml(labels.projectsHeading)}</span></h2>
<div class="resume-projects-grid">
${projectsHtml}
</div>
</section>

<section class="resume-section" aria-labelledby="skills-heading">
<h2 class="brief-section-title resume-section-title"><span class="brief-section-num">${labels.numSkills}</span><span id="skills-heading">${escapeHtml(labels.skillsHeading)}</span></h2>
<div class="resume-skills-grid">
${skillsHtml}
</div>
</section>

<section class="resume-section" aria-labelledby="education-heading">
<h2 class="brief-section-title resume-section-title"><span class="brief-section-num">${labels.numEducation}</span><span id="education-heading">${escapeHtml(labels.educationHeading)}</span></h2>
<ul class="resume-edu-list">
${educationHtml}
</ul>
</section>
</main>
${renderFooter(site)}
</div>
</body>
</html>
`;
}
