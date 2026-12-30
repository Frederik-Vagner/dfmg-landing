#!/usr/bin/env node
// Page overview. Every built page of the site on one board, /internal/pages/,
// as a live, scaled preview of the whole page, in rows that follow the main
// menu. A click opens the page full size. The top bar, the board, the toggles
// (Facility / Platform, Phone / Desktop, English / Dansk), the zoom and the
// flags are the shell that all the local overviews share (internal-shell.js).
//
// Built locally only, like the photo inventory: npm run build writes it as its
// last step and the --serve site writes it after each build (.eleventy.js).
// On Netlify (NETLIFY=true) nothing is written, so it is never deployed. It is
// no Eleventy page, so it is in no sitemap and no check reads it.
//
//   node tools/page-overview.js

const fs = require("fs");
const path = require("path");
const { boardPage, item, frame } = require("./internal-shell");

// The groups. The first test that fits wins; ORDER is how they are shown,
// which follows the main menu.
const F = "/pages/facility/";
const PLATFORM_PREFIX = "/pages/software/";
const GROUPS = [
    ["Front page", (u) => u === "/index.html"],
    ["Legal", (u) => /politik\.html$/.test(u)],
    ["Services", (u) => u.startsWith(F + "services/") || [F + "index.html", F + "saadan-arbejder-vi.html", F + "prisberegner.html"].includes(u)],
    ["Customer pages", (u) => u.startsWith(F + "brancher/")],
    ["Articles", (u) => u.startsWith(F + "indblik/artikler/") || u === F + "indblik/nyheder.html"],
    ["Careers and jobs", (u) => /^\/pages\/facility\/indblik\/(jobs\/|karriereomraader|soeg-job|hvorfor-dfmg)/.test(u)],
    ["ESG", (u) => u.startsWith(F + "sustainability/")],
    ["About and contact", (u) => u.startsWith(F + "indblik/") || u === F + "kontakt.html"],
    ["Platform", (u) => u.startsWith(PLATFORM_PREFIX)],
    ["Other", () => true],
];
const ORDER = ["Front page", "Services", "Customer pages", "Articles", "Careers and jobs", "ESG", "About and contact",
    "Platform", "Legal", "Other"];

// The platform exists in two languages at matching paths. The board shows one
// at a time (the English / Dansk toggle), so a page and its translation take
// the same place. Pages in one language only (the facility side) always show.
const PLATFORM = PLATFORM_PREFIX;
const langOf = (u) => (!u.startsWith(PLATFORM) ? "" : u.startsWith(PLATFORM + "da/") ? "da" : "en");
const sortKey = (u) => u.replace(PLATFORM + "da/", PLATFORM) + (langOf(u) === "da" ? " 2" : " 1");

function htmlFiles(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== "internal") htmlFiles(p, out); }
        else if (e.name.endsWith(".html")) out.push(p);
    }
    return out;
}

// site: the built folder. urls: the pages of this build ("/index.html", …);
// without it every .html file in the folder is listed, which is right after a
// clean build (npm run build) but not in a --serve folder that keeps old files.
function writePageOverview(site, urls) {
    if (process.env.NETLIFY === "true") return 0;
    const list = (urls && urls.length ? urls : htmlFiles(site).map((f) => "/" + path.relative(site, f).split(path.sep).join("/")))
        .filter((u) => u.endsWith(".html") && !u.startsWith("/internal/"))
        .sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));

    const pages = list.map((url) => {
        const file = path.join(site, url);
        const html = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
        const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || url;
        return { url, title, lang: langOf(url), group: GROUPS.find(([, test]) => test(url))[0] };
    });

    // A group in two languages is counted once: its pages, not its files.
    const count = (l) => (l.some((p) => p.lang) ? l.filter((p) => p.lang !== "da").length : l.length);
    const groups = ORDER.map((name) => [name, pages.filter((p) => p.group === name)]).filter(([, l]) => l.length).map(([name, l]) => ({
        name,
        // The two sides of the site: the board shows one at a time.
        side: name === "Platform" ? "platform" : "facility",
        count: count(l),
        note: l.some((p) => p.lang) ? `${count(l)} · English and dansk` : l.length,
        items: l.map((p) => item({ id: p.url, title: p.title, lang: p.lang, body: frame(p.url) })),
    }));

    const out = path.join(site, "internal", "pages");
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "index.html"), boardPage({
        key: "pages", title: "Page overview", summary: `${pages.length} pages · drag to pan`, groups,
    }));
    return pages.length;
}

module.exports = { writePageOverview, langOf, PLATFORM };

if (require.main === module) {
    const n = writePageOverview(path.resolve(__dirname, "..", "_site"));
    console.log(n ? `pages: ${n} pages → /internal/pages/` : "pages: overview not written (Netlify build)");
}
