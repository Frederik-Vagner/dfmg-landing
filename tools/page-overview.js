#!/usr/bin/env node
// Page overview. Every built page of the site on one board, /internal/pages/,
// as a live, scaled preview of the whole page, in rows that follow the main menu. The board is
// panned by dragging and zoomed like a design tool; a toggle switches between
// the facility side and the platform, another between phone (390 px) and
// desktop (1440 px) previews, a third between the English and the Danish
// platform pages. A click opens the page full
// size. A flag per page keeps a short note in the browser (localStorage);
// "Copy all flags" gives one text to paste into a task.
//
// Built locally only, like the photo inventory: npm run build writes it as its
// last step and the --serve site writes it after each build (.eleventy.js).
// On Netlify (NETLIFY=true) nothing is written, so it is never deployed. It is
// no Eleventy page, so it is in no sitemap and no check reads it.
//
//   node tools/page-overview.js

const fs = require("fs");
const path = require("path");
const { switcher } = require("./internal-nav");

// A preview is as wide as the device and shows the whole page, at half size on
// the board; height is one screen, until the page has loaded and is measured.
const PHONE = { width: 390, height: 844, scale: 0.5 };
const DESKTOP = { width: 1440, height: 900, scale: 0.5 };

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
        .sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));

    const pages = list.map((url) => {
        const file = path.join(site, url);
        const html = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
        const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || url;
        return { url, title, lang: langOf(url), group: GROUPS.find(([, test]) => test(url))[0] };
    });

    const frame = (p, kind, size) =>
        `<a class="shot shot--${kind}" href="${esc(p.url)}" target="_blank" rel="noopener" draggable="false" title="Open ${esc(p.url)} full size">` +
        `<iframe data-src="${esc(p.url)}" data-screen="${size.height}" data-scale="${size.scale}" width="${size.width}" height="${size.height}" tabindex="-1" title="${kind}: ${esc(p.url)}"></iframe></a>`;

    // A group in two languages is counted once: its pages, not its files.
    const count = (l) => (l.some((p) => p.lang) ? `${l.filter((p) => p.lang !== "da").length} · English and dansk` : l.length);
    // The two sides of the site: the board shows one at a time.
    const sideOf = (name) => (name === "Platform" ? "platform" : "facility");
    const groups = ORDER.map((name) => [name, pages.filter((p) => p.group === name)]).filter(([, l]) => l.length);
    const body = groups.map(([name, l]) =>
        `<section class="group" id="${slug(name)}" data-side="${sideOf(name)}"><h2>${esc(name)} <small>${count(l)}</small></h2><div class="row">` +
        l.map((p) =>
            `<article class="page" data-path="${esc(p.url)}"${p.lang ? ` data-lang="${p.lang}"` : ""}>` +
            `<header class="page__head"><div class="page__name"><h3>${p.title}</h3><code>${esc(p.url)}</code></div>` +
            `<button type="button" class="flag">Flag</button></header>` +
            `<p class="page__note" hidden></p>` +
            frame(p, "phone", PHONE) + frame(p, "desktop", DESKTOP) +
            `</article>`).join("") +
        `</div></section>`).join("");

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
html, body { height: 100%; }
body { margin: 0; display: flex; flex-direction: column; font: 15px/1.5 system-ui, sans-serif; color: #1e293b; background: #e2e8f0; overflow: hidden; }
.bar { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; padding: .625rem 1rem; background: #fff; border-bottom: 1px solid #cbd5e1; }
.bar h1 { margin: 0; font-size: 1.125rem; }
.bar .hint { margin-right: auto; }
.bar h1 small { font-weight: 400; color: #64748b; }
.bar nav { display: flex; flex-wrap: wrap; gap: .25rem .5rem; width: 100%; font-size: .8125rem; }
button { font: inherit; cursor: pointer; padding: .375rem .75rem; border: 1px solid #94a3b8; border-radius: 6px; background: #fff; color: #1e293b; }
button:hover { background: #f1f5f9; }
.bar nav button { padding: .125rem .5rem; }
.set { display: flex; }
.set button { border-radius: 0; margin-left: -1px; }
.set button:first-child { border-radius: 6px 0 0 6px; margin-left: 0; }
.set button:last-child { border-radius: 0 6px 6px 0; }
.set button[aria-pressed="true"], .flag[data-on] { background: #344767; border-color: #344767; color: #fff; }
#zoom { min-width: 4.25rem; }
.count { font-weight: 600; }

/* The board: drag to pan, pinch or Ctrl + wheel to zoom. */
.view { flex: 1; position: relative; overflow: hidden; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none;
    background-image: radial-gradient(#cbd5e1 1px, transparent 1px); background-size: 24px 24px; }
.view[data-panning] { cursor: grabbing; }
.board { position: absolute; left: 0; top: 0; width: max-content; padding: 40px; transform-origin: 0 0; will-change: transform; }
.group { margin-bottom: 96px; }
.group h2 { margin: 0 0 20px; font-size: 40px; line-height: 1.2; color: #344767; }
.group h2 small { font-weight: 400; color: #64748b; }
/* A long group wraps, so the board stays compact enough to see as a whole. */
.row { display: grid; grid-template-columns: repeat(8, max-content); align-items: start; gap: 56px 48px; }
body[data-kind="phone"] .row { grid-template-columns: repeat(12, max-content); }
.page { flex: none; }
.page__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 8px; }
.page__name { min-width: 0; }
.page__head h3 { margin: 0; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.page__head code { display: block; font-size: 12px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.page__note { margin: 0 0 8px; padding: 6px 10px; font-size: 13px; background: #fef3c7; border-left: 4px solid #b45309; overflow-wrap: anywhere; }
.flag { flex: none; padding: 2px 10px; font-size: 13px; }
.shot { position: relative; display: block; overflow: hidden; border: 1px solid #94a3b8; border-radius: 8px; background: #fff; box-shadow: 0 2px 8px rgba(15, 23, 42, .12); cursor: pointer; }
.page[data-flagged] .shot { border-color: #b45309; box-shadow: 0 0 0 4px #fcd34d; }
.shot--phone, body[data-kind="phone"] .page { width: ${PHONE.width * PHONE.scale}px; }
.shot--desktop, body[data-kind="desktop"] .page { width: ${DESKTOP.width * DESKTOP.scale}px; }
.shot--phone { height: ${PHONE.height * PHONE.scale}px; }
.shot--desktop { height: ${DESKTOP.height * DESKTOP.scale}px; }
.shot iframe { border: 0; transform-origin: 0 0; pointer-events: none; }
.shot--phone iframe { transform: scale(${PHONE.scale}); }
.shot--desktop iframe { transform: scale(${DESKTOP.scale}); }
.shot:hover, .shot:focus-visible { outline: 3px solid #4285f4; outline-offset: 3px; }
body[data-kind="phone"] .shot--desktop, body[data-kind="desktop"] .shot--phone { display: none; }
body[data-side="facility"] :is(.group, nav button)[data-side="platform"],
body[data-side="platform"] :is(.group, nav button)[data-side="facility"],
body[data-side="facility"] #langs { display: none; }
body[data-lang="en"] .page[data-lang="da"], body[data-lang="da"] .page[data-lang="en"] { display: none; }

.panel { position: fixed; right: 1rem; bottom: 1rem; z-index: 5; width: 26rem; max-width: calc(100vw - 2rem); padding: 1rem; background: #fff; border: 1px solid #94a3b8; border-radius: 10px; box-shadow: 0 8px 30px rgba(15, 23, 42, .25); }
.panel code { display: block; margin-bottom: .5rem; font-size: .8125rem; overflow-wrap: anywhere; }
.panel textarea { display: block; width: 100%; padding: .5rem; font: inherit; border: 1px solid #94a3b8; border-radius: 6px; }
.panel__row { display: flex; gap: .5rem; margin-top: .5rem; }
.toast { position: fixed; left: 1rem; bottom: 1rem; z-index: 6; max-width: 32rem; padding: .75rem 1rem; background: #1e293b; color: #fff; border-radius: 8px; }
.toast textarea { display: block; width: 28rem; max-width: 80vw; height: 10rem; margin-top: .5rem; font: 13px/1.4 ui-monospace, monospace; }
.hint { margin: 0; font-size: .8125rem; color: #64748b; }
</style>
</head>
<body data-side="facility" data-kind="desktop" data-lang="en">
<div class="bar">
<h1>Page overview <small>${pages.length} pages · local only</small></h1>
${switcher("pages")}
<p class="hint">Drag to pan · scroll to move · pinch or Ctrl + scroll to zoom</p>
<div class="set" id="sides" role="group" aria-label="Which side of the site to show">
<button type="button" data-side="facility" aria-pressed="true">Facility</button><button type="button" data-side="platform" aria-pressed="false">Platform</button>
</div>
<div class="set" id="kinds" role="group" aria-label="Which preview to show">
<button type="button" data-kind="phone" aria-pressed="false">Phone</button><button type="button" data-kind="desktop" aria-pressed="true">Desktop</button>
</div>
<div class="set" id="langs" role="group" aria-label="Language of the platform pages" title="The platform pages; the rest of the site is in Danish only">
<button type="button" data-lang="en" aria-pressed="true">English</button><button type="button" data-lang="da" aria-pressed="false">Dansk</button>
</div>
<div class="set" role="group" aria-label="Zoom">
<button type="button" id="out" aria-label="Zoom out">−</button><button type="button" id="zoom" title="Back to 100%">100%</button><button type="button" id="in" aria-label="Zoom in">+</button><button type="button" id="fit">Fit all</button>
</div>
<span class="count">Flags <span id="count">0</span></span>
<button type="button" id="copy">Copy all flags</button>
<nav aria-label="Go to a group">${groups.map(([name, l]) => `<button type="button" data-go="${slug(name)}" data-side="${sideOf(name)}">${esc(name)} (${l.some((p) => p.lang) ? l.filter((p) => p.lang !== "da").length : l.length})</button>`).join("")}</nav>
</div>
<div class="view" id="view"><div class="board" id="board">${body}</div></div>
<div class="panel" id="panel" hidden>
<code id="panelPath"></code>
<textarea id="panelText" rows="3" maxlength="500" placeholder="What is wrong on this page?" aria-label="Note for the flagged page"></textarea>
<div class="panel__row"><button type="button" id="panelSave">Save flag</button><button type="button" id="panelClear">Remove flag</button><button type="button" id="panelClose">Cancel</button></div>
</div>
<script>
(function () {
    var KEY = "dfmg-page-flags", STATE = "dfmg-page-board";
    var load = function (k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
    var flags = load(KEY), state = load(STATE);
    var view = document.getElementById("view"), board = document.getElementById("board");
    var pages = [].slice.call(document.querySelectorAll(".page"));
    var x = +state.x || 0, y = +state.y || 0, z = +state.z || 0.6;
    var MIN = 0.05, MAX = 2;

    // ── The board ──
    function apply() {
        board.style.transform = "translate(" + x + "px," + y + "px) scale(" + z + ")";
        document.getElementById("zoom").textContent = Math.round(z * 100) + "%";
        clearTimeout(apply.t);
        apply.t = setTimeout(function () { localStorage.setItem(STATE, JSON.stringify({ x: x, y: y, z: z, kind: document.body.dataset.kind, lang: document.body.dataset.lang, side: document.body.dataset.side })); }, 200);
    }
    // Zoom so that the point (cx, cy) of the view stays where it is.
    function zoomTo(nz, cx, cy) {
        nz = Math.min(MAX, Math.max(MIN, nz));
        x = cx - (cx - x) * (nz / z); y = cy - (cy - y) * (nz / z); z = nz; apply();
    }
    function centre() { return [view.clientWidth / 2, view.clientHeight / 2]; }
    function fit() {
        var w = board.offsetWidth, h = board.offsetHeight;
        z = Math.min(MAX, Math.max(MIN, Math.min(view.clientWidth / w, view.clientHeight / h)));
        x = (view.clientWidth - w * z) / 2; y = Math.max(0, (view.clientHeight - h * z) / 2); apply();
    }
    function goTo(el) {
        // offsetLeft/Top are in board pixels, before the zoom.
        x = 24 - el.offsetLeft * z; y = 24 - el.offsetTop * z; apply();
    }

    var drag = null, moved = false;
    view.addEventListener("pointerdown", function (e) {
        if (e.button !== 0 || e.target.closest("button")) return;
        drag = { px: e.clientX, py: e.clientY, x: x, y: y, id: e.pointerId }; moved = false;
    });
    view.addEventListener("pointermove", function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.px, dy = e.clientY - drag.py;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
        if (!moved) { moved = true; view.setPointerCapture(drag.id); view.setAttribute("data-panning", ""); }
        x = drag.x + dx; y = drag.y + dy; apply();
    });
    function endDrag() { drag = null; view.removeAttribute("data-panning"); }
    view.addEventListener("pointerup", endDrag);
    view.addEventListener("pointercancel", endDrag);
    // A drag that ends on a preview must not open it.
    view.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);

    view.addEventListener("wheel", function (e) {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
            var r = view.getBoundingClientRect();
            zoomTo(z * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
        } else {
            x -= e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX; y -= e.shiftKey && !e.deltaX ? 0 : e.deltaY; apply();
        }
    }, { passive: false });

    document.getElementById("in").onclick = function () { var c = centre(); zoomTo(z * 1.25, c[0], c[1]); };
    document.getElementById("out").onclick = function () { var c = centre(); zoomTo(z / 1.25, c[0], c[1]); };
    document.getElementById("zoom").onclick = function () { var c = centre(); zoomTo(1, c[0], c[1]); };
    document.getElementById("fit").onclick = fit;
    document.querySelector(".bar nav").addEventListener("click", function (e) {
        var b = e.target.closest("[data-go]"); if (b) goTo(document.getElementById(b.dataset.go));
    });
    document.addEventListener("keydown", function (e) {
        if (e.target.closest("textarea, input")) return;
        var c = centre(), step = 80;
        if (e.key === "+" || e.key === "=") zoomTo(z * 1.25, c[0], c[1]);
        else if (e.key === "-") zoomTo(z / 1.25, c[0], c[1]);
        else if (e.key === "0") fit();
        else if (e.key === "ArrowLeft") { x += step; apply(); }
        else if (e.key === "ArrowRight") { x -= step; apply(); }
        else if (e.key === "ArrowUp") { y += step; apply(); }
        else if (e.key === "ArrowDown") { y -= step; apply(); }
        else return;
        e.preventDefault();
    });

    // ── Phone or desktop ──
    function setKind(kind) {
        document.body.dataset.kind = kind;
        document.querySelectorAll("#kinds button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.kind === kind)); });
        apply();
    }
    document.getElementById("kinds").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-kind]"); if (b) setKind(b.dataset.kind);
    });

    // ── Facility or platform ──
    // The two sides are different boards, so a switch starts at the top left.
    function setSide(side, keepPlace) {
        document.body.dataset.side = side;
        document.querySelectorAll("#sides button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.side === side)); });
        if (!keepPlace) { x = 24; y = 24; }
        apply();
    }
    document.getElementById("sides").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-side]"); if (b) setSide(b.dataset.side);
    });

    // ── English or Danish (the platform pages) ──
    function setLang(lang) {
        document.body.dataset.lang = lang;
        document.querySelectorAll("#langs button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.lang === lang)); });
        apply();
    }
    document.getElementById("langs").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-lang]"); if (b) setLang(b.dataset.lang);
    });

    // ── A preview shows the whole page, not one screen ──
    // The frame is made as tall as its page. A height written in vh (a hero
    // that fills the screen) would grow with the frame, so those are first
    // fixed to the height of a real screen.
    var VH = /(-?\\d*\\.?\\d+)[dsl]?vh\\b/g;
    function fixScreenHeights(doc, screen) {
        function walk(rules) {
            for (var i = 0; i < rules.length; i++) {
                var r = rules[i];
                if (r.style) {
                    for (var j = 0; j < r.style.length; j++) {
                        var name = r.style[j], value = r.style.getPropertyValue(name);
                        if (value.indexOf("vh") < 0) continue;
                        r.style.setProperty(name, value.replace(VH, function (m, n) { return (n * screen / 100) + "px"; }), r.style.getPropertyPriority(name));
                    }
                }
                if (r.cssRules) walk(r.cssRules);
            }
        }
        for (var s = 0; s < doc.styleSheets.length; s++) { try { walk(doc.styleSheets[s].cssRules); } catch (e) { /* a sheet from elsewhere */ } }
    }
    function whole(f) {
        try {
            var doc = f.contentDocument, screen = +f.dataset.screen;
            var root = doc.documentElement;
            if (!root.hasAttribute("data-overview-fixed")) { fixScreenHeights(doc, screen); root.setAttribute("data-overview-fixed", ""); }
            // Measured at screen height, or the page could never get shorter.
            f.style.height = screen + "px";
            var h = Math.max(screen, doc.documentElement.scrollHeight, doc.body ? doc.body.scrollHeight : 0);
            f.style.height = h + "px";
            f.parentNode.style.height = (h * +f.dataset.scale) + "px";
        } catch (e) { /* keep the one-screen preview */ }
    }

    // ── Previews load when they come into the view, a few at a time ──
    var queue = [], busy = 0;
    function next() {
        while (busy < 4 && queue.length) {
            var f = queue.shift();
            if (!f.dataset.src) continue;
            busy++;
            f.addEventListener("load", function () { busy--; next(); }, { once: true });
            // Measured again as pictures and fonts arrive. A page that forwards to
            // another one loads twice, so this listens to every load.
            f.addEventListener("load", function () { var frame = this; [0, 1000, 3000, 6000].forEach(function (ms) { setTimeout(function () { whole(frame); }, ms); }); });
            f.src = f.dataset.src; f.removeAttribute("data-src");
        }
    }
    var seen = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
            if (!e.isIntersecting) return;
            seen.unobserve(e.target);
            var f = e.target.querySelector("iframe[data-src]"); if (f) { queue.push(f); next(); }
        });
    }, { root: view, rootMargin: "200px" });
    document.querySelectorAll(".shot").forEach(function (s) { seen.observe(s); });

    // ── Flags ──
    var panel = document.getElementById("panel"), panelText = document.getElementById("panelText"), current = null;
    function paint() {
        var n = 0;
        pages.forEach(function (el) {
            var note = flags[el.dataset.path], on = typeof note === "string";
            if (on) n++;
            el.toggleAttribute("data-flagged", on);
            var b = el.querySelector(".flag"); b.toggleAttribute("data-on", on); b.textContent = on ? "Flagged" : "Flag";
            var p = el.querySelector(".page__note"); p.hidden = !(on && note); p.textContent = on ? note : "";
        });
        document.getElementById("count").textContent = n;
    }
    function save() { localStorage.setItem(KEY, JSON.stringify(flags)); paint(); }
    function close() { panel.hidden = true; current = null; }
    board.addEventListener("click", function (e) {
        var b = e.target.closest(".flag"); if (!b) return;
        current = b.closest(".page").dataset.path;
        document.getElementById("panelPath").textContent = current;
        panelText.value = flags[current] || ""; panel.hidden = false; panelText.focus();
    });
    document.getElementById("panelSave").onclick = function () { flags[current] = panelText.value.trim(); save(); close(); };
    document.getElementById("panelClear").onclick = function () { delete flags[current]; save(); close(); };
    document.getElementById("panelClose").onclick = close;
    panel.addEventListener("keydown", function (e) {
        if (e.key === "Escape") close();
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) document.getElementById("panelSave").click();
    });

    function toast(message, text) {
        var old = document.querySelector(".toast"); if (old) old.remove();
        var t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = message;
        if (text) { var a = document.createElement("textarea"); a.readOnly = true; a.value = text; t.appendChild(a); }
        document.body.appendChild(t);
        if (text) { t.querySelector("textarea").focus(); t.querySelector("textarea").select(); }
        else setTimeout(function () { t.remove(); }, 3000);
    }
    document.getElementById("copy").addEventListener("click", function () {
        var paths = pages.map(function (el) { return el.dataset.path; }).filter(function (p) { return typeof flags[p] === "string"; });
        // Flags of pages that are no longer built are kept in the text, marked.
        var gone = Object.keys(flags).filter(function (p) { return paths.indexOf(p) < 0; });
        var n = paths.length + gone.length;
        if (!n) { toast("No flags yet."); return; }
        var line = function (p) { return p + ": " + (flags[p] || "(no note)"); };
        var text = "Page flags (" + n + ")\\n" + paths.map(line).join("\\n") + (gone.length ? "\\nNo longer built:\\n" + gone.map(line).join("\\n") : "");
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { toast("Copied " + n + " flags."); }, function () { toast("Copy this:", text); });
        } else { toast("Copy this:", text); }
    });

    if (state.kind === "phone") setKind("phone");
    if (state.lang === "da") setLang("da");
    if (state.side === "platform") setSide("platform", true);
    paint();
    if (state.z) apply(); else { x = 24; y = 24; apply(); }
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
