// Data for kontakt.html: its questions (_data/faq.json, shownOn.kontakt) are
// also given to search engines as FAQPage, from the same source as the page.
const { organisation, faqPage, graph } = require("../../tools/jsonld");
const { faqFor } = require("../../tools/faq");

module.exports = {
  eleventyComputed: {
    jsonLd: (data) => graph(
      organisation(data.site, data.facts),
      faqPage(data.site.url + data.page.url, faqFor(data.faq, "kontakt", { facts: data.facts, site: data.site })),
    ),
  },
};
