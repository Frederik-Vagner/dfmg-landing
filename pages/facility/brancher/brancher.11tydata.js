// Data for branche.njk: one page per published customer type
// (_data/segments.json), with the service and breadcrumb for search engines.
const { organisation, service, breadcrumbs, graph } = require("../../../tools/jsonld");

module.exports = {
  layout: "base.html",
  // The article-style cards are not used here; the FAQ and cards are global.
  permalink: (data) => `/pages/facility/brancher/${data.segment.slug}.html`,
  eleventyComputed: {
    title: (data) => data.segment.title,
    description: (data) => data.segment.description,
    lastmod: (data) => data.segment.updated,
    jsonLd: (data) => {
      const s = data.segment;
      const name = s.term.charAt(0).toUpperCase() + s.term.slice(1);
      return graph(
        organisation(data.site, data.facts),
        service(data.site, data.facts, { name, type: name }, { url: data.page.url, description: s.description }),
        breadcrumbs(data.site, [["Forside", "/"], ["Erhvervsrengøring", "/pages/facility/services/rengoering.html"], [name]]),
      );
    },
  },
};
