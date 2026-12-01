        // Dropdown toggle
        const dropdownSelected = document.querySelector('[data-action="toggle-dropdown"]');
        const dropdownOptions = document.getElementById('dropdown-options');

        if (dropdownSelected && dropdownOptions) {
            dropdownSelected.addEventListener('click', function() {
                const isOpen = !dropdownOptions.hidden;
                dropdownOptions.hidden = isOpen;
                dropdownOptions.classList.toggle('open', !isOpen);
                dropdownSelected.classList.toggle('open', !isOpen);
                // Set here: the dropdown stops clicks from bubbling, so the shared
                // aria-expanded sync in components.js never sees this one.
                dropdownSelected.setAttribute('aria-expanded', String(!isOpen));
            });

            // Close dropdown when clicking outside
            document.addEventListener('click', function(event) {
                const dropdown = dropdownSelected.closest('.custom-dropdown');
                if (!dropdown.contains(event.target)) {
                    dropdownOptions.hidden = true;
                    dropdownOptions.classList.remove('open');
                    dropdownSelected.classList.remove('open');
                    dropdownSelected.setAttribute('aria-expanded', 'false');
                }
            });

            // Prevent dropdown from closing when clicking inside it
            dropdownSelected.closest('.custom-dropdown').addEventListener('click', function(event) {
                event.stopPropagation();
            });
        }

        // Update selected text and visual styling
        document.querySelectorAll('#dropdown-options input').forEach(checkbox => {
            checkbox.addEventListener('change', function() {
                updateSelectedText();
                updateVisualSelection();
            });
        });

        function updateVisualSelection() {
            document.querySelectorAll('#dropdown-options label').forEach(label => {
                const checkbox = label.querySelector('input[type="checkbox"]');
                if (checkbox.checked) {
                    label.classList.add('selected');
                } else {
                    label.classList.remove('selected');
                }
            });
        }

        function updateSelectedText() {
            const selected = [...document.querySelectorAll('#dropdown-options input:checked')]
                .map(cb => cb.parentElement.textContent.trim());
            document.getElementById('selected-text').textContent =
                selected.length ? selected.join(', ') : 'Hvilke services drejer det sig om?';
        }

        // FAQ toggle via event delegation
        document.addEventListener('click', function(event) {
            if (!event.target || typeof event.target.closest !== 'function') return;
            const faqQuestion = event.target.closest('[data-action="toggle-faq"]');
            if (!faqQuestion) return;

            const answer = faqQuestion.nextElementSibling;
            const isOpen = answer.classList.contains('open');

            // Close all FAQ items
            document.querySelectorAll('.faq-answer').forEach(item => {
                item.classList.remove('open');
            });
            document.querySelectorAll('[data-action="toggle-faq"]').forEach(item => {
                item.classList.remove('active');
            });

            // Open clicked item if it wasn't already open
            if (!isOpen) {
                answer.classList.add('open');
                faqQuestion.classList.add('active');
            }
        });

        // Where the request came from, and the calculator's estimate.
        // A link such as kontakt.html?fra=prisberegner sets the hidden "kilde"
        // field; from the calculator the estimate saved in sessionStorage by
        // js/prisberegner.js is shown above the form and sent in a hidden field.
        (function () {
            const from = new URLSearchParams(window.location.search).get('fra');
            if (!from || !/^[a-z0-9-]{1,40}$/.test(from)) return;

            const source = document.querySelector('input[name="kilde"]');
            if (source) source.value = from;
            if (from !== 'prisberegner') return;

            let estimate = null;
            try {
                estimate = JSON.parse(sessionStorage.getItem('dfmg-estimate'));
            } catch (e) {
                estimate = null;
            }
            if (!estimate || !Array.isArray(estimate.lines) || !estimate.lines.length) return;

            const list = document.getElementById('estimate-lines');
            estimate.lines.forEach(line => {
                const item = document.createElement('li');
                item.textContent = String(line);
                list.appendChild(item);
            });
            document.querySelector('input[name="prisberegner"]').value = estimate.lines.join('\n');
            document.getElementById('estimate-summary').hidden = false;

            // The calculator prices office cleaning, so tick that service.
            const cleaning = document.querySelector('#dropdown-options input[value="erhvervsrengoring"]');
            if (cleaning && !cleaning.checked) {
                cleaning.checked = true;
                cleaning.dispatchEvent(new Event('change'));
            }
        })();
