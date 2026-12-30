// The job pages on their own address (job.dfmg.dk), switched on by
// `jobsUrl` in _data/site.json. While it is empty, nothing here does
// anything and the job pages stay under /pages/facility/indblik/.
//
// The files are built where they always were. With the switch on:
//   - every link and address to a job page (links, canonical, sitemap, the
//     job data for Google) is written with the short address on the job site;
//   - on the job pages themselves, links to the rest of the site get the
//     main site's full address;
//   - _site/_redirects tells Netlify to serve the short addresses from the
//     built files, and to forward the old addresses to the new ones.
//
// Short addresses:  /                  the job search (soeg-job.html)
//                   /stilling/<id>     one job
//                   /omraader          the career areas
//                   /omraader/<id>     one career area

const LONG = /\/pages\/facility\/indblik\/(soeg-job|karriereomraader(?:\/([a-z0-9-]+))?|jobs\/([a-z0-9-]+))\.html/;

// "/pages/facility/indblik/jobs/x.html" -> "/stilling/x"; null for any other page.
function shortPath(longPath) {
    const m = longPath.match(new RegExp("^" + LONG.source + "$"));
    if (!m) return null;
    if (m[3]) return "/stilling/" + m[3];
    if (m[2]) return "/omraader/" + m[2];
    return m[1] === "soeg-job" ? "/" : "/omraader";
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// One built file (a page or the sitemap) with the job addresses rewritten.
// pageUrl: the page's own address, to know whether it is a job page.
function rewrite(content, { siteUrl, jobsUrl, pageUrl }) {
    if (!jobsUrl) return content;
    // An address starts after a quote, "=" or ">" (the sitemap's <loc>).
    const anyJobAddress = new RegExp(`(["'=>])(?:${escapeRe(siteUrl)})?(${LONG.source})`, "g");
    let out = content.replace(anyJobAddress, (all, before, longPath) => before + jobsUrl + shortPath(longPath));
    if (shortPath(pageUrl || "")) {
        // On the job site "/" is the job search, so links to the rest of the
        // site need the main address. Styles, scripts and photos stay as they
        // are: the job site serves the same files.
        out = out.replace(/(<a\b[^>]*?\shref=")(\/(?!\/)[^"]*")/g, (all, start, rest) => start + siteUrl + rest);
    }
    return out;
}

// The lines of _site/_redirects. longPaths: the job pages that were built.
function redirects({ siteUrl, jobsUrl, longPaths }) {
    const lines = ["# Written by tools/job-site.js: the job pages on " + jobsUrl];
    for (const long of longPaths) {
        const short = shortPath(long);
        if (!short) throw new Error(`job-site: ${long} is not a job page`);
        // The short address shows the built file (200: the address stays).
        lines.push(`${jobsUrl}${short}  ${long}  200`);
        // The old address, with and without .html, forwards for good.
        lines.push(`${siteUrl}${long}  ${jobsUrl}${short}  301!`);
        lines.push(`${siteUrl}${long.replace(/\.html$/, "")}  ${jobsUrl}${short}  301!`);
    }
    return lines.join("\n") + "\n";
}

module.exports = { shortPath, rewrite, redirects };
