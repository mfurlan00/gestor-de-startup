/* global FinanceModule */
const FinancePage = (() => {
  const init = () => {
    if (typeof FinanceModule.init === 'function') {
      FinanceModule.init();
    }
    const container = document.getElementById('content');
    if (container) {
      FinanceModule.render(container);
    }

    window.PageController = {
      quickAction: (action) => {
        if (action === 'quick-income') {
          FinanceModule.openQuickTransaction('ingreso');
          return true;
        }
        if (action === 'quick-expense') {
          FinanceModule.openQuickTransaction('gasto');
          return true;
        }
        return false;
      },
      handleShortcut: () => {}
    };
  };

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => {
  FinancePage.init();
});

window.FinancePage = FinancePage;
