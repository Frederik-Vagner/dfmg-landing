// Data for branche.njk: one page per published customer type
// (_data/segments.json), with the service and breadcrumb for search engines.
const { organisation, service, breadcrumbs, graph } = require("../../../tools/jsonld");
const { fill } = require("../../../tools/faq");

// A text of the type with its facts filled in ({facts.area}).
const filled = (data, key) => fill(data.segment[key], { facts: data.facts, site: data.site }, "_data/segments.json");

module.exports = {
  layout: "base.html",
  // The article-style cards are not used here; the FAQ and cards are global.
  permalink: (data) => `/pages/facility/brancher/${data.segment.slug}.html`,
  eleventyComputed: {
    title: (data) => filled(data, "title"),
    description: (data) => filled(data, "description"),
    lastmod: (data) => data.segment.updated,
    jsonLd: (data) => {
      const s = data.segment;
      const name = s.term.charAt(0).toUpperCase() + s.term.slice(1);
      return graph(
        organisation(data.site, data.facts),
        service(data.site, data.facts, { name, type: name }, { url: data.page.url, description: filled(data, "description") }),
        breadcrumbs(data.site, [["Forside", "/"], ["Erhvervsrengøring", "/pages/facility/services/rengoering.html"], [name]]),
      );
    },
  },
};
