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
// - options: { eyebrow } is the small label above the title, and every box
//   has one. Optional: { variant: "primary" } for the platform's blue box,
//   { id } for an anchor on the section.
// - The text between the tags is the one paragraph, and every box has one.
//   At most 150 characters, so it stays within two or three lines.
//
// Every box has the same parts in the same places: the label and the title on
// the left; the paragraph and the buttons on the right. Nothing else goes in.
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

const MAX_TEXT = 150;
const VARIANTS = { "": "cta", primary: "cta cta--primary" };
const OPTIONS = ["eyebrow", "variant", "id"];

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
    if (!text) throw new Error(`cta "${title}": the text is missing`);
    // Two or three lines beside the title on a desktop screen, never a block.
    const length = text.replace(/&[a-z#0-9]+;/gi, "x").length;
    if (length > MAX_TEXT) throw new Error(`cta "${title}": the text is ${length} characters; keep it to ${MAX_TEXT} (two or three lines)`);
    if (typeof options.eyebrow !== "string" || !options.eyebrow.trim()) throw new Error(`cta "${title}": the label is missing; add { eyebrow: "…" }`);

    return `<section class="section"${options.id ? ` id="${esc(options.id)}"` : ""}><div class="container"><div class="${VARIANTS[variant]}">` +
        `<div class="cta__head"><div class="subtitle subtitle--bold cta__eyebrow">${esc(options.eyebrow)}</div>` +
        `<h2 class="cta__title">${esc(title)}</h2></div>` +
        `<div class="cta__body"><p class="cta__text">${text}</p>` +
        `<div class="cluster">${link(a, "success")}${b ? link(b, "ghost") : ""}</div></div>` +
        `</div></div></section>`;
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
const { boardPage, item, frame } = require("./internal-shell");

function htmlFiles(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== "internal") htmlFiles(p, out); }
        else if (e.name.endsWith(".html")) out.push(p);
    }
    return out;
}

// The boxes are shown like the pages in the page overview: by side of the
// site, and the platform in one language at a time.
const SOFTWARE = "/pages/software/";
const langOf = (url) => (!url.startsWith(SOFTWARE) ? "" : url.startsWith(SOFTWARE + "da/") ? "da" : "en");
const sortKey = (url) => url.replace(SOFTWARE + "da/", SOFTWARE) + (langOf(url) === "da" ? " 2" : " 1");

function writeOverview(site) {
    if (process.env.NETLIFY === "true") return 0;
    const boxes = [];
    for (const file of htmlFiles(site)) {
        const html = fs.readFileSync(file, "utf8");
        const url = "/" + path.relative(site, file).split(path.sep).join("/");
        const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || url;
        const m = /<div class="?cta[ ">]/.exec(html);
        if (!m) continue;
        const start = html.lastIndexOf("<section", m.index);
        const end = html.indexOf("</section>", m.index);
        if (start < 0 || end < 0) continue;
        const section = html.slice(start, end);
        const label = ((section.match(/cta__eyebrow[^>]*>([^<]*)</) || [])[1] || "").trim();
        boxes.push({ url, title, label, lang: langOf(url) });
    }
    boxes.sort((a, b) => (sortKey(a.url) < sortKey(b.url) ? -1 : 1));

    // The preview is the page itself, cut down to its box (one box per page).
    const card = (b) => item({ id: b.url, title: b.title, sub: `${b.label} · ${b.url}`, lang: b.lang, body: frame(b.url, ".cta") });
    const groups = ["facility", "platform"].map((side) => {
        const list = boxes.filter((b) => (b.lang ? "platform" : "facility") === side);
        // The facility boxes by their label: the contact box, then the job boxes.
        const labels = side === "platform" ? [""] : [...new Set(list.map((b) => b.label))];
        return labels.map((label) => {
            const l = side === "platform" ? list : list.filter((b) => b.label === label);
            const n = l.filter((b) => b.lang !== "da").length;
            return { name: side === "platform" ? "Platform" : label || "No label", side, count: n,
                note: side === "platform" ? `${n} · English and dansk` : n, items: l.map(card) };
        });
    }).flat();

    const out = path.join(site, "internal", "cta");
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "index.html"), boardPage({
        key: "cta", title: "Call-to-action boxes", summary: `${boxes.length} boxes · drag to pan`, groups,
    }));
    return boxes.length;
}

module.exports = { cta, kontakt, BUTTONS, writeOverview };

if (require.main === module) {
    const n = writeOverview(path.resolve(__dirname, "..", "_site"));
    console.log(n ? `cta: ${n} boxes → /internal/cta/` : "cta: overview not written (Netlify build)");
}
