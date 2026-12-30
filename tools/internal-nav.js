// The local overviews under /internal/ (never deployed) and the menu that
// switches between them. Each overview puts switcher("<its key>") in its top
// bar, so all of them are reached from any one of them.

const OVERVIEWS = [
    ["pages", "Pages", "/internal/pages/"],
    ["cta", "CTA boxes", "/internal/cta/"],
    ["photos", "Photos", "/internal/photos/"],
];

function switcher(current) {
    if (!OVERVIEWS.some(([key]) => key === current)) throw new Error(`internal-nav: unknown overview "${current}"`);
    return `<select aria-label="Switch overview" onchange="location.href=this.value" ` +
        `style="font:inherit;padding:.375rem .5rem;border:1px solid #94a3b8;border-radius:6px;background:#fff;color:#1e293b">` +
        OVERVIEWS.map(([key, label, href]) => `<option value="${href}"${key === current ? " selected" : ""}>${label}</option>`).join("") +
        `</select>`;
}

module.exports = { switcher, OVERVIEWS };
