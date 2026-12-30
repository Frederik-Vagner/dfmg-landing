const htmlmin = require("html-minifier-terser");
const CleanCSS = require("clean-css");
const { minify: terserMinify } = require("terser");
const fs = require("fs");
const path = require("path");
const { fillIcons } = require("./tools/icons");
const { imgWidth, imgHeight } = require("./tools/image-size");
const { srcset, writeVariants } = require("./tools/responsive");
const { danishDate, isoDate } = require("./tools/dates");
const { validateJobsFile, validateSegmentsFile, validateCleaningPlanFile, liveJobs } = require("./tools/schemas");
const { organisation } = require("./tools/jsonld");
const { PLACES, fillAll, faqFor, validateFaqFile } = require("./tools/faq");
const { cta, kontakt, writeOverview } = require("./tools/cta");
const { writePageOverview } = require("./tools/page-overview");
const { run: writePhotoInventory } = require("./tools/photo-inventory");
const { writeStylingOverview } = require("./tools/styling-overview");
const { writeProblemsOverview } = require("./tools/problems-overview");

module.exports = function (eleventyConfig) {
  // Pass through static assets unchanged
  eleventyConfig.addPassthroughCopy("css");
  eleventyConfig.addPassthroughCopy("js");
  eleventyConfig.addPassthroughCopy("images");
  eleventyConfig.addPassthroughCopy("fonts");
  eleventyConfig.addPassthroughCopy("robots.txt");
  eleventyConfig.addPassthroughCopy("favicon.ico");
  eleventyConfig.addPassthroughCopy("favicon.svg");
  eleventyConfig.addPassthroughCopy("logo.svg");

  // Forms post to the real inbox, so the endpoint (site.formEndpoint) is
  // only written into production builds. Netlify sets CONTEXT to
  // "production" for the live site and to "deploy-preview" or
  // "branch-deploy" otherwise; a local build has none. Elsewhere forms
  // point at #preview and js/components.js says nothing was sent.
  // tools/check-content.js fails the build if the endpoint leaks.
  const isProduction = process.env.CONTEXT === "production";
  eleventyConfig.addGlobalData("isProduction", isProduction);

  // The footers' copyright year; js/components.js corrects it in the browser
  // when a new year starts before the next build.
  eleventyConfig.addGlobalData("buildYear", () => new Date().getFullYear());
  // The site data the browser gets (window.DFMG in base.html).
  eleventyConfig.addFilter("clientSite", (site) => {
    if (isProduction) return site;
    const { formEndpoint, ...rest } = site;
    return { ...rest, preview: true };
  });

  // width="{{ src | imgWidth }}" height="{{ src | imgHeight }}": the size of
  // a local image, read from the file (tools/image-size.js)
  eleventyConfig.addFilter("imgWidth", imgWidth);
  eleventyConfig.addFilter("imgHeight", imgHeight);

  // srcset="{{ src | srcset }}": 480/800/1200 px copies of a photo under
  // /img/, written after the build (tools/responsive.js).
  eleventyConfig.addFilter("srcset", srcset);

  // Inline every icon's SVG (tools/icons.js); before minifying.
  eleventyConfig.addTransform("icons", function (content) {
    if ((this.page.outputPath || "").endsWith(".html")) return fillIcons(content);
    return content;
  });

  // Minify HTML output
  eleventyConfig.addTransform("htmlmin", async function (content) {
    if ((this.page.outputPath || "").endsWith(".html")) {
      try {
        return await htmlmin.minify(content, {
          collapseWhitespace: true,
          removeComments: true,
          minifyCSS: true,
          minifyJS: true,
        });
      } catch (e) {
        console.warn(`[htmlmin] Skipping ${this.page.outputPath}: ${e.message}`);
        return content;
      }
    }
    return content;
  });

  // Minify CSS and JS after build
  eleventyConfig.on("eleventy.after", async ({ dir } = {}) => {
    const outDir = (dir && dir.output) || "_site";

    // Smaller copies of the photos that srcset refers to.
    await writeVariants(outDir);

    // Minify CSS files
    const cssDir = path.join(outDir, "css");
    if (fs.existsSync(cssDir)) {
      for (const file of getAllFiles(cssDir, ".css")) {
        const src = fs.readFileSync(file, "utf8");
        const result = new CleanCSS({}).minify(src);
        if (!result.errors.length) fs.writeFileSync(file, result.styles);
      }
    }

    // Minify JS files
    const jsDir = path.join(outDir, "js");
    if (fs.existsSync(jsDir)) {
      for (const file of getAllFiles(jsDir, ".js")) {
        // Icons in markup that scripts build (js/services.js) are inlined too.
        const src = fillIcons(fs.readFileSync(file, "utf8"));
        const result = await terserMinify(src);
        if (result.code) fs.writeFileSync(file, result.code);
      }
    }
  });

  // Jobs: _data/jobs.json is checked before anything renders, and
  // `liveJobs` holds the published ones that have not expired. The list on
  // soeg-job.html and the job pages (indblik/jobs/job.njk) both use it, so a
  // closed job disappears from both.
  const readJobs = () => JSON.parse(fs.readFileSync(path.join(__dirname, "_data/jobs.json"), "utf8"));
  eleventyConfig.on("eleventy.before", () => validateJobsFile(readJobs()));
  eleventyConfig.addGlobalData("liveJobs", () => liveJobs(readJobs()));
  // Questions and answers: _data/faq.json is checked before anything renders
  // (tools/faq.js). {{ faq | faqFor("kontakt", facts, site) }} gives a place
  // its questions with the facts filled in.
  const readData = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, "_data", name + ".json"), "utf8"));
  // The places that show questions: the fixed ones and each customer page
  // (also one that is written but held back with "published": false).
  eleventyConfig.on("eleventy.before", () => validateFaqFile(readData("faq"), { facts: readData("facts"), site: readData("site") },
    [...PLACES, ...readData("segments").filter((s) => s.slug).map((s) => s.slug)]));
  // Customer types (_data/segments.json): checked before anything renders.
  // A published type links to its own page, the others to their card on the
  // Erhvervsrengøring page. Texts there write facts as {facts.area}, like
  // faq.json; fillFacts fills them in.
  eleventyConfig.on("eleventy.before", () => {
    validateCleaningPlanFile(readData("cleaningPlan"));
    validateSegmentsFile(readData("segments"), {
      ctx: { facts: readData("facts"), site: readData("site") }, plan: readData("cleaningPlan"), faq: readData("faq"),
    });
  });
  eleventyConfig.addFilter("segmentHref", (s) => (s.published
    ? `/pages/facility/brancher/${s.slug}.html`
    : `/pages/facility/services/rengoering.html#${s.id}`));
  // A text, or every text in an object (a whole customer type).
  eleventyConfig.addFilter("fillFacts", (value, facts, site) => fillAll(value, { facts, site }, "_data (segments.json or jobAreas.json)"));
  eleventyConfig.addFilter("faqFor", (faq, place, facts, site) => faqFor(faq, place, { facts, site }));

  // The organisation as structured data, for pages with none of their own
  // (base.html); the others build a graph with tools/jsonld.js.
  eleventyConfig.addFilter("organisationLd", (site, facts) => ({ "@context": "https://schema.org", ...organisation(site, facts) }));

  // Services (_data/services.json) and the articles about them: an article
  // names its services in `relatedServices`. A service page shows the three
  // newest; cases are left out, since their numbers stay in the case.
  eleventyConfig.addFilter("pickServices", (services, slugs) => slugs.map((slug) => {
    const service = services.find((s) => s.slug === slug);
    if (!service) throw new Error(`pickServices: no service "${slug}" in _data/services.json`);
    return service;
  }));
  eleventyConfig.addFilter("articlesForService", (articles, slug) => (articles || [])
    .filter((a) => (a.data.relatedServices || []).includes(slug) && a.data.categoryKey !== "cases")
    .sort((a, b) => b.date - a.date)
    .slice(0, 3));

  eleventyConfig.addFilter("employmentLabel", (type) => ({ FULL_TIME: "Fuldtid", PART_TIME: "Deltid" })[type] || "Andet");

  // The area (_data/jobAreas.json) a job belongs to: the one with a jobIds
  // entry that the job's id starts with.
  const areaOfJob = (areas, job) => areas.find((a) => a.jobIds.some((start) => job.id.startsWith(start)));
  eleventyConfig.addFilter("areaOfJob", areaOfJob);
  eleventyConfig.addFilter("jobsInArea", (jobs, area, areas) => jobs.filter((job) => areaOfJob(areas, job) === area));

  // {{ page.date | danishDate }} -> "15. december 2024"; isoDate -> "2024-12-15".
  eleventyConfig.addFilter("danishDate", danishDate);
  eleventyConfig.addFilter("isoDate", isoDate);

  // Articles (collections.artikel, see pages/facility/indblik/artikler/artikler.11tydata.js)
  // Newest first by front matter date; the same date sorts by file path.
  const newestFirst = (articles) => [...articles].sort((a, b) => b.date - a.date || a.inputPath.localeCompare(b.inputPath));
  eleventyConfig.addFilter("newestFirst", newestFirst);
  eleventyConfig.addFilter("head", (items, n) => items.slice(0, n));

  // An article by its file name, e.g. "systematik-vs-talent".
  eleventyConfig.addFilter("articleBySlug", (articles, slug) => {
    const found = articles.find((a) => a.page.fileSlug === slug);
    if (!found) throw new Error(`articleBySlug: no article "${slug}"`);
    return found;
  });

  // Other articles for the "Relaterede Artikler" box: the same category
  // first, then the rest, newest first within each.
  eleventyConfig.addFilter("relatedArticles", (articles, current, count = 3) => {
    const others = newestFirst(articles.filter((a) => a.url !== current.url));
    const same = others.filter((a) => a.data.categoryKey === current.data.categoryKey);
    const rest = others.filter((a) => a.data.categoryKey !== current.data.categoryKey);
    return [...same, ...rest].slice(0, count);
  });

  // Pages for sitemap.njk: on the main layout, not noindex, at their
  // canonical URL, dated by their own `lastmod` (articles: updated or date)
  // or else by their last commit (none if git cannot tell).
  const { execFileSync } = require("child_process");
  const lastCommit = (file) => {
    try { return execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { encoding: "utf8" }).trim() || null; }
    catch { return null; }
  };
  eleventyConfig.addFilter("sitemapPages", (pages) => pages
    .filter((p) => p.data.layout && !/noindex/.test(p.data.robots || "") && p.outputPath && p.outputPath.endsWith(".html"))
    .map((p) => ({
      loc: p.data.canonical || p.data.site.url + (p.url === "/index.html" ? "/" : p.url),
      lastmod: p.data.lastmod || lastCommit(p.inputPath),
    }))
    .sort((a, b) => a.loc.localeCompare(b.loc)));

  // A photo slot with no photo yet: {% photoSlot "klima-bilfri", "brief" %}.
  // Renders an inert <template> that tools/photo-inventory.js lists on
  // /internal/photos/ and then strips from the built page. When the photo
  // arrives, replace the shortcode with the <img>; it is picked up as real.
  const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  eleventyConfig.addShortcode("photoSlot", (id, brief = "") =>
    `<template data-photo-slot="${attr(id)}" data-photo-status="missing"` +
    (brief ? ` data-photo-brief="${attr(brief)}"` : "") + `></template>`);

  // A callout box in an article: {% callout %}…{% endcallout %}, or
  // {% callout "success" %} for the green one. The blank lines let Markdown
  // render the content inside the box, as <p>…</p>.
  const CALLOUTS = { "": "callout", success: "callout callout--success" };
  eleventyConfig.addPairedShortcode("callout", (content, variant = "") => {
    if (!(variant in CALLOUTS)) throw new Error(`callout: unknown variant "${variant}" (use "success" or none)`);
    return `<div class="${CALLOUTS[variant]}">\n\n${content.trim()}\n\n</div>`;
  });

  // The box that closes a page, one markup for every page (tools/cta.js).
  // {% kontakt "vores løsninger" %} is the contact box of the customer pages:
  // the same content everywhere, only what it is about changes.
  // {% cta "Title", "job" %}text{% endcta %} is a box of the page's own.
  eleventyConfig.addPairedShortcode("cta", cta);
  eleventyConfig.addShortcode("kontakt", (about) => kontakt(about, { facts: readData("facts"), site: readData("site") }));
  // /internal/cta/ shows every box on one page. npm run build writes it as
  // its last step; the --serve site has no such step, so it is written here.
  // /internal/pages/ shows every page as a phone and a desktop preview
  // (tools/page-overview.js), from the pages of this build. /internal/styling/
  // and /internal/problems/ are written the same way. The checks do not run
  // here (a --serve folder is no whole build), so the problems are those of
  // the last npm run build.
  if (process.argv.includes("--serve")) {
    eleventyConfig.on("eleventy.after", ({ dir, results } = {}) => {
      const site = path.resolve((dir && dir.output) || "_site");
      const built = (results || []).filter((r) => r.outputPath).map((r) => path.resolve(r.outputPath));
      // The photo inventory first: it reads the photo markers and takes them
      // out of the built pages, as npm run build does. A problem in an
      // overview is reported and never stops the local site.
      for (const write of [
        () => writePhotoInventory(built),
        () => writeOverview(site),
        () => writePageOverview(site, built.map((f) => "/" + path.relative(site, f).split(path.sep).join("/"))),
        () => writeStylingOverview(site),
        () => writeProblemsOverview(site),
      ]) {
        try { write(); } catch (e) { console.warn("[internal] " + e.message); }
      }
    });
  }

  // Ignores are defined in .eleventyignore. Markdown files are ignored by
  // name there (CLAUDE.md, docs/ …), because articles are Markdown.

  return {
    dir: {
      input: ".",
      includes: "_includes",
      output: "_site",
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
};

// Recursively get all files with a given extension
function getAllFiles(dir, ext) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...getAllFiles(full, ext));
    else if (full.endsWith(ext)) results.push(full);
  }
  return results;
}
