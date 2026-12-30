// The call-to-action box that closes a page, written once. A page asks for it
// with the paired shortcode (registered in .eleventy.js):
//
//   {% cta "Få et fast tilbud på jeres rengøring", "tilbud" %}
//   Fortæl os om jeres lokaler, så får I et fast tilbud {{ facts.quoteTime }}.
//   {% endcta %}
//
//   {% cta title, first, second, options %}text{% endcta %}
//
// - title: the heading.
// - first: the green button. A name from BUTTONS ("tilbud", "kontakt", "job",
//   "uopfordret"), or { label, href } for a button of the page's own.
// - second (optional): the white button, written the same way. It must lead
//   somewhere else than the first.
// - options (optional): { variant: "primary" } for the platform's blue box,
//   { steps: [...] } for numbered steps, { trust: [...] } for the ticked
//   lines under the buttons, { id } for an anchor on the section.
// - The text between the tags is the one paragraph; leave it empty for none.
//
// The buttons carry no icons. The styles are .cta in css/sections.css.

const KONTAKT = "/pages/facility/kontakt.html";
const JOB = "/pages/facility/indblik/soeg-job.html";

// The standard buttons: one wording and one destination each.
const BUTTONS = {
    tilbud: { label: "Få et fast tilbud", href: KONTAKT },
    kontakt: { label: "Kontakt os", href: KONTAKT },
    job: { label: "Søg job her", href: JOB },
    uopfordret: { label: "Søg uopfordret", href: JOB + "#uopfordret" },
};

const VARIANTS = { "": "cta", primary: "cta cta--primary" };
const OPTIONS = ["variant", "steps", "trust", "id"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function resolve(button, which) {
    if (typeof button === "string") {
        if (!(button in BUTTONS)) throw new Error(`cta: unknown ${which} button "${button}" (use ${Object.keys(BUTTONS).join(", ")} or { label, href })`);
        return BUTTONS[button];
    }
    if (!button || typeof button.label !== "string" || !button.label.trim() || typeof button.href !== "string" || !button.href.trim()) {
        throw new Error(`cta: the ${which} button needs a label and an href`);
    }
    return button;
}

function link(button, colour) {
    return `<a href="${esc(button.href)}" class="btn btn--${colour} btn--md">${esc(button.label)}</a>`;
}

function list(value, name) {
    if (value == null) return [];
    if (!Array.isArray(value) || value.some((v) => typeof v !== "string" || !v.trim())) throw new Error(`cta: ${name} must be a list of texts`);
    return value;
}

function cta(content, title, first, second, options = {}) {
    if (typeof title !== "string" || !title.trim()) throw new Error("cta: the title is missing");
    const unknown = Object.keys(options).filter((k) => !OPTIONS.includes(k));
    if (unknown.length) throw new Error(`cta: unknown option "${unknown[0]}" (use ${OPTIONS.join(", ")})`);
    const variant = options.variant || "";
    if (!(variant in VARIANTS)) throw new Error(`cta: unknown variant "${variant}" (use "primary" or none)`);

    const a = resolve(first, "first");
    const b = second ? resolve(second, "second") : null;
    if (b && b.href === a.href) throw new Error(`cta "${title}": both buttons lead to ${a.href}; keep one`);

    const text = (content || "").trim();
    const steps = list(options.steps, "steps");
    const trust = list(options.trust, "trust");

    const buttons = `<div class="cluster cluster--center">${link(a, "success")}${b ? link(b, "ghost") : ""}</div>`;
    const foot = trust.length
        ? `<div class="stack">${buttons}<div class="trust-row trust-row--on-dark">` +
          trust.map((t) => `<div class="trust-item"><iconify-icon icon="fluent:checkmark-circle-20-filled" inline></iconify-icon> ${esc(t)}</div>`).join("") +
          `</div></div>`
        : buttons;

    return `<section class="section"${options.id ? ` id="${esc(options.id)}"` : ""}><div class="container"><div class="${VARIANTS[variant]}">` +
        `<h2 class="cta__title">${esc(title)}</h2>` +
        (text ? `<p class="cta__text">${text}</p>` : "") +
        (steps.length ? `<ol class="cta__steps">${steps.map((s) => `<li class="cta__step">${esc(s)}</li>`).join("")}</ol>` : "") +
        foot +
        `</div></div></section>`;
}

module.exports = { cta, BUTTONS };
