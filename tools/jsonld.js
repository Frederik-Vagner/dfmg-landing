// The structured data (JSON-LD) a page gives search engines. base.html prints
// a page's `jsonLd`, or the organisation alone when the page has none. Pages
// with data of their own build a graph here: the organisation, plus the
// service, breadcrumb, article, job or questions the page is about.
//
// Only what the site can back goes in: no ratings, reviews, prices or opening
// hours (there is no approved data for them).

const orgId = (site) => site.url + "/#organization";

const organisation = (site, facts) => ({
    "@type": "ProfessionalService",
    "@id": orgId(site),
    name: site.name,
    legalName: site.legalName,
    url: site.url,
    logo: site.url + "/images/logos/logo-512.png",
    image: site.url + "/images/og-image.jpg",
    email: site.email,
    telephone: site.phone,
    vatID: "DK" + site.cvr,
    taxID: site.cvr,
    foundingDate: facts.founded.date,
    address: {
        "@type": "PostalAddress",
        streetAddress: "Borups Allé 21",
        postalCode: "2200",
        addressLocality: "København",
        addressCountry: "DK",
    },
    areaServed: { "@type": "AdministrativeArea", name: facts.area },
    sameAs: [site.linkedin, site.cvrUrl],
});

// trail: [["Forside", "/"], ["Nyheder", "/pages/…"], ["This page"]]; the last
// entry has no URL.
const breadcrumbs = (site, trail) => ({
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, url], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        ...(url ? { item: site.url + url } : {}),
    })),
});

// One entry of _data/services.json on its own page.
const service = (site, facts, entry, page) => ({
    "@type": "Service",
    "@id": site.url + page.url + "#service",
    name: entry.name,
    serviceType: entry.type,
    description: page.description,
    url: site.url + page.url,
    provider: { "@id": orgId(site) },
    areaServed: { "@type": "AdministrativeArea", name: facts.area },
});

// items: [{ question, answer }] as tools/faq.js returns them. A link in an
// answer points to a page on this site ("/pages/…"); here it gets the full
// address, since the data is read away from the page.
const faqPage = (url, items) => ({
    "@type": "FAQPage",
    "@id": url + "#faq",
    mainEntity: items.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer.replace(/href="\//g, `href="${new URL(url).origin}/`) },
    })),
});

const graph = (...nodes) => ({ "@context": "https://schema.org", "@graph": nodes });

module.exports = { orgId, organisation, breadcrumbs, service, faqPage, graph };
