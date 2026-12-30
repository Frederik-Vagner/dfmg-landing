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
