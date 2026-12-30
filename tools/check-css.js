#!/usr/bin/env node
// CSS usage check. Runs after the Eleventy build (npm run build) and fails it
// when CSS use gets worse than the recorded baseline.
//
//   node tools/check-css.js            check _site against tools/css-baseline.json
//   node tools/check-css.js --update   rewrite the baseline to the current state
//
// What it checks, and why:
//   undefined   a class in the built HTML with no CSS rule and no JavaScript
//               referring to it. Usually a typo or a utility that was never
//               written (m-2, card-horizontal), so the element silently gets
//               no style.
//   unused      a class defined in CSS that no page or script uses.
//   unlayered   CSS outside an @layer block. Unlayered CSS outranks every
//               layer whatever its specificity, which defeats the layer order
//               declared in css/tokens.css.
//   counts      inline style="" attributes, !important, hard-coded colours
//               outside css/tokens.css (colours inside url(...) such as inline
//               SVG images are not CSS values and do not count) and font sizes
//               that are not a token from the type scale (an em value, which
//               sizes an icon to the text around it, is allowed), and padding,
//               margin and gap lengths that are not from the spacing scale (a
//               nudge of 3px or less is allowed). These may only go down.
//   BEM         in the built pages, an element (block__part) must sit inside
//               its block, and a modifier (thing--variant) needs its base class
//               on the same element: card--glass without card, or intro__text
//               with no intro around it, hides where the styles come from.
//   headings    in the built pages, a heading may not skip a level (h2 then
//               h4) and each page has one h1; a heading's size comes from a
//               class (.heading--sm …), so the level can follow the outline.
//   cards       on the facility pages, a card's size sets its title's size
//               (css/cards.css): .card is the large card, .card--compact the
//               small one. So a title in a card has no size class of its own,
//               and a card in a grid of three or four is the small one.
//   page names  classes named after a page instead of the UI element they
//               are (.job-perk__emoji instead of .display-icon): a class
//               with a word that is a page's file name under pages/ counts.
//               Words that are also ordinary UI words are exempt (see below).
//
// The baseline holds today's known debt so the check can be strict about
// anything new. Classes that are intentional (built by JavaScript, for
// example) go in "allow" with a reason instead. When you fix something, run
// --update so the baseline shrinks and the fix cannot quietly come back.

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SITE = path.join(ROOT, "_site");
const BASELINE = path.join(__dirname, "css-baseline.json");
const SOURCE_DIRS = ["_includes", "pages"];
const SOURCE_FILES = ["index.html", "404.html"];

function walk(dir, ext, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const name of fs.readdirSync(dir)) {
        const p = path.join(dir, name);
        if (fs.statSync(p).isDirectory()) walk(p, ext, out);
        else if (p.endsWith(ext)) out.push(p);
    }
    return out;
}

const read = (p) => fs.readFileSync(p, "utf8");
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const rel = (p) => path.relative(ROOT, p);

// Class names in rule selectors only, so "url(/images/a.webp)" or
// "rgba(0,0,0,.2)" inside a declaration are never mistaken for classes.
function selectorClasses(css) {
    const found = new Set();
    css = stripComments(css);
    let start = 0;
    for (let i = 0; i < css.length; i++) {
        const ch = css[i];
        if (ch === "{") {
            const prelude = css.slice(start, i);
            if (!prelude.trim().startsWith("@")) {
                for (const m of prelude.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) found.add(m[1]);
            }
            start = i + 1;
        } else if (ch === "}" || ch === ";") {
            start = i + 1;
        }
    }
    return found;
}

// Top-level CSS that is not inside an @layer block. @font-face and
// @view-transition describe the document rather than style elements, and
// statement at-rules (@layer a, b;) carry no rules, so they are allowed.
function unlayeredRules(css) {
    css = stripComments(css);
    const problems = [];
    let i = 0;
    while (i < css.length) {
        while (i < css.length && /\s/.test(css[i])) i++;
        if (i >= css.length) break;
        const brace = css.indexOf("{", i);
        const semi = css.indexOf(";", i);
        if (semi !== -1 && (brace === -1 || semi < brace)) { i = semi + 1; continue; }
        if (brace === -1) break;
        const prelude = css.slice(i, brace).trim();
        let depth = 1, j = brace + 1;
        while (depth && j < css.length) {
            if (css[j] === "{") depth++;
            else if (css[j] === "}") depth--;
            j++;
        }
        if (!/^@(layer|font-face|view-transition)\b/.test(prelude)) problems.push(prelude.slice(0, 60));
        i = j;
    }
    return problems;
}

// Page names, from the file names under pages/ (articles excluded: their
// names are titles, not sections). Words that are also ordinary UI words
// (a contact form, a feature list, pricing plans) do not count.
const UI_WORDS = new Set(["about", "bank", "connect", "contact", "demo", "features", "floor", "index", "plans", "pricing", "social"]);
function pageWords() {
    const words = new Set();
    for (const f of walk(path.join(ROOT, "pages"), ".html")) {
        if (f.includes(`${path.sep}artikler${path.sep}`)) continue;
        for (const w of path.basename(f, ".html").split("-")) {
            if (w.length < 2 || UI_WORDS.has(w)) continue;
            words.add(w);
            if (w.endsWith("s")) words.add(w.slice(0, -1)); // jobs -> job
        }
    }
    return words;
}

// Classes defined in the source CSS with a page name as one of their words.
function pageNamedClasses(sourceCss) {
    const words = pageWords();
    const classes = new Set();
    for (const { css } of sourceCss) for (const c of selectorClasses(css)) classes.add(c);
    return [...classes].filter((c) => c.split(/[-_]+/).some((w) => words.has(w))).sort();
}

// BEM structure in one built page: elements outside their block and
// modifiers without their base class. Returns "kind: class" strings.
const HEADING_SIZE = /^(heading(--\w+)?|title(--\w+)?)$/;
const DENSE_GRID = ["grid--3", "grid--4", "grid--3-over-2"];
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
function bemProblems(html) {
    const problems = [];
    walkTags(html, (name, classes, stack) => {
        const around = new Set(stack.flatMap((e) => e.classes));
        for (const c of classes) {
            const base = c.split("--")[0];
            if (c.includes("--") && !classes.includes(base)) problems.push(`modifier without its base: ${c}`);
            if (base.includes("__")) {
                const block = base.split("__")[0];
                const inBlock = (x) => x === block || x.startsWith(block + "--");
                if (!classes.some(inBlock) && ![...around].some(inBlock)) problems.push(`element outside its block: ${c}`);
            }
        }
    });
    return problems;
}

// The card scheme in one built facility page (see "cards" above).
function cardProblems(html) {
    const problems = [];
    walkTags(html, (name, classes, stack) => {
        const inCard = [...stack].reverse().find((e) => e.classes.includes("card"));
        if (/^h[1-6]$/.test(name) && inCard && classes.some((c) => HEADING_SIZE.test(c))) {
            problems.push(`${name}.${classes.join(".")} sets its own size in a card`);
        }
        const parent = stack[stack.length - 1];
        if (classes.includes("card") && !classes.includes("card--compact") && parent && DENSE_GRID.some((g) => parent.classes.includes(g))) {
            problems.push(`a large card in ${parent.classes.join(".")}; use card--compact`);
        }
    });
    return problems;
}

// Calls visit(tag, classes, openAncestors) for every opening tag of a page.
function walkTags(html, visit) {
    const stack = [];
    html = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!--[\s\S]*?-->/g, "");
    for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g)) {
        const [, closing, tag, attrs] = m;
        const name = tag.toLowerCase();
        if (closing) {
            const i = stack.map((e) => e.tag).lastIndexOf(name);
            if (i !== -1) stack.length = i;
            continue;
        }
        const cm = attrs.match(/\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/);
        const classes = cm ? (cm[1] ?? cm[2]).split(/\s+/).filter(Boolean) : [];
        visit(name, classes, stack);
        if (!VOID.has(name) && !attrs.trim().endsWith("/")) stack.push({ tag: name, classes });
    }
}

// Heading outline of one built page: skipped levels and a missing or extra
// h1. A redirect stub (meta refresh, no body) has no outline to check.
function headingProblems(html) {
    if (/http-equiv=["']refresh/i.test(html)) return [];
    html = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!--[\s\S]*?-->/g, "");
    const levels = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => +m[1]);
    const problems = [];
    const h1 = levels.filter((l) => l === 1).length;
    if (h1 !== 1) problems.push(`${h1} h1`);
    levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) problems.push(`h${levels[i - 1]} then h${l}`); });
    return problems;
}

// The breakpoints documented in css/tokens.css.
const BREAKPOINTS = [768, 769, 860, 1024, 1100, 1200, 1440];

// Declarations of a property (outside tokens.css) whose value fails `isLiteral`.
function countLiterals(sourceCss, prop, isLiteral) {
    const re = new RegExp(`(?:^|[;{\\s])${prop}\\s*:\\s*([^;}]+)`, "g");
    return sourceCss
        .filter(({ f }) => !f.endsWith(path.join("css", "tokens.css")))
        .reduce((n, { css }) => n + [...css.matchAll(re)].filter((m) => isLiteral(m[1].trim())).length, 0);
}

// Class-only selectors (".a", ".a:hover", not ".b .a") defined in two or more files.
function selectorsInSeveralFiles(sourceCss) {
    const where = new Map();
    for (const { f, css } of sourceCss) {
        const flat = css.replace(/@(?:media|layer|supports)[^{]*\{/g, "");
        for (const m of flat.matchAll(/([^{}]+)\{/g)) {
            for (const sel of m[1].split(",").map((x) => x.trim())) {
                if (!/^\.[\w-]+(?::[\w-]+)*$/.test(sel)) continue;
                if (!where.has(sel)) where.set(sel, new Set());
                where.get(sel).add(f);
            }
        }
    }
    return [...where.values()].filter((files) => files.size > 1).length;
}

function check() {
    if (!fs.existsSync(SITE)) {
        console.error("check-css: _site does not exist; run the Eleventy build first.");
        process.exit(2);
    }

    // --- Definitions: built stylesheets plus <style> blocks in built pages.
    const cssFiles = walk(path.join(SITE, "css"), ".css");
    // /internal/ is generated by tools/photo-inventory.js with its own styles.
    const htmlFiles = walk(SITE, ".html").filter((f) => !f.startsWith(path.join(SITE, "internal") + path.sep));
    const pages = htmlFiles.map((f) => ({ file: f, html: read(f) }));
    const defined = new Set();
    for (const f of cssFiles) for (const c of selectorClasses(read(f))) defined.add(c);
    const styleBlocks = [];
    for (const p of pages) {
        for (const m of p.html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
            styleBlocks.push({ file: p.file, css: m[1] });
            for (const c of selectorClasses(m[1])) defined.add(c);
        }
    }

    // --- Words JavaScript mentions in strings: classes it adds, toggles or
    // queries. Includes inline <script> in the pages.
    const jsTexts = walk(path.join(SITE, "js"), ".js").map(read);
    for (const p of pages) for (const m of p.html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) jsTexts.push(m[1]);
    const jsWords = new Set();
    for (const t of jsTexts) {
        for (const s of t.matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
            for (const w of s[2].matchAll(/-?[_a-zA-Z][\w-]*/g)) jsWords.add(w[0]);
        }
    }

    // --- Classes the built pages use.
    const used = new Map();
    for (const p of pages) {
        const html = p.html.replace(/<script[\s\S]*?<\/script>/g, "");
        for (const m of html.matchAll(/\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
            for (const c of (m[1] ?? m[2] ?? m[3]).split(/\s+/).filter(Boolean)) {
                if (!used.has(c)) used.set(c, new Set());
                used.get(c).add(rel(p.file).replace(/^_site\//, ""));
            }
        }
    }

    // --- BEM structure of the built pages.
    const bem = new Map();
    for (const p of pages) for (const b of bemProblems(p.html)) {
        if (!bem.has(b)) bem.set(b, new Set());
        bem.get(b).add(rel(p.file).replace(/^_site\//, ""));
    }

    // --- Heading outline of the built pages.
    const headings = [];
    for (const p of pages) for (const h of headingProblems(p.html)) headings.push(`${rel(p.file).replace(/^_site\//, "")}: ${h}`);

    // --- Card scheme of the built facility pages.
    const cards = [];
    for (const p of pages) {
        const where = rel(p.file).replace(/^_site\//, "");
        if (!where.startsWith("pages/software/")) for (const c of cardProblems(p.html)) cards.push(`${where}: ${c}`);
    }

    const undefinedClasses = [...used.keys()].filter((c) => !defined.has(c) && !jsWords.has(c)).sort();
    const unusedClasses = [...defined].filter((c) => !used.has(c) && !jsWords.has(c)).sort();

    // --- Layering, in the source stylesheets and <style> blocks.
    const unlayered = [];
    for (const f of walk(path.join(ROOT, "css"), ".css")) {
        for (const r of unlayeredRules(read(f))) unlayered.push(`${rel(f)}: ${r}`);
    }
    const templates = SOURCE_DIRS.flatMap((d) => walk(path.join(ROOT, d), ".html").concat(walk(path.join(ROOT, d), ".njk")))
        .concat(SOURCE_FILES.map((f) => path.join(ROOT, f)).filter(fs.existsSync));
    for (const f of templates) {
        for (const m of read(f).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
            for (const r of unlayeredRules(m[1])) unlayered.push(`${rel(f)} <style>: ${r}`);
        }
    }

    // --- Counts, measured in the source people edit (a partial counts once,
    // not once per page that includes it).
    const sourceCss = walk(path.join(ROOT, "css"), ".css").map((f) => ({ f, css: stripComments(read(f)) }));
    const templateTexts = templates.map((f) => ({ f, t: read(f) }));
    for (const { f, t } of templateTexts) {
        for (const m of t.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) sourceCss.push({ f, css: stripComments(m[1]) });
    }
    const pageNamed = pageNamedClasses(sourceCss.filter(({ f }) => f.startsWith(path.join(ROOT, "css"))));
    const counts = {
        // Named after a page, not after what the element is.
        pageNamedClasses: pageNamed.length,
        // Elements outside their block or modifiers without their base.
        bemStructure: bem.size,
        // Skipped heading levels and pages without exactly one h1.
        headingOutline: headings.length,
        // Card titles with a size of their own, large cards in dense grids.
        cardScheme: cards.length,
        inlineStyles: templateTexts.reduce((n, { t }) => n + (t.match(/\sstyle\s*=\s*["']/g) || []).length, 0),
        important: sourceCss.reduce((n, { css }) => n + (css.match(/!important/g) || []).length, 0),
        hardcodedColours: sourceCss
            .filter(({ f }) => !f.endsWith(path.join("css", "tokens.css")))
            .reduce((n, { css }) => n + (css.replace(/url\((['"])[\s\S]*?\1\)|url\([^)'"]*\)/g, '').match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) || []).length, 0),
        fontSizeLiterals: sourceCss
            .filter(({ f }) => !f.endsWith(path.join("css", "tokens.css")))
            .reduce((n, { css }) => n + [...css.matchAll(/font-size\s*:\s*([^;}]+)/g)]
                .filter((m) => !/^var\(--(text-|heading-|icon-|card-title)/.test(m[1].trim()) && !/^[\d.]+em$/.test(m[1].trim())).length, 0),
        spacingLiterals: sourceCss
            .filter(({ f }) => !f.endsWith(path.join("css", "tokens.css")))
            .reduce((n, { css }) => n + [...css.matchAll(/(?:^|[;{\s])(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:\s*([^;}]+)/g)]
                .flatMap((m) => m[1].match(/-?[\d.]+(?:px|rem)\b/g) || [])
                .filter((len) => Math.abs(parseFloat(len)) * (len.endsWith("rem") ? 16 : 1) > 3).length, 0),
        // Values that have tokens: a literal is a value that bypasses the scale.
        zIndexLiterals: countLiterals(sourceCss, "z-index", (v) => !/^var\(--z-/.test(v) && !/^(auto|0)$/.test(v)),
        fontWeightLiterals: countLiterals(sourceCss.filter(({ f }) => !f.endsWith("fonts.css")), "font-weight",
            (v) => !/^var\(--font-weight-/.test(v) && !/^(inherit|normal|bold)$/.test(v)),
        radiusLiterals: countLiterals(sourceCss, "border(?:-[a-z]+)*-radius", (v) => (v.replace(/var\([^)]*\)/g, "").match(/[\d.]+(px|rem|em|%)/g) || []).length > 0),
        // Scripts writing a style property directly (el.style.display = …)
        // instead of toggling a class or the hidden attribute; a CSS custom
        // property (style.setProperty('--x', …)) is how a script hands CSS a
        // number, so that does not count.
        jsStyleWrites: walk(path.join(ROOT, "js"), ".js").reduce((n, f) => n + (read(f).match(/\.style\.(?!setProperty\(\s*['"]--|removeProperty\(\s*['"]--)[\w$]+|\.style\[|\.cssText\b/g) || []).length, 0),
        // Must be a token from tokens.css (--leading-*, --tracking-*).
        lineHeightLiterals: countLiterals(sourceCss, "line-height", (v) => /^[\d.]+(px|rem|em|%)?$/.test(v)),
        letterSpacingLiterals: countLiterals(sourceCss, "letter-spacing", (v) => /^-?[\d.]+(px|rem|em)$/.test(v) && parseFloat(v) !== 0),
        transitionAll: sourceCss.reduce((n, { css }) => n + (css.match(/transition(?:-property)?\s*:\s*all\b/g) || []).length, 0),
        // Media queries may only use the documented breakpoints (tokens.css).
        undocumentedBreakpoints: sourceCss.reduce((n, { css }) => n + [...css.matchAll(/@media[^{]*/g)]
            .flatMap((m) => [...m[0].matchAll(/(?:min|max)-width\s*:\s*([\d.]+)px/g)].map((x) => +x[1]))
            .filter((px) => !BREAKPOINTS.includes(px)).length, 0),
        // The same class selector defined in more than one stylesheet: which
        // rule wins then depends on load order, the cause of earlier bugs.
        selectorsInTwoFiles: selectorsInSeveralFiles(sourceCss.filter(({ f }) => f.startsWith(path.join(ROOT, "css")))),
    };

    return { undefinedClasses, unusedClasses, unlayered, counts, used, pageNamed, bem, headings, cards };
}

function main() {
    const result = check();
    const current = {
        undefined: result.undefinedClasses,
        unused: result.unusedClasses,
        counts: result.counts,
    };

    const baseline = fs.existsSync(BASELINE)
        ? JSON.parse(read(BASELINE))
        : { allow: {}, known: { undefined: [], unused: [] }, counts: {} };

    if (process.argv.includes("--update")) {
        const allow = baseline.allow || {};
        const next = {
            "//": "Written by tools/check-css.js --update. 'allow' is edited by hand: classes that are intentional, with the reason. 'known' and 'counts' are today's debt, which may only shrink.",
            allow,
            known: {
                undefined: current.undefined.filter((c) => !(c in allow)),
                unused: current.unused.filter((c) => !(c in allow)),
            },
            counts: current.counts,
        };
        fs.writeFileSync(BASELINE, JSON.stringify(next, null, 2) + "\n");
        console.log(`check-css: baseline updated (${next.known.undefined.length} undefined, ${next.known.unused.length} unused; counts ${JSON.stringify(next.counts)}).`);
        return;
    }

    const allow = baseline.allow || {};
    const known = baseline.known || { undefined: [], unused: [] };
    const errors = [];
    const stale = [];

    const newUndefined = current.undefined.filter((c) => !(c in allow) && !known.undefined.includes(c));
    for (const c of newUndefined) {
        errors.push(`class "${c}" is used but has no CSS rule and no script refers to it (${[...result.used.get(c)].slice(0, 3).join(", ")})`);
    }
    const newUnused = current.unused.filter((c) => !(c in allow) && !known.unused.includes(c));
    for (const c of newUnused) errors.push(`class "${c}" is defined in CSS but nothing uses it`);
    for (const r of result.unlayered) errors.push(`CSS outside a layer: ${r}`);
    for (const [k, v] of Object.entries(current.counts)) {
        const was = (baseline.counts || {})[k];
        if (was !== undefined && v > was) {
            errors.push(`${k} went up from ${was} to ${v}` + (k === "pageNamedClasses" ? ` (${result.pageNamed.join(", ")}); name the class after the element, e.g. .card, .row, .display-icon` : "")
                + (k === "headingOutline" ? `: ${result.headings.join("; ")}` : "")
                + (k === "cardScheme" ? `: ${result.cards.slice(0, 12).join("; ")}` : "")
                + (k === "bemStructure" ? `: ${[...result.bem].map(([b, f]) => `${b} (${[...f][0]})`).join("; ")}` : ""));
        }
        if (was !== undefined && v < was) stale.push(`${k} went down from ${was} to ${v}`);
    }
    for (const c of known.undefined) if (!current.undefined.includes(c)) stale.push(`"${c}" is no longer undefined`);
    for (const c of known.unused) if (!current.unused.includes(c)) stale.push(`"${c}" is no longer unused`);

    // For /internal/problems/ (tools/problems-overview.js). Local only.
    if (process.env.NETLIFY !== "true") {
        // Outside _site, so the local --serve site can show the last real build.
        const out = path.join(ROOT, "node_modules", ".cache", "dfmg-checks");
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(path.join(out, "css.json"), JSON.stringify({
            at: new Date().toISOString(), counts: current.counts, errors, stale, allow,
            known: { undefined: known.undefined.filter((c) => current.undefined.includes(c)), unused: known.unused.filter((c) => current.unused.includes(c)) },
            details: {
                pageNamedClasses: result.pageNamed, headingOutline: result.headings, cardScheme: result.cards,
                bemStructure: [...result.bem].map(([b, f]) => `${b} (${[...f][0]})`),
            },
        }, null, 2));
    }

    if (stale.length) {
        console.log(`check-css: ${stale.length} improvement(s) since the baseline. Run "npm run css:baseline" so they cannot come back:`);
        for (const s of stale) console.log("  + " + s);
    }
    if (errors.length) {
        console.error(`check-css: ${errors.length} problem(s):`);
        for (const e of errors) console.error("  - " + e);
        console.error('Fix them, or if one is intentional, add the class to "allow" in tools/css-baseline.json with the reason.');
        process.exit(1);
    }
    console.log(`check-css: OK (known debt: ${known.undefined.length} undefined, ${known.unused.length} unused classes; ${Object.entries(current.counts).map(([k, v]) => `${k} ${v}`).join(", ")}).`);
}

main();
