/* global ReportsModule */
const ReportsPage = (() => {
  const init = () => {
    if (typeof ReportsModule.init === 'function') {
      ReportsModule.init();
    }
    const container = document.getElementById('content');
    if (container) {
      ReportsModule.render(container);
    }

    window.PageController = {
      quickAction: () => false,
      handleShortcut: () => {}
    };
  };

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => {
  ReportsPage.init();
});

window.ReportsPage = ReportsPage;
