/* global CalendarModule */
const CalendarPage = (() => {
  const init = () => {
    if (typeof CalendarModule.init === 'function') {
      CalendarModule.init();
    }
    const container = document.getElementById('content');
    if (container) {
      CalendarModule.render(container);
    }

    window.PageController = {
      quickAction: () => false,
      handleShortcut: () => {}
    };
  };

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => {
  CalendarPage.init();
});

window.CalendarPage = CalendarPage;
