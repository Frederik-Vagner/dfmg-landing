// Schemas for content the marketing agent writes, checked during the build.
// Articles and cases: eleventyDataSchema in artikler.11tydata.js (the build
// stops at the first bad article and names its file). _data/jobs.json:
// checked when the build starts (.eleventy.js), before anything renders.
//
// A field the schema doesn't know fails too, so a typo such as "exerpt" is
// caught instead of silently ignored.

const fs = require("fs");
const path = require("path");
const { z } = require("zod");
const matter = require("gray-matter");
const { PLACES, fillAll } = require("./faq");

const ROOT = path.resolve(__dirname, "..");

// The two cases published before sources were required. Every other case
// must say where its numbers come from.
const CASES_WITHOUT_SOURCES = [
    "case-20-procent-omkostningsreduktion-tech-virksomhed",
    "fra-5-leverandoerer-til-en-paalidelig-partner",
];

// The service pages an article can point to: the slugs in _data/services.json.
// Read at each check, so a service added while the local site runs counts.
const serviceSlugs = () => JSON.parse(fs.readFileSync(path.join(ROOT, "_data/services.json"), "utf8")).map((s) => s.slug);

const serviceSlug = z.string().refine((slug) => serviceSlugs().includes(slug),
    { error: () => `not a service; the services are ${serviceSlugs().join(", ")}` });

const text = (min, max) => z.string().trim().min(min, `at least ${min} characters`).max(max, `at most ${max} characters`);
const isoDate = z.date({ error: "an ISO date without quotes, like 2026-11-03" });
const localImage = z.string().regex(/^\/images\/[a-z0-9/._-]+$/, "a path under /images/, lowercase")
    .refine((p) => fs.existsSync(path.join(ROOT, p)), "no such file in images/");

const articleFields = {
    title: text(1, 65),
    description: text(70, 160),
    articleTitle: text(1, 120),
    date: isoDate,
    updated: isoDate.optional(),
    readTime: z.number().int().min(1).max(30),
    author: z.string(), // checked against _data/authors.json below
    image: localImage,
    imageAlt: text(1, 200),
    excerpt: text(80, 220),
    // The service pages the article is about; it links to them, and they
    // show it (cases are not shown on service pages).
    relatedServices: z.array(serviceSlug).min(1).max(4).optional(),
};

const caseFields = {
    ...articleFields,
    // The client's name. Leave it out for an anonymised case.
    client: text(1, 120).optional(),
    // true only when the client has agreed in writing to be named.
    clientConsent: z.boolean().optional(),
    // Where each number in the case comes from.
    // (Not shown on the page, so a TODO left here is caught here.)
    sources: z.array(text(3, 300).refine((t) => !/\bTODO\b/.test(t), "replace the TODO with the real source")).optional(),
};

const article = z.object(articleFields);
const caseStudy = z.object(caseFields)
    .refine((d) => d.client === undefined || d.clientConsent === true, {
        message: "a named client needs clientConsent: true (written consent from the client); otherwise leave client out",
        path: ["clientConsent"],
    });

// The data Eleventy has for an article -> throws with a readable message.
function validateArticle(data) {
    const slug = data.page.fileSlug;
    const isCase = data.page.filePathStem.split("/").slice(-2, -1)[0] === "cases";
    const fields = isCase ? caseFields : articleFields;

    // Keys in the file's own front matter (not the folder's defaults).
    const own = Object.keys(matter(fs.readFileSync(data.page.inputPath, "utf8")).data);
    const unknown = own.filter((k) => !(k in fields));
    const problems = unknown.map((k) => `✖ "${k}" is not an article field${isCase ? "" : " (client, clientConsent and sources are for cases/ only)"}`);

    const values = Object.fromEntries(Object.keys(fields).filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
    const result = (isCase ? caseStudy : article).safeParse(values);
    if (!result.success) problems.push(z.prettifyError(result.error));

    if (!data.authors || !data.authors[data.author]) problems.push(`✖ author "${data.author}" is not a key in _data/authors.json`);
    if (data.updated && data.date && data.updated < data.date) problems.push("✖ updated is before date");
    if (isCase && !CASES_WITHOUT_SOURCES.includes(slug) && !(values.sources || []).length) {
        problems.push("✖ sources: a case lists where every number comes from (ERP export, the client's own figures …)");
    }
    if (problems.length) throw new Error(problems.join("\n"));
}

// ----------------------------------------------------------------- jobs.json
// One file the ERP can write later: an envelope with a version and a time
// stamp, and one object per job with a stable id. Field values follow what
// Google's JobPosting needs (employmentType uses its names).

// Date.parse alone lets 2026-02-31 through (it rolls over into March).
const realDay = (d) => { const t = new Date(d + "T00:00:00Z"); return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d; };
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "a date like 2026-11-03")
    .refine(realDay, "not a real date");

const job = z.strictObject({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase a-z, 0-9 and -, e.g. rengoeringsassistent-deltid"),
    published: z.boolean(),
    title: text(3, 60),
    employmentType: z.enum(["FULL_TIME", "PART_TIME", "TEMPORARY", "CONTRACTOR", "INTERN", "OTHER"]),
    location: z.strictObject({
        // What the card shows; leave it out to show facts.area.
        label: text(2, 60).optional(),
        streetAddress: text(2, 100),
        postalCode: z.string().regex(/^\d{4}$/, "a Danish postal code"),
        locality: text(2, 60),
        country: z.literal("DK"),
    }),
    // Also the page's meta description, hence 70-160.
    summary: text(70, 160),
    requirements: z.array(text(3, 120)).min(1).max(10),
    datePosted: isoDay,
    validThrough: isoDay.nullable(),
    applySubject: text(5, 100),
}).refine((j) => !j.validThrough || j.validThrough >= j.datePosted, { message: "validThrough is before datePosted", path: ["validThrough"] });

const jobsFile = z.strictObject({
    "//": z.string().optional(),
    schemaVersion: z.literal(1),
    generatedAt: z.iso.datetime(),
    jobs: z.array(job),
}).refine((f) => new Set(f.jobs.map((j) => j.id)).size === f.jobs.length, { message: "two jobs have the same id", path: ["jobs"] });

// _data/jobs.json -> throws with a readable message.
function validateJobsFile(json) {
    const result = jobsFile.safeParse(json);
    if (!result.success) throw new Error("_data/jobs.json:\n" + z.prettifyError(result.error));
}

// The jobs to show: published and not past validThrough (by the build day).
const liveJobs = (json, today = new Date().toISOString().slice(0, 10)) =>
    json.jobs.filter((j) => j.published && (!j.validThrough || j.validThrough >= today));

// ------------------------------------------------------------ segments.json
// The customer types (offices, restaurants …). Every type is in the menu; a
// published one has a page of its own (pages/facility/brancher/branche.njk),
// an unpublished one links to its card on the Erhvervsrengøring page.

// Shown as written in the menu and on other pages, so no {facts.…} here.
const plain = (t) => !/[{}]/.test(t);
const noFacts = "no {facts.…} in this field; it is shown as written";

const card = z.strictObject({ icon: z.string().regex(/^[a-z0-9-]+$/), title: text(2, 60), text: text(10, 300) });
const segment = z.strictObject({
    // The anchor on services/rengoering.html (#kontorer) and the photo slot.
    id: z.string().regex(/^[a-z]+$/),
    name: text(2, 40).refine(plain, noFacts),
    short: text(5, 80).refine(plain, noFacts),
    published: z.boolean(),
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
    // The search word, lower case: "kontorrengøring".
    term: text(3, 40).refine(plain, noFacts).optional(),
    updated: isoDay.optional(),
    title: text(1, 65).optional(),
    description: text(70, 160).optional(),
    h1: text(3, 80).optional(),
    intro: text(20, 300).optional(),
    summary: z.array(text(2, 80)).min(3).max(7).optional(),
    image: localImage.optional(),
    imageAlt: text(1, 200).optional(),
    // Task lists from _data/cleaningPlan.json: `from` is a room's id there.
    plan: z.strictObject({ title: text(2, 60), text: text(10, 300), rooms: z.array(z.strictObject({ from: z.string(), name: text(2, 40) })).min(1) }).optional(),
    sections: z.array(z.strictObject({ title: text(2, 60), text: text(10, 300).optional(), cards: z.array(card).min(2).max(6) })).min(1).optional(),
    services: z.array(serviceSlug).min(1).max(3).optional(),
});
const PUBLISHED_NEEDS = ["slug", "term", "updated", "title", "description", "h1", "intro", "summary", "image", "imageAlt", "sections"];

// Every text may write facts as {facts.area} (tools/faq.js fills them in),
// except name, short and term. plan and faq are the parsed _data files a
// published type points into.
function validateSegmentsFile(json, { ctx, plan, faq }) {
    const result = z.array(segment).safeParse(json);
    if (!result.success) throw new Error("_data/segments.json:\n" + z.prettifyError(result.error));
    const problems = [];
    for (const key of ["id", "slug"]) {
        const values = json.map((s) => s[key]).filter(Boolean);
        for (const v of new Set(values)) if (values.filter((x) => x === v).length > 1) problems.push(`✖ ${key} "${v}" is used twice`);
    }
    for (const s of json.filter((x) => x.published)) {
        for (const k of PUBLISHED_NEEDS) if (s[k] === undefined) problems.push(`✖ ${s.id}: a published type needs "${k}"`);
        for (const room of (s.plan || { rooms: [] }).rooms) {
            if (!plan.rooms.some((r) => r.id === room.from)) problems.push(`✖ ${s.id}: _data/cleaningPlan.json has no room "${room.from}"`);
        }
        if (PLACES.includes(s.slug)) problems.push(`✖ ${s.id}: the slug "${s.slug}" is already a place in _data/faq.json`);
        else if (s.slug && !faq.shownOn[s.slug]) problems.push(`✖ ${s.id}: _data/faq.json has no shownOn.${s.slug}`);
        try {
            // The lengths that count are the ones with the facts filled in.
            const filled = fillAll(s, ctx, "_data/segments.json");
            if ((filled.title || "").length > 65) problems.push(`✖ ${s.id}: the title is ${filled.title.length} characters with its facts filled in (at most 65)`);
            const d = (filled.description || "").length;
            if (filled.description && (d < 70 || d > 160)) problems.push(`✖ ${s.id}: the description is ${d} characters with its facts filled in (70–160)`);
        } catch (e) { problems.push(`✖ ${s.id}: ` + e.message.replace("_data/segments.json: ", "")); }
    }
    if (problems.length) throw new Error("_data/segments.json:\n" + problems.join("\n"));
}

// ------------------------------------------------------- cleaningPlan.json
// The example plan: rooms, each with tasks, a count and a mark for each of
// the seven days. js/rengoering.js builds the table on the Erhvervsrengøring
// page from it, and the page prints it inside a <script> block, so a text
// holds no "<".

const planText = (min, max) => text(min, max).refine((t) => !/[<>{}]/.test(t), "no <, >, { or } here");
const cleaningPlanFile = z.strictObject({
    "//": z.string().optional(),
    rooms: z.array(z.strictObject({
        id: z.string().regex(/^[a-z]+$/),
        name: planText(2, 40),
        tasks: z.array(z.strictObject({
            task: planText(3, 120),
            count: planText(1, 10),
            days: z.array(planText(1, 4)).length(7, "one mark for each of the seven days"),
        })).min(1),
    })).min(1),
});

function validateCleaningPlanFile(json) {
    const result = cleaningPlanFile.safeParse(json);
    if (!result.success) throw new Error("_data/cleaningPlan.json:\n" + z.prettifyError(result.error));
    const ids = json.rooms.map((r) => r.id);
    if (new Set(ids).size !== ids.length) throw new Error("_data/cleaningPlan.json:\n✖ a room id is used twice");
}

module.exports = { validateArticle, validateJobsFile, validateSegmentsFile, validateCleaningPlanFile, liveJobs };
