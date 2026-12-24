/* Presentation only. The original ticketData and all text nodes remain unchanged. */
(() => {
  'use strict';
  const root = document.getElementById('app');
  if (!root) return;

  function applyLessonStyle() {
    root.querySelectorAll('.ticket-content article.lesson:not([data-socium-styled])').forEach(lesson => {
      lesson.classList.add('history-lesson');

      lesson.querySelectorAll(':scope > p.tag').forEach(tag => {
        tag.classList.add('history-tag');
      });

      // The earliest three lessons used a bare section for their glossary.
      lesson.querySelectorAll('.definition-box, :scope > section').forEach(box => {
        const heading = box.querySelector(':scope > h3, :scope > h2');
        if (box.classList.contains('definition-box') ||
            (heading && /^(?:основные|ключевые) определения$/iu.test(heading.textContent.trim()))) {
          box.classList.add('definition-box', 'history-definitions');
        }
      });

      // Keep the existing question and its punctuation, including its text nodes.
      lesson.querySelectorAll(':scope > p').forEach(paragraph => {
        const label = paragraph.firstElementChild;
        if (label && label.tagName === 'STRONG' &&
            /^главный вопрос билета\s*:?$/iu.test(label.textContent.trim())) {
          paragraph.classList.add('history-question', 'history-question-inline');
        }
      });

      lesson.querySelectorAll('figure').forEach(figure => {
        // Preserve the internal geometry and styling of SVGs and other charts.
        if (figure.querySelector('img')) {
          figure.classList.add('history-figure', 'lesson-photo');
        } else if (!figure.classList.contains('history-figure')) {
          figure.classList.add('history-figure', 'lesson-visual');
        }
      });

      lesson.querySelectorAll('table').forEach(table => {
        let wrapper = table.parentElement;
        if (!wrapper.classList.contains('history-table')) {
          const canReuse = wrapper.tagName === 'DIV' &&
            wrapper.children.length === 1 &&
            ['auto', 'scroll'].includes(wrapper.style.overflowX);
          if (!canReuse) {
            wrapper = document.createElement('div');
            table.before(wrapper);
            wrapper.append(table);
          }
          wrapper.classList.add('history-table');
        }
        if (!wrapper.hasAttribute('tabindex')) wrapper.tabIndex = 0;
        if (!wrapper.hasAttribute('role')) wrapper.setAttribute('role', 'region');
        if (!wrapper.hasAttribute('aria-label')) wrapper.setAttribute('aria-label', 'Таблица');
      });

      lesson.setAttribute('data-socium-styled', '');
    });
  }

  applyLessonStyle();
  // App pages are replaced via app.innerHTML. Watch only the immediate children
  // so formatting a lesson does not trigger a new pass.
  new MutationObserver(applyLessonStyle).observe(root, { childList: true });
})();
