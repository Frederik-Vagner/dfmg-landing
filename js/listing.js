// Search on the page with open jobs (soeg-job.html). A card shows when it
// matches the text, the area and the type together. The page works without
// this file: every job is in the HTML.
// A link can choose the area: soeg-job.html?omraade=rengoering
document.addEventListener('DOMContentLoaded', function() {
    const text = document.getElementById('listing-text');
    const area = document.getElementById('listing-area');
    const type = document.getElementById('listing-type');
    const count = document.getElementById('listing-count');
    const empty = document.getElementById('listing-empty');
    const cards = document.querySelectorAll('.listing');

    function update() {
        const words = text.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        let shown = 0;
        cards.forEach(card => {
            const content = (card.textContent + ' ' + card.dataset.text).toLowerCase();
            const show = words.every(word => content.includes(word))
                && (!area.value || card.dataset.area === area.value)
                && (!type.value || card.dataset.type === type.value);
            card.hidden = !show;
            if (show) shown++;
        });
        const number = document.createElement('strong');
        number.textContent = String(shown);
        count.replaceChildren(number, shown === 1 ? ' ledigt job' : ' ledige job');
        empty.hidden = shown > 0;
    }

    const wanted = new URLSearchParams(location.search).get('omraade');
    if (wanted && Array.from(area.options).some(option => option.value === wanted)) area.value = wanted;

    text.addEventListener('input', update);
    area.addEventListener('change', update);
    type.addEventListener('change', update);
    update();
});
