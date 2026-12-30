// The call-to-action box that closes a page, written once. Two shortcodes
// (registered in .eleventy.js) ask for it.
//
// The contact box closes every page written for customers. Its content is the
// same everywhere; a page names only what the box is about:
//
//   {% kontakt "vores løsninger" %}      Vil I høre mere om vores løsninger?
//   {% kontakt segment.term %}           Vil I høre mere om kontorrengøring?
//
// A page for another reader (job seekers, the platform) writes its own box:
//
//   {% cta title, first, second, options %}text{% endcta %}
//
// - title: the heading.
// - first: the green button. A name from BUTTONS ("job", "uopfordret"), or
//   { label, href } for a button of the page's own.
// - second (optional): the white button, written the same way. It must lead
//   somewhere else than the first.
// - options (optional): { eyebrow } for the small label above the title,
//   { variant: "primary" } for the platform's blue box, { steps: [...] } for
//   numbered steps, { trust: [...] } for the ticked lines under the buttons,
//   { id } for an anchor on the section.
// - The text between the tags is the one paragraph; leave it empty for none.
//   It sits beside the title, above the buttons; in a box with steps it sits
//   under the title, and the steps take its place.
//
// The buttons carry no icons. The styles are .cta in css/sections.css: the
// title on the left, the text and buttons on the right, stacked on a phone.

const KONTAKT = "/pages/facility/kontakt.html";
const JOB = "/pages/facility/indblik/soeg-job.html";

// The standard buttons: one wording and one destination each.
const BUTTONS = {
    job: { label: "Søg job her", href: JOB },
    uopfordret: { label: "Søg uopfordret", href: JOB + "#uopfordret" },
};

const VARIANTS = { "": "cta", primary: "cta cta--primary" };
const OPTIONS = ["eyebrow", "variant", "steps", "trust", "id"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function resolve(button, which) {
    if (typeof button === "string") {
        if (!(button in BUTTONS)) throw new Error(`cta: unknown ${which} button "${button}" (use ${Object.keys(BUTTONS).join(", ")} or { label, href })`);
        return BUTTONS[button];
    }
    if (!button || typeof button.label !== "string" || !button.label.trim() || typeof button.href !== "string" || !button.href.trim()) {
        throw new Error(`cta: the ${which} button needs a label and an href`);
    }
    return button;
}

function link(button, colour) {
    return `<a href="${esc(button.href)}" class="btn btn--${colour} btn--md">${esc(button.label)}</a>`;
}

function list(value, name) {
    if (value == null) return [];
    if (!Array.isArray(value) || value.some((v) => typeof v !== "string" || !v.trim())) throw new Error(`cta: ${name} must be a list of texts`);
    return value;
}

function cta(content, title, first, second, options = {}) {
    if (typeof title !== "string" || !title.trim()) throw new Error("cta: the title is missing");
    const unknown = Object.keys(options).filter((k) => !OPTIONS.includes(k));
    if (unknown.length) throw new Error(`cta: unknown option "${unknown[0]}" (use ${OPTIONS.join(", ")})`);
    const variant = options.variant || "";
    if (!(variant in VARIANTS)) throw new Error(`cta: unknown variant "${variant}" (use "primary" or none)`);

    const a = resolve(first, "first");
    const b = second ? resolve(second, "second") : null;
    if (b && b.href === a.href) throw new Error(`cta "${title}": both buttons lead to ${a.href}; keep one`);

    const text = (content || "").trim();
    const steps = list(options.steps, "steps");
    const trust = list(options.trust, "trust");

    const para = `<p class="cta__text">${text}</p>`;
    const buttons = `<div class="cluster">${link(a, "success")}${b ? link(b, "ghost") : ""}</div>`;
    const foot = buttons + (trust.length
        ? `<div class="trust-row trust-row--on-dark cta__trust">` +
          trust.map((t) => `<div class="trust-item"><iconify-icon icon="fluent:checkmark-circle-20-filled" inline></iconify-icon> ${esc(t)}</div>`).join("") +
          `</div>`
        : "");

    return `<section class="section"${options.id ? ` id="${esc(options.id)}"` : ""}><div class="container"><div class="${VARIANTS[variant]}">` +
        `<div class="cta__head">` +
        (options.eyebrow ? `<div class="subtitle subtitle--bold cta__eyebrow">${esc(options.eyebrow)}</div>` : "") +
        `<h2 class="cta__title">${esc(title)}</h2>` +
        // With steps the right half is full, so the text goes under the title.
        (text && steps.length ? para : "") +
        `</div><div class="cta__body">` +
        (text && !steps.length ? para : "") +
        (steps.length ? `<ol class="cta__steps">${steps.map((s) => `<li class="cta__step">${esc(s)}</li>`).join("")}</ol>` : "") +
        foot +
        `</div></div></div></section>`;
}

// The contact box: one content for every customer page. `about` finishes the
// question "Vil I høre mere om …?"; facts and site are the data files.
function kontakt(about, { facts, site }) {
    if (typeof about !== "string" || !about.trim()) throw new Error('kontakt: say what the box is about, as in {% kontakt "vores løsninger" %}');
    if (/[?.!]$/.test(about.trim())) throw new Error(`kontakt "${about}": leave out the question mark; the box adds it`);
    return cta(
        `Ring eller skriv til os. Vi ringer tilbage ${esc(facts.callback)}, og I får et fast tilbud ${esc(facts.quoteTime)}.`,
        `Vil I høre mere om ${about.trim()}?`,
        { label: "Kontakt os", href: KONTAKT },
        { label: "Send os en mail", href: "mailto:" + site.email },
        { eyebrow: "Kontakt os" },
    );
}

// ── The overview: every box on the site on one page, /internal/cta/ ──
// Read from the built pages, so it shows what a visitor gets. Built locally
// only (npm run build, npm run preview and the --serve site); never on
// Netlify, like the photo inventory.

const fs = require("fs");
const path = require("path");

function htmlFiles(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== "internal") htmlFiles(p, out); }
        else if (e.name.endsWith(".html")) out.push(p);
    }
    return out;
}

const GROUPS = [
    ["Facility", (url) => !url.startsWith("/pages/software/")],
    ["Platform (English)", (url) => url.startsWith("/pages/software/") && !url.startsWith("/pages/software/da/")],
    ["Platform (dansk)", (url) => url.startsWith("/pages/software/da/")],
];

function writeOverview(site) {
    if (process.env.NETLIFY === "true") return 0;
    const boxes = [];
    let styles = "";
    for (const file of htmlFiles(site).sort()) {
        const html = fs.readFileSync(file, "utf8");
        if (!styles) styles = (html.match(/<link[^>]+rel="?stylesheet"?[^>]*>/g) || []).join("\n");
        const url = "/" + path.relative(site, file).split(path.sep).join("/");
        const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || url;
        const box = /<div class="?cta[ ">]/g;
        for (let m; (m = box.exec(html)); ) {
            const start = html.lastIndexOf("<section", m.index);
            const end = html.indexOf("</section>", m.index);
            if (start < 0 || end < 0) continue;
            const section = html.slice(start, end + "</section>".length);
            const buttons = [...section.matchAll(/<a href="?([^" >]+)"?[^>]*>([^<]*)<\/a>/g)].map((b) => `${b[2].trim()} → ${b[1]}`);
            boxes.push({ url, title, section, buttons });
        }
    }

    const groups = GROUPS.map(([name, test]) => [name, boxes.filter((b) => test(b.url))]).filter(([, list]) => list.length);
    const body = groups.map(([name, list]) =>
        `<h2 class="overview__group">${esc(name)} · ${list.length}</h2>` +
        list.map((b) =>
            `<div class="overview__item"><p class="overview__page"><a href="${esc(b.url)}">${b.title}</a><br><code>${esc(b.url)}</code>` +
            `<br>${b.buttons.map(esc).join(" &nbsp;·&nbsp; ")}</p>${b.section}</div>`).join("")).join("");

    const out = path.join(site, "internal", "cta");
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "index.html"), `<!DOCTYPE html>
<html lang="da">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Call-to-action boxes · DFMG internal</title>
${styles}
<style>
html, body { background: #fff; }
.overview { max-width: 1200px; margin: 0 auto; padding: 2rem 1rem 0; font-family: system-ui, sans-serif; }
.overview__group { max-width: 1200px; margin: 3rem auto 0; padding: 1rem 1rem 0; border-top: 2px solid #344767; font-family: system-ui, sans-serif; font-size: 1.5rem; }
.overview__item .section { padding-block: 1rem 2rem; }
.overview__page { max-width: 1200px; margin: 2rem auto 0; padding: 0 1rem; font-family: system-ui, sans-serif; font-size: .875rem; line-height: 1.6; color: #475569; }
.overview__page a { font-weight: 600; color: #344767; }
</style>
</head>
<body>
<div class="overview">
<h1>Call-to-action boxes</h1>
<p>${boxes.length} boxes, read from the built pages. Each one comes from the <code>cta</code> shortcode (tools/cta.js). Local only; never deployed.</p>
</div>
${body}
</body>
</html>
`);
    return boxes.length;
}

module.exports = { cta, kontakt, BUTTONS, writeOverview };

if (require.main === module) {
    const n = writeOverview(path.resolve(__dirname, "..", "_site"));
    console.log(n ? `cta: ${n} boxes → /internal/cta/` : "cta: overview not written (Netlify build)");
}
