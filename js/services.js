// The six services as photo columns on the front page (.panels in
// css/components/services.css). A click on a column opens the service in place.
// Without this file each title is a link to the service's own page.
// Facts here follow _data/facts.json; there are no numbers in these texts.
const serviceDetails = {
    cleaning: {
        title: "Erhvervsrengøring",
        image: "cleaning",
        url: "/pages/facility/services/rengoering.html",
        description: "Daglig og periodisk rengøring af kontorer, skoler, restauranter og eventlokaler.",
        categories: [
            {
                name: "Kontorrengøring",
                items: ["Daglig eller ugentlig service", "Gulvbehandling og støvsugning", "Toiletter og køkken", "Papirkurve og affaldssortering"]
            },
            {
                name: "Restauranter & caféer",
                items: ["Køkkenrengøring og fedtfjerning", "Spiseområder og toiletter", "Ventilationsrens via samarbejdspartner"]
            },
            {
                name: "Skoler & institutioner",
                items: ["Klasseværelser og fællesarealer", "Kantiner", "Desinfektion og hygiejne"]
            }
        ],
        features: [
            "Faste folk hos jer",
            "Næsten alle produkter er svanemærkede",
            "Billeder og tider fra hvert besøg"
        ]
    },
    property: {
        title: "Ejendomsservice",
        image: "janitor",
        url: "/pages/facility/services/ejendomsservice.html",
        description: "Vedligeholdelse af trapper, opgange, elevatorer og udendørs områder.",
        categories: [
            {
                name: "Fællesarealer & opgange",
                items: ["Rengøring", "Gulvbehandling", "Belysning", "Mindre reparationer"]
            },
            {
                name: "Udendørs områder",
                items: ["Græsslåning", "Ukrudtsbekæmpelse", "Snerydning", "Affaldshåndtering"]
            }
        ],
        features: [
            "Akut hjælp efter aftale",
            "Fagopgaver via samarbejdspartner",
            "Billeder og tider fra hvert besøg"
        ]
    },
    handyman: {
        title: "Pedel- og håndværkerservice",
        image: "handyman",
        url: "/pages/facility/services/handyman.html",
        description: "Reparationer, vedligeholdelse og møbelmontering.",
        categories: [
            {
                name: "VVS & el via samarbejdspartner",
                items: ["Vandhane reparationer", "Belysning", "Mindre lækager", "Udføres via samarbejdspartner"]
            },
            {
                name: "Maling & spartling",
                items: ["Væg- og loftsmaling", "Spartling", "Træværk", "Professionelt finish"]
            }
        ],
        features: [
            "Også de små opgaver",
            "Akut hjælp efter aftale",
            "Fagopgaver via samarbejdspartner"
        ]
    },
    supplies: {
        title: "Supplies & produkter",
        image: "delivery",
        url: "/pages/facility/services/produkter.html",
        description: "Hygiejneprodukter og kontorartikler, som vi fylder op ved besøgene.",
        categories: [
            {
                name: "Hygiejneprodukter",
                items: ["Sæbe og desinfektion", "Toiletpapir", "Affaldssække", "Dispensere"]
            },
            {
                name: "Til kontoret",
                items: ["Printerpapir", "Kaffe og te", "Rengøringsmidler", "Kontorartikler"]
            }
        ],
        features: [
            "Fyldes op ved besøgene efter behov",
            "Ekstra varer, når I bestiller",
            "Næsten alle produkter er svanemærkede"
        ]
    },
    piccoline: {
        title: "Piccoline ordning",
        image: "picoline",
        url: "/pages/facility/services/picoline.html",
        description: "Mindre administrative og praktiske opgaver, der gør hverdagen nemmere.",
        categories: [
            {
                name: "Administrative opgaver",
                items: ["Dokumenthåndtering", "Klargøring af møder", "Korrespondance"]
            },
            {
                name: "Praktiske opgaver",
                items: ["Indkøb", "Levering", "Hjælp til arrangementer"]
            }
        ],
        features: [
            "Opgaver, der passer til jeres kontor",
            "Én kontakt hos os"
        ]
    },
    windows: {
        title: "Vinduespudsning",
        image: "windowcleaning",
        url: "/pages/facility/services/vinduespudsning.html",
        description: "Vinduespolering indvendigt og udvendigt.",
        categories: [
            {
                name: "Indvendigt",
                items: ["Vinduesflader", "Karme og riller", "Glasvægge"]
            },
            {
                name: "Udvendigt",
                items: ["Facadevinduer og rammer", "Tagvinduer", "Arbejde i højden via samarbejdspartner"]
            }
        ],
        features: [
            "Én gang eller som fast aftale",
            "Vi har ansvarsforsikring",
            "Én kontakt, også når en samarbejdspartner udfører arbejdet"
        ]
    }
};

const columns = document.querySelectorAll('.panels__item[data-service]');
const wide = matchMedia('(min-width: 769px)');

function closeService() {
    columns.forEach(column => {
        const detail = column.querySelector('.panels__detail');
        if (detail) detail.remove();
        column.classList.remove('panels__item--open', 'panels__item--closed');
        column.querySelector('.panels__link').setAttribute('aria-expanded', 'false');
    });
}

function openService(column) {
    closeService();
    column.classList.add('panels__item--open');
    columns.forEach(other => {
        if (other !== column) other.classList.add('panels__item--closed');
    });
    column.querySelector('.panels__link').setAttribute('aria-expanded', 'true');
    column.appendChild(detailFor(serviceDetails[column.dataset.service]));
    column.querySelector('.panels__close').focus({ preventScroll: true });
    // The open service fills the screen under the menu. On a phone the columns
    // are stacked, so the page goes to the one that was tapped.
    (wide.matches ? column.parentElement : column).scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
}

function detailFor(service) {
    const check = item => `<li><iconify-icon icon="fluent:checkmark-20-filled" inline></iconify-icon> ${item}</li>`;
    const detail = document.createElement('div');
    detail.className = 'panels__detail';
    detail.innerHTML = `
        <div class="panels__detail-layout">
            <div class="panels__detail-main">
                <button type="button" class="icon-button panels__close" aria-label="Luk ${service.title}">
                    <iconify-icon icon="fluent:arrow-reply-20-filled" inline></iconify-icon>
                </button>
                <h3 class="panels__detail-title">${service.title}</h3>
                <p class="panels__detail-text">${service.description}</p>

                <div class="panels__specialties">
                    <h4 class="panels__specialties-title">Det kan vi hjælpe med</h4>
                    <div class="grid grid--fit">
                        ${service.categories.map(category => `
                            <div class="panels__specialty-group">
                                <h5 class="panels__specialty-title">${category.name}</h5>
                                <ul class="checklist checklist--success checklist--compact">${category.items.map(check).join('')}</ul>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>

            <div class="panels__detail-aside stack stack--loose">
                <div class="panels__detail-image">
                    <img src="/images/service/${service.image}.webp" alt="" class="panels__detail-photo" decoding="async">
                </div>
                <div class="panels__benefits">
                    <h4 class="panels__benefits-title">Hvorfor DFMG</h4>
                    <ul class="checklist checklist--success checklist--compact">${service.features.map(check).join('')}</ul>
                </div>

                <div class="panels__detail-actions">
                    <a href="${service.url}" class="btn btn--primary btn--md">
                        <iconify-icon icon="fluent:info-20-filled" inline></iconify-icon> Læs mere
                    </a>
                    <a href="/pages/facility/kontakt.html" class="btn btn--secondary btn--md">Få et fast tilbud</a>
                </div>
            </div>
        </div>
    `;
    return detail;
}

columns.forEach(column => {
    column.querySelector('.panels__link').setAttribute('aria-expanded', 'false');
    column.addEventListener('click', e => {
        // A new tab (cmd/ctrl/shift click) goes to the page as usual.
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        if (e.target.closest('.panels__close')) {
            closeService();
            column.querySelector('.panels__link').focus({ preventScroll: true });
            return;
        }
        // Text and links in the open service work normally.
        if (e.target.closest('.panels__detail')) return;
        e.preventDefault();
        if (column.classList.contains('panels__item--open')) closeService();
        else openService(column);
    });
});

document.addEventListener('keydown', e => {
    const open = document.querySelector('.panels__item--open');
    if (e.key !== 'Escape' || !open) return;
    closeService();
    open.querySelector('.panels__link').focus({ preventScroll: true });
});

document.addEventListener('click', e => {
    if (e.target.isConnected && !e.target.closest('.panels, .header, .chatbot')) closeService();
});
