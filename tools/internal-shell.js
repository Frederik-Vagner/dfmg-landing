// The shell of the local overviews under /internal/ (pages, CTA boxes,
// photos): one top bar and one set of controls for all of them, so a review
// never has to leave /internal/.
//
// The bar holds the menu that switches overview, and the same controls
// everywhere: Facility / Platform, Phone / Desktop, English / Dansk (shown
// when the overview has pages in two languages), zoom, the flag counter and
// "Copy all flags". The choices are kept in the browser and shared by the
// three overviews; flags are too, so one copy gives the notes from all three.
//
// An overview is one of two kinds:
//   board   its content lies on a board that is panned by dragging and
//           zoomed like a design tool (pages, CTA boxes). boardPage() writes
//           the whole document from groups of items.
//   scroll  a normal page that scrolls; zoom scales its content (photos).
//           It builds its own document around bar(), CSS and script().
//
// What the shell looks for in an overview's markup:
//   [data-side="facility|platform"]  shown on that side only
//   [data-lang="en|da"]              shown in that language only
//   [data-flag-id]                   something that can be flagged; holds a
//                                    button.ix-flag and, if wanted, a
//                                    p.ix-note that shows the saved note
//   iframe[data-src]                 a live preview on a board (see frame())
//
// Never deployed: the tools that use this write nothing when NETLIFY=true.

// The overviews, in the order of the menu.
const OVERVIEWS = [
    ["pages", "Pages", "/internal/pages/"],
    ["cta", "CTA boxes", "/internal/cta/"],
    ["photos", "Photos", "/internal/photos/"],
    ["styling", "Styling", "/internal/styling/"],
    ["problems", "Known problems", "/internal/problems/"],
];

const PHONE = { width: 390, height: 844, scale: 0.5 };
const DESKTOP = { width: 1440, height: 900, scale: 0.5 };

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

// The top bar. key: this overview. summary: the short line after the title.
// groups (boards only): [{ name, side, count }] become the buttons that jump
// to a group.
//
// Below the main bar lies a second one, for what only this overview has: the
// group buttons of a board, or the overview's own controls (sub, as HTML).
function bar({ key, summary = "", groups = [], board = true, sub = "" }) {
    const second = groups.length
        ? `<nav class="ix-nav" aria-label="Go to a group">${groups.map((g) => `<button type="button" data-ix-go="${slug(g.name)}" data-side="${g.side}">${esc(g.name)} (${g.count})</button>`).join("")}</nav>`
        : sub;
    const label = OVERVIEWS.find(([k]) => k === key);
    if (!label) throw new Error(`internal-shell: unknown overview "${key}"`);
    return `<div class="ix-top"><div class="ix-bar">
<strong class="ix-brand">DFMG internal</strong>
<select class="ix-switch" aria-label="Switch overview" onchange="location.href=this.value">${OVERVIEWS.map(([k, l, href]) => `<option value="${href}"${k === key ? " selected" : ""}>${l}</option>`).join("")}</select>
<span class="ix-summary">${esc(summary)}</span>
<div class="ix-set" id="ix-sides" role="group" aria-label="Which side of the site to show"><button type="button" data-ix-side="facility" aria-pressed="true">Facility</button><button type="button" data-ix-side="platform" aria-pressed="false">Platform</button></div>
<div class="ix-set" id="ix-kinds" role="group" aria-label="Which preview to show"><button type="button" data-ix-kind="phone" aria-pressed="false">Phone</button><button type="button" data-ix-kind="desktop" aria-pressed="true">Desktop</button></div>
<div class="ix-set" id="ix-langs" role="group" aria-label="Language of the platform pages" hidden><button type="button" data-ix-lang="en" aria-pressed="true">English</button><button type="button" data-ix-lang="da" aria-pressed="false">Dansk</button></div>
<div class="ix-set" role="group" aria-label="Zoom"><button type="button" id="ix-out" aria-label="Zoom out">−</button><button type="button" id="ix-zoom" title="Back to 100%">100%</button><button type="button" id="ix-in" aria-label="Zoom in">+</button>${board ? `<button type="button" id="ix-fit">Fit all</button>` : ""}</div>
<span class="ix-count">Flags <span id="ix-count">0</span></span>
<button type="button" id="ix-copy">Copy all flags</button>
</div>${second ? `
<div class="ix-sub">${second}</div>` : ""}</div>
<div class="ix-panel" id="ix-panel" hidden>
<code id="ix-panel-id"></code>
<textarea id="ix-panel-text" rows="3" maxlength="500" placeholder="What is wrong here?" aria-label="Note for the flag"></textarea>
<div class="ix-panel__row"><button type="button" id="ix-panel-save">Save flag</button><button type="button" id="ix-panel-clear">Remove flag</button><button type="button" id="ix-panel-close">Cancel</button></div>
</div>`;
}

// The bar, the flag parts and the side / language rules: for every overview.
const BAR_CSS = `
.ix-top { position: sticky; top: 0; z-index: 50; font: 15px/1.5 system-ui, sans-serif; color: #1e293b; }
.ix-bar, .ix-sub { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .75rem; padding: .625rem 1rem; background: #fff; border-bottom: 1px solid #cbd5e1; }
/* The second bar: what only this overview has. */
.ix-sub { padding-block: .5rem; background: #f8fafc; font-size: .875rem; }
.ix-top button, .ix-panel button, .ix-flag, .ix-switch { font: inherit; cursor: pointer; padding: .375rem .75rem; border: 1px solid #94a3b8; border-radius: 6px; background: #fff; color: #1e293b; }
.ix-top button:hover, .ix-panel button:hover, .ix-flag:hover { background: #f1f5f9; }
.ix-brand { font-size: 1.0625rem; }
.ix-switch { padding: .375rem .5rem; font-weight: 600; }
.ix-summary { margin-right: auto; font-size: .875rem; color: #64748b; }
.ix-set { display: flex; }
.ix-set[hidden] { display: none; }
.ix-set button { border-radius: 0; margin-left: -1px; }
.ix-set button:first-child { border-radius: 6px 0 0 6px; margin-left: 0; }
.ix-set button:last-child { border-radius: 0 6px 6px 0; }
.ix-top .ix-set button[aria-pressed="true"], .ix-flag[data-on] { background: #344767; border-color: #344767; color: #fff; }
#ix-zoom { min-width: 4.25rem; }
.ix-count { font-weight: 600; }
.ix-nav { display: flex; flex-wrap: wrap; gap: .25rem .5rem; }
.ix-top .ix-sub button { padding: .25rem .625rem; }
.ix-sub input { font: inherit; margin-left: auto; width: 20rem; max-width: 100%; padding: .25rem .625rem; border: 1px solid #94a3b8; border-radius: 6px; background: #fff; color: #1e293b; }
.ix-flag { flex: none; padding: 2px 10px; font: 13px/1.5 system-ui, sans-serif; }
.ix-note { margin: 0 0 8px; padding: 6px 10px; font: 13px/1.5 system-ui, sans-serif; color: #1e293b; background: #fef3c7; border-left: 4px solid #b45309; overflow-wrap: anywhere; }
.ix-note[hidden] { display: none; }
.ix-panel { position: fixed; right: 1rem; bottom: 1rem; z-index: 60; width: 26rem; max-width: calc(100vw - 2rem); padding: 1rem; font: 15px/1.5 system-ui, sans-serif; background: #fff; border: 1px solid #94a3b8; border-radius: 10px; box-shadow: 0 8px 30px rgba(15, 23, 42, .25); }
.ix-panel[hidden] { display: none; }
.ix-panel code { display: block; margin-bottom: .5rem; font-size: .8125rem; overflow-wrap: anywhere; }
.ix-panel textarea { display: block; width: 100%; box-sizing: border-box; padding: .5rem; font: inherit; border: 1px solid #94a3b8; border-radius: 6px; }
.ix-panel__row { display: flex; gap: .5rem; margin-top: .5rem; }
.ix-toast { position: fixed; left: 1rem; bottom: 1rem; z-index: 61; max-width: 32rem; padding: .75rem 1rem; font: 15px/1.5 system-ui, sans-serif; background: #1e293b; color: #fff; border-radius: 8px; }
.ix-toast textarea { display: block; width: 28rem; max-width: 80vw; height: 10rem; margin-top: .5rem; font: 13px/1.4 ui-monospace, monospace; }
body[data-ix-side="facility"] [data-side="platform"], body[data-ix-side="platform"] [data-side="facility"] { display: none !important; }
body[data-ix-lang="en"] [data-lang="da"], body[data-ix-lang="da"] [data-lang="en"] { display: none !important; }
`;

// A live preview of a page: on a board, or small beside a row of a list.
const SHOT_CSS = `
.ix-shot { position: relative; display: block; overflow: hidden; border: 1px solid #94a3b8; border-radius: 8px; background: #fff; box-shadow: 0 2px 8px rgba(15, 23, 42, .12); cursor: pointer; }
.ix-item[data-flagged] .ix-shot { border-color: #b45309; box-shadow: 0 0 0 4px #fcd34d; }
.ix-shot--phone { width: ${PHONE.width * PHONE.scale}px; }
.ix-shot--desktop { width: ${DESKTOP.width * DESKTOP.scale}px; }
.ix-shot--phone { height: ${PHONE.height * PHONE.scale}px; }
.ix-shot--desktop { height: ${DESKTOP.height * DESKTOP.scale}px; }
/* A preview of one part of a page is low; its real height comes when it has loaded. */
.ix-shot--crop { height: 120px; }
.ix-shot[data-empty] { height: 64px; }
.ix-shot[data-empty] iframe { visibility: hidden; }
.ix-shot[data-empty]::after { content: "Not shown at this size"; position: absolute; inset: 0; display: grid; place-items: center; font-size: 13px; color: #64748b; }
/* A tile: a small thing with no page behind it (a colour, a size). */
body[data-ix-kind] .ix-item.ix-item--tile { width: 220px; }
.ix-item--tile .ix-item__head h3 { font: 600 13px/1.5 ui-monospace, monospace; }
.ix-shot iframe { display: block; border: 0; transform-origin: 0 0; pointer-events: none; }
.ix-shot--phone iframe { transform: scale(${PHONE.scale}); }
.ix-shot--desktop iframe { transform: scale(${DESKTOP.scale}); }
.ix-shot:hover, .ix-shot:focus-visible { outline: 3px solid #4285f4; outline-offset: 3px; }
body[data-ix-kind="phone"] .ix-shot--desktop, body[data-ix-kind="desktop"] .ix-shot--phone { display: none; }
`;

// The board and what lies on it.
const BOARD_CSS = `
* { box-sizing: border-box; }
html, body { height: 100%; }
body { margin: 0; display: flex; flex-direction: column; font: 15px/1.5 system-ui, sans-serif; color: #1e293b; background: #e2e8f0; overflow: hidden; }
.ix-top { position: static; flex: none; }
.ix-view { flex: 1; position: relative; overflow: hidden; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none;
    background-image: radial-gradient(#cbd5e1 1px, transparent 1px); background-size: 24px 24px; }
.ix-view[data-panning] { cursor: grabbing; }
.ix-board { position: absolute; left: 0; top: 0; width: max-content; padding: 40px; transform-origin: 0 0; will-change: transform; }
.ix-group { margin-bottom: 96px; }
.ix-group h2 { margin: 0 0 20px; font-size: 40px; line-height: 1.2; color: #344767; }
.ix-group h2 small { font-weight: 400; color: #64748b; }
/* A long group wraps, so the board stays compact enough to see as a whole. */
.ix-row { display: grid; grid-template-columns: repeat(8, max-content); align-items: start; gap: 56px 48px; }
body[data-ix-kind="phone"] .ix-row { grid-template-columns: repeat(12, max-content); }
.ix-item { flex: none; }
body[data-ix-kind="phone"] .ix-item { width: ${PHONE.width * PHONE.scale}px; }
body[data-ix-kind="desktop"] .ix-item { width: ${DESKTOP.width * DESKTOP.scale}px; }
.ix-item__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 8px; }
.ix-item__name { min-width: 0; }
.ix-item__head h3 { margin: 0; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ix-item__head code, .ix-item__sub { display: block; font-size: 12px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${SHOT_CSS}
`;

// A live preview of a page on a board, in both sizes; the toggle shows one.
// crop: a selector; the preview then shows only that part of the page.
// small: for a list, not a board: at most this many pixels wide, and without
// a crop only the top of the page (one screen).
function frame(url, crop = "", small = 0) {
    const one = (kind, size) => {
        const scale = small ? Math.min(size.scale, small / size.width) : size.scale;
        // A crop finds its own size when it has loaded (data-fit: as large as fits).
        const fit = !small ? "" : crop ? ` style="width:${Math.min(small, size.width)}px"` : ` style="width:${size.width * scale}px;height:${size.height * scale}px"`;
        return `<a class="ix-shot ix-shot--${kind}${crop ? " ix-shot--crop" : ""}"${fit} href="${esc(url)}" target="_blank" rel="noopener" draggable="false" title="Open ${esc(url)} full size">` +
            `<iframe data-src="${esc(url)}" data-screen="${size.height}" data-scale="${scale}"${crop ? ` data-crop="${esc(crop)}"` : ""}${small && !crop ? " data-top" : ""}${small && crop ? ` data-fit="${small}"` : ""}${small ? ` style="transform:scale(${scale})"` : ""} width="${size.width}" height="${size.height}" tabindex="-1" title="${kind}: ${esc(url)}"></iframe></a>`;
    };
    return one("phone", PHONE) + one("desktop", DESKTOP);
}

// One thing on a board. id: what a flag is saved under (and shown in the copy).
// side, lang: shown on that side or in that language only. tile: a small one.
function item({ id, title, sub = "", lang = "", side = "", tile = false, body }) {
    return `<article class="ix-item${tile ? " ix-item--tile" : ""}" data-flag-id="${esc(id)}"${lang ? ` data-lang="${lang}"` : ""}${side ? ` data-side="${side}"` : ""}>` +
        `<header class="ix-item__head"><div class="ix-item__name"><h3>${title}</h3><code>${esc(sub || id)}</code></div>` +
        `<button type="button" class="ix-flag">Flag</button></header><p class="ix-note" hidden></p>${body}</article>`;
}

// A whole board overview. groups: [{ name, side, count, items: [html] }].
// head: more for the <head> (styles the items of this overview need).
function boardPage({ key, title, summary, groups, head = "" }) {
    const shown = groups.filter((g) => g.items.length);
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)} · DFMG internal</title>
<style>${BOARD_CSS}${BAR_CSS}</style>${head}
</head>
<body>
${bar({ key, summary, groups: shown.map((g) => ({ name: g.name, side: g.side, count: g.count ?? g.items.length })) })}
<div class="ix-view" id="ix-view"><div class="ix-board" id="ix-board">${shown.map((g) =>
        `<section class="ix-group" id="${slug(g.name)}" data-side="${g.side}"><h2>${esc(g.name)} <small>${esc(g.note ?? g.items.length)}</small></h2><div class="ix-row">${g.items.join("")}</div></section>`).join("")}</div></div>
<script>${script({ key, board: true })}</script>
</body>
</html>
`;
}

// The script of an overview. board: pan and zoom a board; otherwise zoom
// scales the element named by zoomTarget on a page that scrolls.
function script(config) {
    return `(${client.toString()})(${JSON.stringify({ ...config, labels: Object.fromEntries(OVERVIEWS.map(([k, l]) => [k, l])) })});`;
}

// Runs in the browser. Written as a function and printed into the page, so it
// is ordinary JavaScript with nothing to escape.
function client(cfg) {
    var FLAGS = "dfmg-internal-flags", STATE = "dfmg-internal-state";
    var load = function (k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
    var flags = load(FLAGS), state = load(STATE);
    // Flags from the first version of the page overview.
    var old = load("dfmg-page-flags");
    Object.keys(old).forEach(function (p) { if (!(("pages|" + p) in flags)) flags["pages|" + p] = old[p]; });
    if (Object.keys(old).length) { localStorage.setItem(FLAGS, JSON.stringify(flags)); localStorage.removeItem("dfmg-page-flags"); }

    var body = document.body, here = (state.views && state.views[cfg.key]) || {};
    var side = state.side === "platform" ? "platform" : "facility";
    var kind = state.kind === "phone" ? "phone" : "desktop";
    var lang = state.lang === "da" ? "da" : "en";
    var x = +here.x || 24, y = +here.y || 24, z = +here.z || (cfg.board ? 0.6 : 1);
    var MIN = cfg.board ? 0.05 : 0.4, MAX = 2;
    var view = document.getElementById("ix-view"), board = document.getElementById("ix-board");
    var target = cfg.zoomTarget ? document.querySelector(cfg.zoomTarget) : null;

    function remember() {
        clearTimeout(remember.t);
        remember.t = setTimeout(function () {
            var s = load(STATE); s.side = side; s.kind = kind; s.lang = lang; s.views = s.views || {};
            s.views[cfg.key] = cfg.board ? { x: x, y: y, z: z } : { z: z };
            localStorage.setItem(STATE, JSON.stringify(s));
        }, 200);
    }
    function pressed(sel, attr, value) {
        document.querySelectorAll(sel).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute(attr) === value)); });
    }
    // Tell the overview's own script (the photo inventory) what changed.
    function announce() { document.dispatchEvent(new CustomEvent("ix:change", { detail: { side: side, kind: kind, lang: lang, zoom: z } })); }
    function apply() {
        body.dataset.ixSide = side; body.dataset.ixKind = kind; body.dataset.ixLang = lang;
        pressed("[data-ix-side]", "data-ix-side", side); pressed("[data-ix-kind]", "data-ix-kind", kind); pressed("[data-ix-lang]", "data-ix-lang", lang);
        // The language toggle is for the platform, where pages come in two.
        document.getElementById("ix-langs").hidden = !(side === "platform" && document.querySelector("[data-lang]"));
        if (cfg.board) board.style.transform = "translate(" + x + "px," + y + "px) scale(" + z + ")";
        else if (target) target.style.zoom = z;
        document.getElementById("ix-zoom").textContent = Math.round(z * 100) + "%";
        remember();
    }

    // ── Zoom, and the board ──
    function centre() { return cfg.board ? [view.clientWidth / 2, view.clientHeight / 2] : [0, 0]; }
    function zoomTo(nz, cx, cy) {
        nz = Math.min(MAX, Math.max(MIN, nz));
        if (cfg.board) { x = cx - (cx - x) * (nz / z); y = cy - (cy - y) * (nz / z); }
        z = nz; apply(); if (!cfg.board) announce();
    }
    document.getElementById("ix-in").onclick = function () { var c = centre(); zoomTo(z * 1.25, c[0], c[1]); };
    document.getElementById("ix-out").onclick = function () { var c = centre(); zoomTo(z / 1.25, c[0], c[1]); };
    document.getElementById("ix-zoom").onclick = function () { var c = centre(); zoomTo(1, c[0], c[1]); };

    if (cfg.board) {
        var fit = function () {
            var w = board.offsetWidth, h = board.offsetHeight;
            z = Math.min(MAX, Math.max(MIN, Math.min(view.clientWidth / w, view.clientHeight / h)));
            x = (view.clientWidth - w * z) / 2; y = Math.max(0, (view.clientHeight - h * z) / 2); apply();
        };
        document.getElementById("ix-fit").onclick = fit;
        var nav = document.querySelector(".ix-nav");
        if (nav) nav.addEventListener("click", function (e) {
            var b = e.target.closest("[data-ix-go]"); if (!b) return;
            var el = document.getElementById(b.getAttribute("data-ix-go"));
            // offsetLeft/Top are in board pixels, before the zoom.
            x = 24 - el.offsetLeft * z; y = 24 - el.offsetTop * z; apply();
        });

        var drag = null, moved = false;
        view.addEventListener("pointerdown", function (e) {
            if (e.button !== 0 || e.target.closest("button, input, textarea, select")) return;
            drag = { px: e.clientX, py: e.clientY, x: x, y: y, id: e.pointerId }; moved = false;
        });
        view.addEventListener("pointermove", function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            var dx = e.clientX - drag.px, dy = e.clientY - drag.py;
            if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
            if (!moved) { moved = true; view.setPointerCapture(drag.id); view.setAttribute("data-panning", ""); }
            x = drag.x + dx; y = drag.y + dy; apply();
        });
        var endDrag = function () { drag = null; view.removeAttribute("data-panning"); };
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
                var across = e.shiftKey && !e.deltaX;
                x -= across ? e.deltaY : e.deltaX; y -= across ? 0 : e.deltaY; apply();
            }
        }, { passive: false });
        document.addEventListener("keydown", function (e) {
            if (e.target.closest("textarea, input, select")) return;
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
    }

    // ── The toggles ──
    document.querySelector(".ix-bar").addEventListener("click", function (e) {
        var b = e.target.closest("[data-ix-side], [data-ix-kind], [data-ix-lang]"); if (!b) return;
        if (b.hasAttribute("data-ix-side")) {
            if (side === b.getAttribute("data-ix-side")) return;
            side = b.getAttribute("data-ix-side");
            // The two sides are different boards, so a switch starts at the top left.
            if (cfg.board) { x = 24; y = 24; }
        } else if (b.hasAttribute("data-ix-kind")) kind = b.getAttribute("data-ix-kind");
        else lang = b.getAttribute("data-ix-lang");
        apply(); announce();
    });

    // ── A preview shows the whole page, or one part of it ──
    // The frame is made as tall as its page. A height written in vh (a hero
    // that fills the screen) would grow with the frame, so those are first
    // fixed to the height of a real screen.
    var VH = /(-?\d*\.?\d+)[dsl]?vh\b/g;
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
        if (f.hasAttribute("data-top")) return;
        try {
            var doc = f.contentDocument, screen = +f.dataset.screen, scale = +f.dataset.scale, root = doc.documentElement;
            if (!root.hasAttribute("data-overview-fixed")) { fixScreenHeights(doc, screen); root.setAttribute("data-overview-fixed", ""); }
            // Measured at screen height, or the page could never get shorter.
            f.style.height = screen + "px";
            var h = Math.max(screen, root.scrollHeight, doc.body ? doc.body.scrollHeight : 0);
            f.style.height = h + "px";
            var part = null, r = null;
            if (f.dataset.crop) {
                // The first one that can be seen: a menu may hold a hidden copy.
                var all = doc.querySelectorAll(f.dataset.crop);
                for (var i = 0; i < all.length && !part; i++) {
                    r = all[i].getBoundingClientRect();
                    if (r.width > 0 && r.height > 0 && r.right > 0 && r.left < f.clientWidth) part = all[i];
                }
            }
            f.parentNode.toggleAttribute("data-empty", !!f.dataset.crop && !part);
            if (part) {
                // Only this part of the page, with a little of what is around it.
                var pad = 24;
                if (f.dataset.fit) scale = Math.min(1, f.dataset.fit / Math.min(f.clientWidth, r.width + 2 * pad));
                var top = Math.max(0, r.top + doc.defaultView.scrollY - pad), left = Math.max(0, r.left - pad);
                var wide = Math.min(f.clientWidth - left, r.right + pad - left);
                f.style.transform = "scale(" + scale + ") translate(" + -left + "px," + -top + "px)";
                f.parentNode.style.width = (wide * scale) + "px";
                f.parentNode.style.height = ((r.height + 2 * pad) * scale) + "px";
            } else if (f.dataset.crop) {
                f.parentNode.style.width = f.parentNode.style.height = "";
            } else {
                f.parentNode.style.height = (h * scale) + "px";
            }
        } catch (e) { /* keep the one-screen preview */ }
    }
    // Previews load when they come into the view, a few at a time.
    var queue = [], busy = 0;
    function next() {
        while (busy < 4 && queue.length) {
            var f = queue.shift();
            if (!f.dataset.src) continue;
            busy++;
            f.addEventListener("load", function () { busy--; next(); }, { once: true });
            // Measured again as pictures and fonts arrive. A page that forwards
            // to another one loads twice, so this listens to every load.
            f.addEventListener("load", function () { var fr = this; [0, 1000, 3000, 6000].forEach(function (ms) { setTimeout(function () { whole(fr); }, ms); }); });
            f.src = f.dataset.src; f.removeAttribute("data-src");
        }
    }
    {
        var seen = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (!e.isIntersecting) return;
                seen.unobserve(e.target);
                var f = e.target.querySelector("iframe[data-src]"); if (f) { queue.push(f); next(); }
            });
        }, { root: view || null, rootMargin: "200px" });
        document.querySelectorAll(".ix-shot").forEach(function (s) { seen.observe(s); });
    }

    // ── Flags: kept in the browser, for all the overviews together ──
    var panel = document.getElementById("ix-panel"), panelText = document.getElementById("ix-panel-text"), current = null;
    var things = [].slice.call(document.querySelectorAll("[data-flag-id]"));
    var keyOf = function (el) { return cfg.key + "|" + el.getAttribute("data-flag-id"); };
    function paint() {
        things.forEach(function (el) {
            var note = flags[keyOf(el)], on = typeof note === "string";
            el.toggleAttribute("data-flagged", on);
            var b = el.querySelector(".ix-flag"); if (b) { b.toggleAttribute("data-on", on); b.textContent = on ? "Flagged" : "Flag"; }
            var p = el.querySelector(".ix-note"); if (p) { p.hidden = !(on && note); p.textContent = on ? note : ""; }
        });
        document.getElementById("ix-count").textContent = Object.keys(flags).length;
    }
    function save() { localStorage.setItem(FLAGS, JSON.stringify(flags)); paint(); }
    function close() { panel.hidden = true; current = null; }
    document.addEventListener("click", function (e) {
        var b = e.target.closest(".ix-flag"); if (!b) return;
        e.preventDefault();
        var el = b.closest("[data-flag-id]"); current = keyOf(el);
        document.getElementById("ix-panel-id").textContent = el.getAttribute("data-flag-id");
        panelText.value = flags[current] || ""; panel.hidden = false; panelText.focus();
    });
    document.getElementById("ix-panel-save").onclick = function () { flags[current] = panelText.value.trim(); save(); close(); };
    document.getElementById("ix-panel-clear").onclick = function () { delete flags[current]; save(); close(); };
    document.getElementById("ix-panel-close").onclick = close;
    panel.addEventListener("keydown", function (e) {
        if (e.key === "Escape") close();
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) document.getElementById("ix-panel-save").click();
    });

    function toast(message, text) {
        var was = document.querySelector(".ix-toast"); if (was) was.remove();
        var t = document.createElement("div"); t.className = "ix-toast"; t.setAttribute("role", "status"); t.textContent = message;
        if (text) { var a = document.createElement("textarea"); a.readOnly = true; a.value = text; t.appendChild(a); }
        document.body.appendChild(t);
        if (text) { t.querySelector("textarea").focus(); t.querySelector("textarea").select(); }
        else setTimeout(function () { t.remove(); }, 3000);
    }
    document.getElementById("ix-copy").addEventListener("click", function () {
        flags = load(FLAGS);
        var keys = Object.keys(flags).sort();
        if (!keys.length) { toast("No flags yet."); return; }
        // One text for all the overviews, a heading for each that has flags.
        var text = "Flags (" + keys.length + ")";
        Object.keys(cfg.labels).forEach(function (k) {
            var mine = keys.filter(function (f) { return f.indexOf(k + "|") === 0; });
            if (!mine.length) return;
            text += "\n\n" + cfg.labels[k] + "\n" + mine.map(function (f) { return f.slice(k.length + 1) + ": " + (flags[f] || "(no note)"); }).join("\n");
        });
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { toast("Copied " + keys.length + " flags."); }, function () { toast("Copy this:", text); });
        } else { toast("Copy this:", text); }
    });

    paint(); apply(); announce();
}

module.exports = { bar, frame, item, boardPage, script, BAR_CSS, SHOT_CSS, PHONE, DESKTOP, slug, esc };
