// _data/faq.json: every question and answer on the facility side, written
// once. A place (the contact page, a service page, the chat bubble) asks for
// its list with the faqFor filter; the contact page also gives the same list
// to search engines (tools/jsonld.js). Facts in an answer are written
// {facts.area} or {facts.team|capitalize} and filled in here, so an answer
// cannot drift from _data/facts.json.

const { z } = require("zod");

const TOKEN = /\{(facts|site)\.([\w.]+)(\|capitalize)?\}/g;

// "Vi dækker {facts.area}." -> "Vi dækker København og omegn." `where`
// names the file in the error (other data files use the same tokens).
function fill(text, ctx, where = "_data/faq.json") {
    const out = text.replace(TOKEN, (token, root, key, capitalize) => {
        const value = key.split(".").reduce((o, k) => (o == null ? undefined : o[k]), ctx[root]);
        const usable = typeof value === "string" || typeof value === "number" || Array.isArray(value);
        if (!usable) throw new Error(`${where}: ${token} is not a value in _data/${root}.json`);
        const s = Array.isArray(value) ? value.join(", ") : String(value);
        return capitalize ? s.charAt(0).toUpperCase() + s.slice(1) : s;
    });
    if (/\{\{|\{\s*(facts|site)\b/.test(out)) throw new Error(`${where}: write facts as {facts.area}, not as "${out.match(/\{[^}]*\}?/)[0]}"`);
    return out;
}

// The questions one place shows, in its order, with the facts filled in.
function faqFor(faq, place, ctx) {
    const ids = faq.shownOn[place];
    if (!ids) throw new Error(`_data/faq.json: shownOn has no "${place}"`);
    return ids.map((id) => ({ id, question: faq.items[id].question, answer: fill(faq.items[id].answer, ctx) }));
}

const text = (min, max) => z.string().trim().min(min, `at least ${min} characters`).max(max, `at most ${max} characters`)
    .refine((t) => !/\bTODO\b/.test(t), "replace the TODO");

const faqFile = z.strictObject({
    "//": z.string().optional(),
    items: z.record(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase a-z, 0-9 and -"), z.strictObject({
        question: text(5, 120).refine((q) => q.endsWith("?"), "a question ends with ?"),
        answer: text(5, 600),
    })),
    shownOn: z.record(z.string(), z.array(z.string()).min(1)),
});

// Throws with a readable message: a bad shape, a question shown that does not
// exist, one that is shown nowhere, or a fact that is not in the data.
function validateFaqFile(json, ctx) {
    const result = faqFile.safeParse(json);
    if (!result.success) throw new Error("_data/faq.json:\n" + z.prettifyError(result.error));
    const problems = [];
    const shown = new Set();
    for (const [place, ids] of Object.entries(json.shownOn)) {
        for (const id of ids) {
            shown.add(id);
            if (!json.items[id]) problems.push(`✖ shownOn.${place}: there is no question "${id}"`);
        }
        if (new Set(ids).size !== ids.length) problems.push(`✖ shownOn.${place}: a question is listed twice`);
    }
    for (const id of Object.keys(json.items)) {
        if (!shown.has(id)) problems.push(`✖ "${id}" is shown nowhere; add it to shownOn or remove it`);
        try { fill(json.items[id].question + " " + json.items[id].answer, ctx); } catch (e) { problems.push("✖ " + id + ": " + e.message); }
    }
    if (problems.length) throw new Error("_data/faq.json:\n" + problems.join("\n"));
}

module.exports = { fill, faqFor, validateFaqFile };
