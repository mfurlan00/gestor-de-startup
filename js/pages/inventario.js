/* global InventoryModule */
const InventoryPage = (() => {
  const init = () => {
    if (typeof InventoryModule.init === 'function') {
      InventoryModule.init();
    }
    const container = document.getElementById('content');
    if (container) {
      InventoryModule.render(container);
    }

    window.PageController = {
      quickAction: (action) => {
        if (action === 'create-item' && typeof InventoryModule.openNewItemModal === 'function') {
          InventoryModule.openNewItemModal();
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
  InventoryPage.init();
});

window.InventoryPage = InventoryPage;
