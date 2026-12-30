#!/usr/bin/env node
// Styling overview, /internal/styling/. What the site is built from, on one
// board, so two things that should look the same can be compared:
//
// - The tokens of css/tokens.css (colours, gradients, type sizes, spacing,
//   radius, shadows), each drawn with the token itself.
// - Every class of the stylesheets that a page uses: the block (.btn) and its
//   variants (.btn--success), as a live piece of the first page that has it.
//   Facility / Platform shows the piece from that side of the site.
//
// Nothing is drawn by hand, so the board cannot show a look the site does not
// have. The top bar, board and flags are the shared shell (internal-shell.js).
// Built locally only; on Netlify (NETLIFY=true) nothing is written.
//
//   node tools/styling-overview.js

const fs = require("fs");
const path = require("path");
const { boardPage, item, frame, esc } = require("./internal-shell");

const ROOT = path.resolve(__dirname, "..");
const PLATFORM = "/pages/software/";

function walk(dir, ext, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== "internal") walk(p, ext, out); }
        else if (e.name.endsWith(ext)) out.push(p);
    }
    return out;
}

// ── Tokens ──
// The kind of a token decides how it is drawn. The first test that fits wins.
const KINDS = [
    ["Gradients", (n, v) => /gradient\(/.test(v), (n) => `<div class="st-swatch" style="background:var(${n})"></div>`],
    ["Colours", (n, v) => /^(#|rgba?\(|hsla?\(|color-mix\(|transparent)/.test(v), (n) => `<div class="st-swatch st-swatch--check"><div style="background:var(${n})"></div></div>`],
    ["Shadows", (n) => /shadow|focus-ring/.test(n), (n) => `<div class="st-stage"><div class="st-box" style="box-shadow:var(${n})"></div></div>`],
    ["Radius", (n) => /radius/.test(n), (n) => `<div class="st-stage"><div class="st-box st-box--edge" style="border-radius:var(${n})"></div></div>`],
    ["Type sizes", (n) => /^--(text-(2xs|xs|sm|base|lg|\d?xl)|heading-\d|icon-display|card-title)/.test(n), (n) => `<div class="st-type" style="font-size:var(${n})">Aa Rengøring</div>`],
    ["Spacing", (n) => /^--(space-|container-padding|section-padding|layout-gap|card-padding|[a-z]+-clearance)/.test(n), (n) => `<div class="st-stage st-stage--left"><div class="st-bar" style="width:var(${n})"></div></div>`],
    ["Other values", () => true, () => ""],
];

function tokens() {
    const css = fs.readFileSync(path.join(ROOT, "css", "tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const all = new Map();
    for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) if (!all.has(m[1])) all.set(m[1], m[2].trim().replace(/\s+/g, " "));
    // A token that only points at another one is drawn like the one it points at.
    const resolve = (v, depth = 0) => {
        const ref = /^var\((--[\w-]+)\)$/.exec(v);
        return ref && all.has(ref[1]) && depth < 5 ? resolve(all.get(ref[1]), depth + 1) : v;
    };
    const groups = KINDS.map(([name]) => ({ name, side: "", items: [] }));
    for (const [name, value] of all) {
        const i = KINDS.findIndex(([, test]) => test(name, resolve(value)));
        groups[i].items.push(item({ id: name, title: esc(name), sub: value, tile: true, body: KINDS[i][2](name) }));
    }
    return groups;
}

// ── Classes ──
const title = (file) => {
    const name = path.basename(file, ".css").replace(/-/g, " ");
    return name[0].toUpperCase() + name.slice(1);
};

// Which pages use each class: Map of class -> page addresses.
function usage(site) {
    // The front page of a side first, then the short paths, so a sample comes
    // from a page that is easy to recognise.
    const order = (u) => (u === "/index.html" || u === PLATFORM + "index.html" ? "0" : "1") + String(u.length).padStart(4, "0") + u;
    const pages = walk(site, ".html").map((f) => "/" + path.relative(site, f).split(path.sep).join("/"))
        .filter((u) => !u.startsWith(PLATFORM + "da/")).sort((a, b) => (order(a) < order(b) ? -1 : 1));
    const used = new Map();
    for (const url of pages) {
        const seen = new Set();
        for (const m of fs.readFileSync(path.join(site, url), "utf8").matchAll(/\sclass=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
            for (const c of (m[1] || m[2] || m[3]).split(/\s+/)) if (c) seen.add(c);
        }
        for (const c of seen) { if (!used.has(c)) used.set(c, []); used.get(c).push(url); }
    }
    return used;
}

function classes(site) {
    // Where each class is written first: that stylesheet is its home.
    const home = new Map();
    for (const file of walk(path.join(ROOT, "css"), ".css").sort()) {
        const css = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
        for (const m of css.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)) if (!home.has(m[1])) home.set(m[1], path.relative(ROOT, file).split(path.sep).join("/"));
    }
    const used = usage(site);

    // A block and its variants; the parts inside a block (block__part) are seen
    // in the block's own sample.
    const byFile = new Map();
    const names = [...home.keys()].filter((c) => used.has(c) && !c.includes("__"))
        .sort((a, b) => (a.split("--")[0] === b.split("--")[0] ? a.length - b.length : a < b ? -1 : 1));
    for (const c of names) {
        const file = home.get(c);
        if (file === "css/tokens.css" || file === "css/base.css" || file === "css/fonts.css") continue;
        if (!byFile.has(file)) byFile.set(file, { name: title(file), file, count: 0, sides: new Set(), items: [] });
        const g = byFile.get(file);
        g.count++;
        for (const side of ["facility", "platform"]) {
            const on = used.get(c).filter((u) => (u.startsWith(PLATFORM) ? "platform" : "facility") === side);
            if (!on.length) continue;
            g.sides.add(side);
            g.items.push(item({ id: "." + c, title: "." + esc(c), sub: `${on.length} ${on.length === 1 ? "page" : "pages"} · ${on[0]}`, side, body: frame(on[0], "." + c) }));
        }
    }
    // The shared stylesheets first, then the components, then the page styles.
    const depth = (f) => f.split("/").length + f;
    return [...byFile.values()].sort((a, b) => (depth(a.file) < depth(b.file) ? -1 : 1)).map((g) => ({ name: g.name, side: g.sides.size === 1 ? [...g.sides][0] : "", count: g.count, note: `${g.count} · ${g.file}`, items: g.items }));
}

const HEAD = (root) => `
<style>${fs.readFileSync(path.join(root, "css", "fonts.css"), "utf8")}
${fs.readFileSync(path.join(root, "css", "tokens.css"), "utf8")}</style>
<style>
.st-swatch, .st-stage { height: 96px; border: 1px solid #94a3b8; border-radius: 8px; overflow: hidden; }
.st-swatch--check { background: repeating-conic-gradient(#e2e8f0 0 25%, #fff 0 50%) 0 0 / 16px 16px; }
.st-swatch--check div { height: 100%; }
.st-stage { display: grid; place-items: center; background: #fff; }
.st-stage--left { justify-items: start; padding-left: 12px; }
.st-box { width: 96px; height: 56px; background: #fff; }
.st-box--edge { background: #344767; }
.st-bar { height: 24px; min-width: 1px; background: #344767; }
.st-type { height: 96px; display: flex; align-items: center; padding: 0 12px; overflow: hidden; white-space: nowrap; font-family: Montserrat, system-ui, sans-serif; font-weight: 600; line-height: 1; color: #1e293b; background: #fff; border: 1px solid #94a3b8; border-radius: 8px; }
</style>`;

function writeStylingOverview(site) {
    if (process.env.NETLIFY === "true") return 0;
    const groups = [...tokens(), ...classes(site)];
    const n = groups.reduce((sum, g) => sum + (g.count ?? g.items.length), 0);
    const out = path.join(site, "internal", "styling");
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "index.html"), boardPage({
        key: "styling", title: "Styling", summary: `${n} tokens and classes · drag to pan`, groups, head: HEAD(ROOT),
    }));
    return n;
}

module.exports = { writeStylingOverview, usage };

if (require.main === module) {
    const n = writeStylingOverview(path.join(ROOT, "_site"));
    console.log(n ? `styling: ${n} tokens and classes → /internal/styling/` : "styling: overview not written (Netlify build)");
}
