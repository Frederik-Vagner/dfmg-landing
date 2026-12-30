// Data for area.njk: one page per career area (_data/jobAreas.json).
module.exports = {
  layout: "base.html",
  shell: "jobs", // the job pages' own top bar (partials/header-jobs.html)
  chatbot: false,
  componentCss: ["listing"], // the job cards
  permalink: (data) => `/pages/facility/indblik/karriereomraader/${data.area.id}.html`,
  eleventyComputed: {
    title: (data) => `Job inden for ${data.area.title.toLowerCase()} i København | DFMG`,
    description: (data) => data.area.description,
  },
};
