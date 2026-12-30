#!/usr/bin/env node
// Known problems, /internal/problems/. What the checks know about the site, as
// one readable list instead of build output:
//
// - Content: what check-content.js finds. New problems (they fail the build)
//   first, then the known ones in tools/content-baseline.json.
// - Styling: the counts of check-css.js that are above zero, with what they
//   count, and the classes it knows as undefined or unused.
// - Photos: the slots of the photo inventory without a real photo.
// - Screenshot placeholders on the platform pages.
// - Fixed since the baseline: run the baseline command so they stay fixed.
//
// The checks write what they find to node_modules/.cache/dfmg-checks/*.json
// each time they run (npm run build); this page only reads that, so it can
// never say something else than the build does. The local --serve site cannot
// run the checks (its folder is no whole build), so there the page shows the
// last build, and says when that was.
// Built locally only; on Netlify (NETLIFY=true) nothing is written.
//
//   node tools/problems-overview.js      (after the checks have run)

const fs = require("fs");
const path = require("path");
const shell = require("./internal-shell");
const { esc, slug } = shell;
const { usage } = require("./styling-overview");

const PLATFORM = "/pages/software/";

// What each count of check-css.js counts, in plain words.
const COUNTS = {
    pageNamedClasses: "Classes named after a page instead of after what the element is",
    bemStructure: "Parts used outside their block, or a variant without its base class",
    headingOutline: "Pages with a skipped heading level, or without exactly one h1",
    cardScheme: "Card titles with a size of their own, or large cards in dense grids",
    inlineStyles: "style=\"…\" written in a template",
    important: "!important in the stylesheets",
    hardcodedColours: "Colours typed out instead of a token",
    fontSizeLiterals: "Font sizes typed out instead of a token",
    spacingLiterals: "Spacing typed out instead of a token",
    zIndexLiterals: "z-index typed out instead of a token",
    fontWeightLiterals: "Font weights typed out instead of a token",
    radiusLiterals: "Corner radius typed out instead of a token",
    jsStyleWrites: "Scripts that write styles directly",
    lineHeightLiterals: "Line heights typed out instead of a token",
    letterSpacingLiterals: "Letter spacing typed out instead of a token",
    transitionAll: "transition: all",
    undocumentedBreakpoints: "Breakpoints that are not in the list in tokens.css",
    selectorsInTwoFiles: "The same selector styled in two stylesheets",
};

const json = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null);

// A page path inside an id or a message, to link to and to tell the side from.
const pageIn = (text) => (/(\/(?:index|pages\/[\w\/.-]+)\.html)/.exec(text) || [])[1] || "";
const sideOf = (url) => (!url ? "" : url.startsWith(PLATFORM) ? "platform" : "facility");

// ── What is shown to the right of a problem ──
const WIDE = 360;
// A page as a search engine lists it: for a problem with its title or description.
function result(site, url) {
    const file = path.join(site, url);
    if (!fs.existsSync(file)) return "";
    const html = fs.readFileSync(file, "utf8");
    const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
    const description = (html.match(/<meta name="?description"? content="([^"]*)"/) || [])[1] || "";
    return `<div class="pr-result"><span class="pr-result__url">dfmg.dk${esc(url.replace(/(^|\/)index\.html$/, "$1"))}</span>` +
        `<span class="pr-result__title">${title}</span><span class="pr-result__text">${description || "(no description)"}</span></div>`;
}
const picture = (src) => `<a class="pr-picture" href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="" loading="lazy"></a>`;
// A class as it looks on the first page that uses it. A part of a block
// (block__part) is shown as its whole block, where it can be recognised.
const sample = (used, name) => (used.has(name) ? shell.frame(used.get(name)[0], `.${name.split("__")[0]}:has(.${name}), .${name}`, WIDE) : "");
// The picture for a content problem, from the rule its id starts with.
function visualOf(site, id, url) {
    const rule = id.split(":")[0];
    const image = /^(?:[a-z-]+:)?(images\/[^\s:]+\.(?:webp|png|jpe?g|svg|avif))/.exec(id);
    if (image) return picture("/" + image[1]);
    if (!url) return "";
    return /^(title|description)/.test(rule) ? result(site, url) : shell.frame(url, "", WIDE);
}

// One problem. id: what a flag is saved under. visual: what is shown to the
// right of it (a search result, a piece of the page, a photo).
function row({ id, text, detail = "", url = "", fresh = false, link = "", visual = "" }) {
    const side = sideOf(url);
    return `<article class="pr${fresh ? " pr--new" : ""}" data-flag-id="${esc(id)}"${side ? ` data-side="${side}"` : ""}>` +
        `<div class="pr__main"><p class="pr__text">${fresh ? `<span class="pr__tag">New</span> ` : ""}${esc(text)}</p>` +
        (id !== text || detail ? `<p class="pr__meta">${id !== text ? `<code>${esc(id)}</code>${detail ? " · " : ""}` : ""}${esc(detail)}</p>` : "") +
        `<p class="ix-note" hidden></p>` +
        `<p class="pr__do">${url || link ? `<a href="${esc(link || url)}" target="_blank" rel="noopener">${link ? "Open in photos" : "Open page"}</a>` : ""}` +
        `<button type="button" class="ix-flag">Flag</button></p></div>` +
        (visual ? `<div class="pr__visual">${visual}</div>` : "") + `</article>`;
}

function photoRows(site) {
    const file = path.join(site, "internal", "photos", "shotlist.csv");
    if (!fs.existsSync(file)) return [];
    // id, status, side, page, section, … (photo-inventory.js); quoted fields.
    const rows = fs.readFileSync(file, "utf8").split(/\r?\n/).slice(1).filter(Boolean)
        .map((line) => [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "").replace(/""/g, '"')));
    // What the photo inventory warns about (written next to its shot list).
    const warnings = (json(path.join(site, "internal", "photos", "warnings.json")) || []).map((w) => row({ id: w.id, text: w.text }));
    return [...warnings, ...rows.filter((r) => r[1] === "missing" || r[1] === "stand-in").map((r) => row({
        id: r[0], text: `${r[1] === "missing" ? "No photo" : "Stand-in photo"}: ${r[4] || r[0]}`, detail: r[5], url: r[3],
        link: "/internal/photos/#slot=" + encodeURIComponent(r[0]),
        // The photo in the slot now, or the page where the photo is missing.
        visual: r[7] ? picture(r[7]) : r[3] ? shell.frame(r[3], "", WIDE) : "",
    }))];
}

function writeProblemsOverview(site) {
    if (process.env.NETLIFY === "true") return -1;
    const dir = path.join(site, "internal", "problems");
    const reports = path.resolve(__dirname, "..", "node_modules", ".cache", "dfmg-checks");
    const content = json(path.join(reports, "content.json"));
    const css = json(path.join(reports, "css.json"));
    const at = [content, css].filter(Boolean).map((r) => r.at).sort()[0];
    const when = at ? new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "";

    const used = usage(site);
    const groups = [];
    const add = (name, note, rows) => { if (rows.length) groups.push({ name, note, rows }); };

    if (content) {
        const one = (p) => {
            const url = pageIn(p.id) || pageIn(p.message);
            return row({ id: p.id, text: p.message, url, fresh: !p.known, visual: visualOf(site, p.id, url) });
        };
        const seen = new Set();
        const unique = content.problems.filter((p) => !seen.has(p.id) && seen.add(p.id));
        add("New content problems", "These fail the build. Fix them; the baseline is not for new problems.", unique.filter((p) => !p.known).map(one));
        add("Content", "Known since before the checks (tools/content-baseline.json). Fix one, then run npm run content:baseline.", unique.filter((p) => p.known).map(one));
    }
    if (css) {
        add("New styling problems", "These fail the build.", css.errors.map((e) => row({ id: e, text: e, fresh: true })));
        const counts = Object.entries(css.counts).filter(([, n]) => n > 0).map(([k, n]) => row({
            id: k, text: `${COUNTS[k] || k}: ${n}`, detail: ((css.details || {})[k] || []).join(", "),
            // The first of the classes it names that a page uses.
            visual: ((css.details || {})[k] || []).map((c) => sample(used, c)).find(Boolean) || "",
        }));
        const classes = [
            ...css.known.undefined.map((c) => row({ id: "." + c, text: `Class "${c}" is used but has no CSS rule`, visual: sample(used, c) })),
            ...css.known.unused.map((c) => row({ id: "." + c, text: `Class "${c}" is defined in CSS but nothing uses it` })),
        ];
        add("Styling", "The counts of check-css.js that are above zero (tools/css-baseline.json). They may only go down.", [...counts, ...classes]);
    }
    add("Photos", "Slots without a real photo, and what the photo inventory warns about. The inventory has the briefs and the candidates.", photoRows(site));
    if (content) add("Screenshot placeholders", "Allowed on a deploy preview; a production build fails on them.", content.shots.map((s) => row({ id: s.id, text: `Screenshot placeholder: ${s.id}`, url: s.url, visual: shell.frame(s.url, `[data-shot-placeholder="${s.id}"]`, WIDE) })));
    add("Fixed since the baseline", "Run the baseline command so these cannot come back.", [
        ...(content ? content.fixed.map((id) => row({ id, text: `Fixed: ${id}`, detail: "npm run content:baseline", url: pageIn(id) })) : []),
        ...(css ? css.stale.map((s) => row({ id: s, text: `Fixed: ${s}`, detail: "npm run css:baseline" })) : []),
    ]);
    if (css) add("Allowed exceptions", "Classes the styling check lets through on purpose, with the reason (\"allow\" in tools/css-baseline.json).",
        Object.entries(css.allow || {}).map(([c, why]) => row({ id: "." + c, text: `.${c}`, detail: why, visual: sample(used, c) })));

    const total = groups.filter((g) => g.name !== "Allowed exceptions").reduce((n, g) => n + g.rows.length, 0);
    const missing = [!content && "check-content.js", !css && "check-css.js"].filter(Boolean);
    const sub = `<nav class="ix-nav" aria-label="Go to a group">${groups.map((g) =>
        `<button type="button" onclick="document.getElementById('${slug(g.name)}').scrollIntoView({behavior:'smooth'})">${esc(g.name)} (${g.rows.length})</button>`).join("")}</nav>`;

    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Known problems · DFMG internal</title>
<style>
* { box-sizing: border-box; }
body { margin: 0; font: 15px/1.5 system-ui, sans-serif; color: #1e293b; background: #f1f5f9; }
.pr-main { max-width: 1100px; margin: 0 auto; padding: 24px 16px 64px; }
.pr-group { margin-bottom: 40px; scroll-margin-top: 120px; }
/* A group with nothing on this side of the site is left out. */
.pr-group:not(:has(.pr:not([data-side]))):not(:has(.pr[data-side="facility"])) { display: none; }
body[data-ix-side="platform"] .pr-group:not(:has(.pr:not([data-side]))):has(.pr[data-side="platform"]) { display: block; }
body[data-ix-side="platform"] .pr-group:not(:has(.pr:not([data-side]))):not(:has(.pr[data-side="platform"])) { display: none; }
.pr-group h2 { margin: 0; font-size: 22px; color: #344767; }
.pr-group > p { margin: 4px 0 12px; font-size: 14px; color: #475569; }
.pr { display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px; margin-bottom: 8px; background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; }
.pr--new { border-color: #b91c1c; }
.pr[data-flagged] { border-color: #b45309; box-shadow: 0 0 0 3px #fcd34d; }
.pr__main { flex: 1; min-width: 0; }
.pr__text { margin: 0; overflow-wrap: anywhere; }
.pr__tag { padding: 1px 6px; font-size: 12px; font-weight: 600; color: #fff; background: #b91c1c; border-radius: 4px; }
.pr__meta { margin: 2px 0 0; font-size: 13px; color: #475569; overflow-wrap: anywhere; }
.pr__meta code { font-size: 12px; }
.pr .ix-note { margin: 8px 0 0; }
.pr__do { display: flex; align-items: center; gap: 12px; margin: 10px 0 0; }
.pr__do a { font-size: 13px; color: #1a5fd0; }
/* To the right: what the problem looks like. */
.pr__visual { flex: none; width: ${WIDE}px; display: flex; justify-content: flex-end; }
.pr__visual .ix-shot { max-width: 100%; }
.pr-result { width: 100%; padding: 10px 12px; font: 13px/1.45 arial, sans-serif; background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; }
.pr-result span { display: block; overflow-wrap: anywhere; }
.pr-result__url { font-size: 12px; color: #4d5156; }
.pr-result__title { font-size: 17px; line-height: 1.3; color: #1a0dab; margin: 2px 0; }
.pr-result__text { color: #4d5156; }
.pr-picture img { display: block; max-width: ${WIDE}px; max-height: 200px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; }
@media (max-width: 800px) { .pr { flex-wrap: wrap; } .pr__visual { width: 100%; justify-content: flex-start; } }
${shell.SHOT_CSS}
.pr-empty { padding: 16px; background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; }
${shell.BAR_CSS}
</style>
</head>
<body>
${shell.bar({ key: "problems", summary: `${total} known${when ? ` · checked ${when}` : ""}`, board: false, sub })}
<main class="pr-main" id="pr-main">
${missing.length ? `<p class="pr-empty">No report from ${missing.join(" and ")} yet. Run <code>npm run build</code> once; the checks write down what they find.</p>` : ""}
${!groups.length && !missing.length ? `<p class="pr-empty">The checks know of no problems.</p>` : ""}
${groups.map((g) => `<section class="pr-group" id="${slug(g.name)}"><h2>${esc(g.name)} · ${g.rows.length}</h2><p>${esc(g.note)}</p>${g.rows.join("\n")}</section>`).join("\n")}
</main>
<script>${shell.script({ key: "problems", board: false, zoomTarget: "#pr-main" })}</script>
</body>
</html>
`);
    return total;
}

module.exports = { writeProblemsOverview };

if (require.main === module) {
    const n = writeProblemsOverview(path.resolve(__dirname, "..", "_site"));
    console.log(n < 0 ? "problems: overview not written (Netlify build)" : `problems: ${n} known → /internal/problems/`);
}
