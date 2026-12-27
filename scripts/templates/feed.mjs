import { EMAIL, SITE_ORIGIN } from "../lib/assets.mjs";
import { resolveNotesLastmod } from "./sitemap.mjs";

const AUTHOR_NAME = "Rubén Darío Higuita Rubio";

function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function toIsoDateTime(dateStr, fallbackDate) {
  const candidate =
    typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : fallbackDate;
  return `${candidate}T00:00:00Z`;
}

function resolveCategories(note) {
  const seen = new Set();
  const terms = [];

  if (typeof note.domain === "string" && note.domain.trim() !== "") {
    const domain = note.domain.trim();
    seen.add(domain.toLowerCase());
    terms.push(domain);
  }

  if (Array.isArray(note.tags)) {
    for (const raw of note.tags) {
      if (typeof raw !== "string") {
        continue;
      }
      const tag = raw.trim();
      if (tag === "" || seen.has(tag.toLowerCase())) {
        continue;
      }
      seen.add(tag.toLowerCase());
      terms.push(tag);
    }
  }

  return terms;
}

export function renderAtomFeed(lang, notes = []) {
  const isEs = lang === "es";
  const feedPath = isEs ? "/notes/feed.xml" : "/en/notes/feed.xml";
  const notesPath = isEs ? "/notes/" : "/en/notes/";
  const selfUrl = `${SITE_ORIGIN}${feedPath}`;
  const alternateUrl = `${SITE_ORIGIN}${notesPath}`;

  const title = isEs
    ? "Notas de Ingeniería — Rubén Darío Higuita"
    : "Engineering Notes — Rubén Darío Higuita";
  const subtitle = isEs
    ? "ADRs, runbooks y notas técnicas seleccionadas del Vault-as-Code."
    : "Selected ADRs, runbooks, and technical notes from the Vault-as-Code.";

  const safeNotes = Array.isArray(notes) ? notes : [];
  const lastmod = resolveNotesLastmod(safeNotes);
  const feedUpdated = toIsoDateTime(lastmod, "2026-12-25");

  const entriesXml = safeNotes
    .map((note) => {
      const slug = String(note.slug || note.id || "note")
        .trim()
        .toLowerCase()
        .replaceAll(/[^a-z0-9._-]+/g, "-");
      const entryUrl = `${alternateUrl}#${slug}`;
      const entryTitle = note.title || note.id || slug;
      const entrySummary = note.summary || "";
      const published = toIsoDateTime(note.created || note.updated, lastmod);
      const updated = toIsoDateTime(note.updated || note.created, lastmod);
      const categoriesXml = resolveCategories(note)
        .map((term) => `    <category term="${escapeXml(term)}"/>`)
        .join("\n");

      return `  <entry>
    <id>${escapeXml(entryUrl)}</id>
    <title>${escapeXml(entryTitle)}</title>
    <updated>${updated}</updated>
    <published>${published}</published>
    <link rel="alternate" type="text/html" href="${escapeXml(entryUrl)}"/>
    <summary type="text">${escapeXml(entrySummary)}</summary>${categoriesXml ? `\n${categoriesXml}` : ""}
  </entry>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${escapeXml(lang)}">
  <id>${escapeXml(selfUrl)}</id>
  <title>${escapeXml(title)}</title>
  <subtitle>${escapeXml(subtitle)}</subtitle>
  <updated>${feedUpdated}</updated>
  <link rel="self" type="application/atom+xml" href="${escapeXml(selfUrl)}"/>
  <link rel="alternate" type="text/html" href="${escapeXml(alternateUrl)}"/>
  <author>
    <name>${escapeXml(AUTHOR_NAME)}</name>
    <email>${escapeXml(EMAIL)}</email>
  </author>${entriesXml ? `\n${entriesXml}` : ""}
</feed>
`;
}
