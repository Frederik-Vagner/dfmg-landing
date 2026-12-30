// _site/_redirects for the job site (tools/job-site.js). Only written when
// `jobsUrl` in _data/site.json is set; Netlify reads it before netlify.toml.
const { redirects } = require("./tools/job-site");

module.exports = class {
    data() {
        return {
            eleventyExcludeFromCollections: true,
            permalink: (data) => (data.site.jobsUrl ? "/_redirects" : false),
        };
    }

    render(data) {
        const base = "/pages/facility/indblik/";
        return redirects({
            siteUrl: data.site.url,
            jobsUrl: data.site.jobsUrl,
            longPaths: [
                base + "soeg-job.html",
                base + "karriereomraader.html",
                ...data.jobAreas.map((a) => `${base}karriereomraader/${a.id}.html`),
                ...data.liveJobs.map((j) => `${base}jobs/${j.id}.html`),
            ],
        });
    }
};
