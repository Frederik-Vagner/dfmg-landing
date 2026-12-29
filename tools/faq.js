// _data/faq.json: every question and answer on the facility side, written
// once. A place (the contact page, a service page, the chat bubble) asks for
// its list with the faqFor filter; the contact page also gives the same list
// to search engines (tools/jsonld.js). Facts in an answer are written
// {facts.area} or {facts.team|capitalize} and filled in here, so an answer
// cannot drift from _data/facts.json.

const { z } = require("zod");

const TOKEN = /\{(facts|site)\.([\w.]+)(\|capitalize)?\}/g;

// The places that can show questions (the keys of shownOn).
const PLACES = ["kontakt", "rengoering", "vinduespudsning", "chat"];

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// "Vi dækker {facts.area}." -> "Vi dækker København og omegn." `where`
// names the file in the error. `html`: the text is printed as HTML (an
// answer), so a value that is filled in is escaped.
function fill(text, ctx, where = "_data/faq.json", html = false) {
    const out = text.replace(TOKEN, (token, root, key, capitalize) => {
        const value = key.split(".").reduce((o, k) => (o == null ? undefined : o[k]), ctx[root]);
        const usable = typeof value === "string" || typeof value === "number" || Array.isArray(value);
        if (!usable) throw new Error(`${where}: ${token} is not a value in _data/${root}.json`);
        const s = Array.isArray(value) ? value.join(", ") : String(value);
        const shown = capitalize ? s.charAt(0).toUpperCase() + s.slice(1) : s;
        return html ? escapeHtml(shown) : shown;
    });
    // A brace that is left is a fact written wrongly: {fact.area}, {{ facts.area }}.
    const left = out.match(/\{[^}]*\}?|\}/);
    if (left) throw new Error(`${where}: write facts as {facts.area}, not as "${left[0]}"`);
    return out;
}

// Every text in a piece of data (a type in _data/segments.json) filled in.
function fillAll(value, ctx, where) {
    if (typeof value === "string") return fill(value, ctx, where);
    if (Array.isArray(value)) return value.map((v) => fillAll(v, ctx, where));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillAll(v, ctx, where)]));
    return value;
}

// The questions one place shows, in its order, with the facts filled in.
function faqFor(faq, place, ctx) {
    const ids = faq.shownOn[place];
    if (!ids) throw new Error(`_data/faq.json: shownOn has no "${place}"`);
    return ids.map((id) => ({
        id,
        question: fill(faq.items[id].question, ctx),
        answer: fill(faq.items[id].answer, ctx, "_data/faq.json", true),
    }));
}

const text = (min, max) => z.string().trim().min(min, `at least ${min} characters`).max(max, `at most ${max} characters`)
    .refine((t) => !/\bTODO\b/.test(t), "replace the TODO");

// An answer is printed as HTML, so the only markup it may hold is a link to
// a page on this site: <a href="/pages/…">text</a>.
const onlyLinks = (t) => !/[<>]/.test(t.replace(/<a href="\/[^"<>]*">([^<>]+)<\/a>/g, "$1"));

const faqFile = z.strictObject({
    "//": z.string().optional(),
    items: z.record(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase a-z, 0-9 and -"), z.strictObject({
        question: text(5, 120).refine((q) => q.endsWith("?"), "a question ends with ?")
            .refine((q) => !/[<>]/.test(q), "no markup in a question"),
        answer: text(5, 600).refine(onlyLinks, 'no markup except <a href="/pages/…">text</a>')
            .refine((a) => !/&(?!amp;)/.test(a), "write & as &amp; (the answer is printed as HTML)"),
    })),
    shownOn: z.record(z.string(), z.array(z.string()).min(1)),
});

// Throws with a readable message: a bad shape, a place that does not exist,
// a question shown that does not exist, one that is shown nowhere, or a fact
// that is not in the data. `places`: the keys shownOn may have.
function validateFaqFile(json, ctx, places = PLACES) {
    const result = faqFile.safeParse(json);
    if (!result.success) throw new Error("_data/faq.json:\n" + z.prettifyError(result.error));
    const problems = [];
    const shown = new Set();
    for (const [place, ids] of Object.entries(json.shownOn)) {
        if (!places.includes(place)) problems.push(`✖ shownOn.${place}: no such place; the places are ${places.join(", ")}`);
        for (const id of ids) {
            shown.add(id);
            if (!json.items[id]) problems.push(`✖ shownOn.${place}: there is no question "${id}"`);
        }
        if (new Set(ids).size !== ids.length) problems.push(`✖ shownOn.${place}: a question is listed twice`);
    }
    for (const id of Object.keys(json.items)) {
        if (!shown.has(id)) problems.push(`✖ "${id}" is shown nowhere; add it to shownOn or remove it`);
        try { fill(json.items[id].question + " " + json.items[id].answer, ctx); } catch (e) { problems.push(`✖ "${id}": ` + e.message.replace("_data/faq.json: ", "")); }
    }
    if (problems.length) throw new Error("_data/faq.json:\n" + problems.join("\n"));
}

module.exports = { PLACES, fill, fillAll, faqFor, validateFaqFile };
