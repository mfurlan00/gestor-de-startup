/* global AppState, AppUI, AppUtils, Site */
const SettingsPage = (() => {
  const render = () => {
    const container = document.getElementById('content');
    if (!container) return;

    const settings = AppState.getSettings();
    container.innerHTML = '';

    const page = document.createElement('section');
    page.className = 'page';

    const header = document.createElement('div');
    header.className = 'page-header';
    header.innerHTML = '<h1 class="page-title">Ajustes</h1>';
    page.appendChild(header);

    const formCard = document.createElement('div');
    formCard.className = 'card';
    formCard.innerHTML = `
      <h2>Preferencias</h2>
      <form class="form-grid" id="settingsForm">
        <div class="form-group">
          <label for="settingsTema">Tema</label>
          <select id="settingsTema" name="tema">
            <option value="claro">Claro</option>
            <option value="oscuro">Oscuro</option>
          </select>
        </div>
        <div class="form-group">
          <label for="settingsMoneda">Moneda</label>
          <input id="settingsMoneda" name="moneda" maxlength="5" value="${settings.moneda}">
        </div>
        <div class="form-group">
          <label for="settingsIVA">% IVA estimado</label>
          <input id="settingsIVA" name="ivaPct" type="number" min="0" max="100" step="0.1" value="${settings.ivaPct}">
        </div>
        <div class="form-group">
          <label for="settingsNombre">Nombre de perfil</label>
          <input id="settingsNombre" name="nombrePerfil" value="${settings.nombrePerfil}">
        </div>
        <div class="form-group">
          <label for="settingsEmail">Email</label>
          <input id="settingsEmail" name="email" value="${settings.email || ''}">
        </div>
        <div class="form-group">
          <button type="submit">Guardar cambios (s)</button>
        </div>
      </form>
    `;
    page.appendChild(formCard);

    const exportCard = document.createElement('div');
    exportCard.className = 'card';
    exportCard.innerHTML = `
      <h2>Importar y exportar</h2>
      <div class="flex">
        <button id="exportJsonBtn">Exportar JSON completo</button>
        <label class="outline-button" for="importJsonInput" role="button">Importar JSON</label>
        <input id="importJsonInput" type="file" accept="application/json" class="hidden">
        <button id="resetAppBtn" class="outline-button">Restablecer app</button>
      </div>
    `;
    page.appendChild(exportCard);

    const aboutCard = document.createElement('div');
    aboutCard.className = 'card';
    aboutCard.innerHTML = `
      <h2>Acerca de</h2>
      <p class="text-muted">Planner local para gestionar proyectos, inventario y finanzas sin conexión.</p>
      <button class="outline-button" id="aboutModalBtn">Ver detalles</button>
    `;
    page.appendChild(aboutCard);

    container.appendChild(page);

    const form = formCard.querySelector('#settingsForm');
    const temaSelect = form.querySelector('#settingsTema');
    temaSelect.value = settings.tema;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const formData = new FormData(form);
      const payload = Object.fromEntries(formData.entries());
      payload.ivaPct = Number(payload.ivaPct);
      AppState.updateSettings(payload);
      if (typeof Site !== 'undefined' && Site && typeof Site.init === 'function') {
        Site.init();
      } else {
        const shell = document.querySelector('.app-shell');
        if (shell) shell.dataset.theme = payload.tema;
      }
      AppUI.toast('Ajustes guardados', { type: 'success' });
    });

    form.addEventListener('keydown', (event) => {
      if (event.key === 's' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        form.requestSubmit();
      }
    });

    exportCard.querySelector('#exportJsonBtn').addEventListener('click', () => {
      const json = AppState.exportJSON();
      AppUtils.downloadFile('planner.json', json);
      AppUI.toast('JSON exportado', { type: 'success' });
    });

    const importInput = exportCard.querySelector('#importJsonInput');
    importInput.addEventListener('change', async (event) => {
      const [file] = event.target.files;
      if (!file) return;
      try {
        await AppState.importJSON(file);
        AppUI.toast('Datos importados correctamente', { type: 'success' });
        render();
      } catch (error) {
        AppUI.toast(error.message, { type: 'error' });
      } finally {
        importInput.value = '';
      }
    });

    exportCard.querySelector('#resetAppBtn').addEventListener('click', async () => {
      const confirmed = await AppUI.confirmDialog({
        title: 'Restablecer aplicación',
        message: '¿Seguro que quieres restablecer? Perderás todos los datos.',
        confirmText: 'Restablecer',
        destructive: true
      });
      if (confirmed) {
        AppState.resetDB();
        AppUI.toast('Datos restablecidos', { type: 'success' });
        render();
      }
    });

    aboutCard.querySelector('#aboutModalBtn').addEventListener('click', () => {
      const content = document.createElement('div');
      content.className = 'stack';
      content.innerHTML = `
        <p>Planner Local permite gestionar proyectos, inventario y finanzas sin conexión.</p>
        <p class="text-muted">Versión local · ${new Date().getFullYear()}</p>
      `;
      AppUI.createModal({
        title: 'Acerca de Planner Local',
        content,
        actions: [{ label: 'Cerrar', variant: 'outline', onClick: ({ close }) => close() }]
      });
    });
  };

  const init = () => {
    render();
    window.PageController = {
      quickAction: () => false,
      handleShortcut: () => {}
    };
  };

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => {
  SettingsPage.init();
});

window.SettingsPage = SettingsPage;
