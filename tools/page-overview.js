#!/usr/bin/env node
// Page overview. Every built page of the site on one page, /internal/pages/,
// as a live, scaled preview: phone (390 px) and desktop (1440 px) side by
// side, grouped like the main menu. A click opens the page full size. A flag
// per page keeps a short note in the browser (localStorage); "Copy all flags"
// gives one text to paste into a task.
//
// Built locally only, like the photo inventory: npm run build writes it as its
// last step and the --serve site writes it after each build (.eleventy.js).
// On Netlify (NETLIFY=true) nothing is written, so it is never deployed. It is
// no Eleventy page, so it is in no sitemap and no check reads it.
//
//   node tools/page-overview.js

const fs = require("fs");
const path = require("path");

const PHONE = { width: 390, height: 780, scale: 0.6 };
const DESKTOP = { width: 1440, height: 900, scale: 0.4 };

// The groups. The first test that fits wins; ORDER is how they are shown,
// which follows the main menu.
const F = "/pages/facility/";
const GROUPS = [
    ["Front page", (u) => u === "/index.html"],
    ["Legal", (u) => /politik\.html$/.test(u)],
    ["Services", (u) => u.startsWith(F + "services/") || [F + "index.html", F + "saadan-arbejder-vi.html", F + "prisberegner.html"].includes(u)],
    ["Customer pages", (u) => u.startsWith(F + "brancher/")],
    ["Articles", (u) => u.startsWith(F + "indblik/artikler/") || u === F + "indblik/nyheder.html"],
    ["Careers and jobs", (u) => /^\/pages\/facility\/indblik\/(jobs\/|karriereomraader|soeg-job|hvorfor-dfmg)/.test(u)],
    ["ESG", (u) => u.startsWith(F + "sustainability/")],
    ["About and contact", (u) => u.startsWith(F + "indblik/") || u === F + "kontakt.html"],
    ["Platform (English)", (u) => u.startsWith("/pages/software/") && !u.startsWith("/pages/software/da/")],
    ["Platform (dansk)", (u) => u.startsWith("/pages/software/da/")],
    ["Other", () => true],
];
const ORDER = ["Front page", "Services", "Customer pages", "Articles", "Careers and jobs", "ESG", "About and contact",
    "Platform (English)", "Platform (dansk)", "Legal", "Other"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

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
        .sort();

    const pages = list.map((url) => {
        const file = path.join(site, url);
        const html = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
        const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || url;
        return { url, title, group: GROUPS.find(([, test]) => test(url))[0] };
    });

    const frame = (p, kind, size) =>
        `<a class="shot shot--${kind}" href="${esc(p.url)}" target="_blank" rel="noopener" title="Open ${esc(p.url)} full size">` +
        `<iframe data-src="${esc(p.url)}" width="${size.width}" height="${size.height}" tabindex="-1" title="${kind}: ${esc(p.url)}"></iframe>` +
        `<span class="shot__label">${kind === "phone" ? "Phone 390" : "Desktop 1440"}</span></a>`;

    const groups = ORDER.map((name) => [name, pages.filter((p) => p.group === name)]).filter(([, l]) => l.length);
    const body = groups.map(([name, l]) =>
        `<section class="group" id="${slug(name)}"><h2>${esc(name)} <small>${l.length}</small></h2>` +
        l.map((p) =>
            `<article class="page" data-path="${esc(p.url)}">` +
            `<header class="page__head"><div><h3>${p.title}</h3><code>${esc(p.url)}</code></div>` +
            `<button type="button" class="flag" aria-expanded="false">Flag</button></header>` +
            `<div class="note" hidden><textarea rows="2" maxlength="500" placeholder="What is wrong on this page?" aria-label="Note for ${esc(p.url)}"></textarea>` +
            `<div class="note__row"><button type="button" class="note__save">Save</button><button type="button" class="note__clear">Remove flag</button></div></div>` +
            `<div class="shots">${frame(p, "phone", PHONE)}${frame(p, "desktop", DESKTOP)}</div>` +
            `</article>`).join("") +
        `</section>`).join("");

    const out = path.join(site, "internal", "pages");
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "index.html"), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Page overview · DFMG internal</title>
<style>
* { box-sizing: border-box; }
body { margin: 0; font: 15px/1.5 system-ui, sans-serif; color: #1e293b; background: #f1f5f9; }
.bar { position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; padding: .75rem 1.5rem; background: #fff; border-bottom: 1px solid #cbd5e1; }
.bar h1 { margin: 0 auto 0 0; font-size: 1.125rem; }
.bar h1 small { font-weight: 400; color: #64748b; }
.bar nav { display: flex; flex-wrap: wrap; gap: .25rem .75rem; width: 100%; font-size: .8125rem; }
.bar nav a { color: #344767; }
button { font: inherit; cursor: pointer; padding: .375rem .75rem; border: 1px solid #94a3b8; border-radius: 6px; background: #fff; color: #1e293b; }
button:hover { background: #f1f5f9; }
.views { display: flex; }
.views button { border-radius: 0; margin-left: -1px; }
.views button:first-child { border-radius: 6px 0 0 6px; margin-left: 0; }
.views button:last-child { border-radius: 0 6px 6px 0; }
.views button[aria-pressed="true"], .flag[data-on] { background: #344767; border-color: #344767; color: #fff; }
.count { font-weight: 600; }
main { padding: 0 1.5rem 4rem; }
.group h2 { margin: 2.5rem 0 1rem; padding-top: 1rem; border-top: 2px solid #344767; font-size: 1.375rem; scroll-margin-top: 7rem; }
.group h2 small { font-weight: 400; color: #64748b; }
.page { margin-bottom: 1.5rem; padding: 1rem; background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; }
.page[data-flagged] { border-color: #b45309; box-shadow: 0 0 0 2px #fcd34d; }
.page__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
.page__head h3 { margin: 0; font-size: 1rem; }
.page__head code { font-size: .8125rem; color: #475569; overflow-wrap: anywhere; }
.note { margin-top: .75rem; }
.note textarea { display: block; width: 100%; max-width: 40rem; padding: .5rem; font: inherit; border: 1px solid #94a3b8; border-radius: 6px; }
.note__row { display: flex; gap: .5rem; margin-top: .5rem; }
.shots { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 1.5rem; margin-top: 1rem; }
.shot { position: relative; display: block; overflow: hidden; border: 1px solid #94a3b8; border-radius: 6px; background: #fff; }
.shot--phone { width: ${PHONE.width * PHONE.scale}px; height: ${PHONE.height * PHONE.scale}px; }
.shot--desktop { width: ${DESKTOP.width * DESKTOP.scale}px; height: ${DESKTOP.height * DESKTOP.scale}px; }
.shot iframe { border: 0; transform-origin: 0 0; pointer-events: none; }
.shot--phone iframe { transform: scale(${PHONE.scale}); }
.shot--desktop iframe { transform: scale(${DESKTOP.scale}); }
.shot__label { position: absolute; right: 0; bottom: 0; padding: .125rem .5rem; font-size: .75rem; background: #344767; color: #fff; border-radius: 6px 0 0 0; }
.shot:hover, .shot:focus-visible { outline: 3px solid #4285f4; outline-offset: 2px; }
body[data-view="phone"] .shot--desktop, body[data-view="desktop"] .shot--phone { display: none; }
.toast { position: fixed; right: 1.5rem; bottom: 1.5rem; max-width: 32rem; padding: .75rem 1rem; background: #1e293b; color: #fff; border-radius: 8px; }
.toast textarea { display: block; width: 28rem; max-width: 80vw; height: 10rem; margin-top: .5rem; font: 13px/1.4 ui-monospace, monospace; }
</style>
</head>
<body data-view="both">
<div class="bar">
<h1>Page overview <small>${pages.length} pages · local only</small></h1>
<div class="views" role="group" aria-label="Which previews to show">
<button type="button" data-view="both" aria-pressed="true">Both</button><button type="button" data-view="phone" aria-pressed="false">Phone only</button><button type="button" data-view="desktop" aria-pressed="false">Desktop only</button>
</div>
<span class="count">Flags <span id="count">0</span></span>
<button type="button" id="copy">Copy all flags</button>
<nav>${groups.map(([name, l]) => `<a href="#${slug(name)}">${esc(name)} (${l.length})</a>`).join("")}</nav>
</div>
<main>${body}</main>
<script>
(function () {
    var KEY = "dfmg-page-flags", VIEW = "dfmg-page-view";
    var read = function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    var flags = read();
    var save = function () { localStorage.setItem(KEY, JSON.stringify(flags)); paint(); };
    var pages = [].slice.call(document.querySelectorAll(".page"));

    function paint() {
        var n = 0;
        pages.forEach(function (el) {
            var note = flags[el.dataset.path];
            var on = typeof note === "string";
            if (on) n++;
            el.toggleAttribute("data-flagged", on);
            var b = el.querySelector(".flag");
            b.toggleAttribute("data-on", on);
            b.textContent = on ? "Flagged" : "Flag";
        });
        document.getElementById("count").textContent = n;
    }

    // The previews load when they come near the screen, not all at once.
    var seen = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
            if (!e.isIntersecting) return;
            e.target.querySelectorAll("iframe[data-src]").forEach(function (f) { f.src = f.dataset.src; f.removeAttribute("data-src"); });
            seen.unobserve(e.target);
        });
    }, { rootMargin: "600px 0px" });
    pages.forEach(function (el) { seen.observe(el); });

    function setView(view) {
        document.body.dataset.view = view;
        document.querySelectorAll(".views button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.view === view)); });
        localStorage.setItem(VIEW, view);
    }
    document.querySelector(".views").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-view]");
        if (b) setView(b.dataset.view);
    });
    var stored = localStorage.getItem(VIEW);
    if (stored === "phone" || stored === "desktop") setView(stored);

    document.querySelector("main").addEventListener("click", function (e) {
        var page = e.target.closest(".page");
        if (!page) return;
        var note = page.querySelector(".note"), text = note.querySelector("textarea"), path = page.dataset.path;
        if (e.target.closest(".flag")) {
            note.hidden = !note.hidden;
            e.target.closest(".flag").setAttribute("aria-expanded", String(!note.hidden));
            if (!note.hidden) { text.value = flags[path] || ""; text.focus(); }
        } else if (e.target.closest(".note__save")) {
            flags[path] = text.value.trim(); save(); note.hidden = true;
        } else if (e.target.closest(".note__clear")) {
            delete flags[path]; text.value = ""; save(); note.hidden = true;
        }
    });

    function toast(message, text) {
        var old = document.querySelector(".toast"); if (old) old.remove();
        var t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = message;
        if (text) { var a = document.createElement("textarea"); a.readOnly = true; a.value = text; t.appendChild(a); a.focus(); a.select(); }
        document.body.appendChild(t);
        if (!text) setTimeout(function () { t.remove(); }, 3000);
    }

    document.getElementById("copy").addEventListener("click", function () {
        var paths = pages.map(function (el) { return el.dataset.path; }).filter(function (p) { return typeof flags[p] === "string"; });
        // Flags of pages that no longer exist are kept in the text, marked.
        var gone = Object.keys(flags).filter(function (p) { return paths.indexOf(p) < 0; });
        if (!paths.length && !gone.length) { toast("No flags yet."); return; }
        var line = function (p) { return p + ": " + (flags[p] || "(no note)"); };
        var text = "Page flags (" + (paths.length + gone.length) + ")\\n" + paths.map(line).join("\\n") +
            (gone.length ? "\\nNo longer built:\\n" + gone.map(line).join("\\n") : "");
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { toast("Copied " + (paths.length + gone.length) + " flags."); }, function () { toast("Copy this:", text); });
        } else { toast("Copy this:", text); }
    });

    paint();
})();
</script>
</body>
</html>
`);
    return pages.length;
}

module.exports = { writePageOverview };

if (require.main === module) {
    const n = writePageOverview(path.resolve(__dirname, "..", "_site"));
    console.log(n ? `pages: ${n} pages → /internal/pages/` : "pages: overview not written (Netlify build)");
}
