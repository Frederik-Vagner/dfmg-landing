// The example plan on the page: one tab per room, one row per task. The rooms
// and tasks come from _data/cleaningPlan.json, which the page prints as JSON
// (#cleaning-plan); the office page shows the same tasks as lists.
(function () {
    'use strict';

    var source = document.getElementById('cleaning-plan');
    var table = document.querySelector('.schedule-table');
    if (!source || !table) return;
    var rooms = JSON.parse(source.textContent);

    function show(id) {
        var room = rooms.filter(function (r) { return r.id === id; })[0];
        if (!room) return;
        document.querySelectorAll('[data-tab]').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.tab === id);
        });
        // The first row is the header; its first cell names the room.
        table.querySelector('.schedule-row__task').textContent = room.name.toUpperCase();
        while (table.children.length > 1) table.removeChild(table.lastChild);
        room.tasks.forEach(function (t) {
            var row = document.createElement('div');
            row.className = 'schedule-row';
            [t.task, t.count].concat(t.days).forEach(function (cell, i) {
                var el = document.createElement('div');
                el.className = i === 0 ? 'schedule-row__task' : i === 1 ? 'schedule-row__count' : 'schedule-row__day';
                el.textContent = cell;
                row.appendChild(el);
            });
            table.appendChild(row);
        });
    }

    document.querySelectorAll('[data-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () { show(btn.dataset.tab); });
    });
    show(rooms[0].id);
})();

/* ── Specialty photo carousel ──────────────────────────────────────────────
 * Each .service-image-container holds the photos for one specialty, stacked,
 * with dot indicators underneath. The dots in the markup are placeholders
 * until the photos exist, so this only takes over once there is at least one
 * <img class="photo"> to page through — it then rebuilds the dots to match
 * the number of photos actually present, so adding or removing a photo needs
 * no change here.
 *
 * Kept separate from carousel.js on purpose: that one is arrow-driven, moves
 * a .carousel-track, and finds its buttons via container.closest('section').
 * These sit INSIDE that carousel, so reusing it would have the inner and
 * outer carousels fighting over the same selectors.
 */
(function () {
    'use strict';

    function initPhotoCarousel(container) {
        var photos = container.querySelectorAll('img.photo');
        if (!photos.length) {
            // Still a placeholder frame. The dots in the markup describe photos
            // that do not exist yet, so hide them rather than offer navigation
            // through nothing.
            var empty = container.querySelector('.photo-dots');
            if (empty) empty.hidden = true;
            return;
        }

        var dots = container.querySelector('.photo-dots');
        if (!dots) {
            dots = document.createElement('div');
            dots.className = 'photo-dots';
            container.appendChild(dots);
        }
        dots.innerHTML = '';

        var index = 0;
        function show(i) {
            index = (i + photos.length) % photos.length;
            photos.forEach(function (p, n) { p.classList.toggle('active', n === index); });
            dots.querySelectorAll('.photo-dot').forEach(function (d, n) {
                d.classList.toggle('active', n === index);
            });
        }

        photos.forEach(function (_, n) {
            var dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'photo-dot';
            dot.setAttribute('aria-label', 'Vis billede ' + (n + 1) + ' af ' + photos.length);
            dot.addEventListener('click', function () { show(n); });
            dots.appendChild(dot);
        });

        // One photo needs no navigation.
        dots.hidden = photos.length < 2;

        // Swipe, so the photos are reachable on a phone without aiming at an 8px dot.
        var startX = null;
        container.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
        container.addEventListener('touchend', function (e) {
            if (startX === null) return;
            var dx = startX - e.changedTouches[0].clientX;
            if (Math.abs(dx) > 40) show(index + (dx > 0 ? 1 : -1));
            startX = null;
        });

        show(0);
    }

    function init() {
        document.querySelectorAll('.card__photo').forEach(initPhotoCarousel);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
