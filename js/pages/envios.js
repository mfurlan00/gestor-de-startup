/* global ShippingModule */
const EnviosPage = (() => {
  const init = () => {
    const container = document.getElementById('content');
    if (!container) return;
    if (typeof ShippingModule.init === 'function') {
      ShippingModule.init();
    }
    ShippingModule.render(container);

    window.PageController = {
      quickAction: (action) => ShippingModule.quickAction(action),
      handleShortcut: (event) => ShippingModule.handleShortcut(event)
    };
  };

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => {
  EnviosPage.init();
});

window.EnviosPage = EnviosPage;
