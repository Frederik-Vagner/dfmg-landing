// Data for every service page in this folder. Each page has an entry in
// _data/services.json with its file name as slug; from it the page tells
// search engines which service it is about (tools/jsonld.js), and the tag
// puts the pages in collections.service.
const { organisation, service, breadcrumbs, graph } = require("../../../tools/jsonld");

module.exports = {
  tags: ["service"],
  // The article cards in partials/service-related.njk. A page's own
  // componentCss is added to this list, not put in its place.
  componentCss: ["article-listing"],
  eleventyComputed: {
    jsonLd: (data) => {
      const entry = data.services.find((s) => s.slug === data.page.fileSlug);
      if (!entry) throw new Error(`${data.page.inputPath}: _data/services.json has no entry with slug "${data.page.fileSlug}"`);
      const page = { url: data.page.url, description: data.description };
      return graph(
        organisation(data.site, data.facts),
        service(data.site, data.facts, entry, page),
        breadcrumbs(data.site, [["Forside", "/"], [entry.name]]),
      );
    },
  },
};
