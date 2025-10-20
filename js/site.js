/* global AppState, AppUI, AppUtils */
const Site = (() => {
  const actionRedirect = {
    'create-project': 'proyectos.html',
    'create-task': 'proyectos.html',
    'quick-income': 'finanzas.html',
    'quick-expense': 'finanzas.html',
    'create-item': 'inventario.html',
    'create-shipment': 'envios.html'
  };

  const getAppShell = () => document.querySelector('.app-shell');

  const applyTheme = () => {
    if (typeof AppState === 'undefined') return;
    try {
      const settings = AppState.getSettings();
      const shell = getAppShell();
      if (shell) {
        shell.dataset.theme = settings.tema || 'claro';
      }
    } catch (error) {
      console.warn('[Site] No se pudo aplicar el tema', error);
    }
  };

  const highlightNavigation = () => {
    const currentPage = document.body.dataset.page;
    document.querySelectorAll('.nav-link[data-nav]').forEach((link) => {
      if (link.dataset.nav === currentPage) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      } else {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
      }
    });
  };

  const showShortcutModal = () => {
    const content = document.createElement('div');
    content.className = 'list';
    content.innerHTML = `
      <div class="list-item"><strong>/</strong> · Foco en la búsqueda</div>
      <div class="list-item"><strong>n</strong> · Acción contextual</div>
      <div class="list-item"><strong>s</strong> · Guardar formulario activo</div>
      <div class="list-item"><strong>?</strong> · Mostrar ayuda</div>
    `;
    AppUI.createModal({
      title: 'Atajos de teclado',
      content,
      actions: [{ label: 'Cerrar', variant: 'outline', onClick: ({ close }) => close() }]
    });
  };

  const performGlobalSearch = (query) => {
    const term = query.trim();
    if (!term) {
      AppUI.toast('Introduce un término para buscar', { type: 'warning' });
      return;
    }
    const sanitized = AppUtils.sanitizeString(term);
    const results = [];

    AppState.getProjects().forEach((project) => {
      if (AppUtils.sanitizeString(project.nombre).includes(sanitized)) {
        results.push({ tipo: 'Proyecto', titulo: project.nombre, detalle: project.descripcion });
      }
      project.tareas.forEach((task) => {
        if (AppUtils.sanitizeString(task.titulo).includes(sanitized)) {
          results.push({ tipo: 'Tarea', titulo: task.titulo, detalle: project.nombre });
        }
      });
    });

    AppState.getInventory().forEach((item) => {
      if (
        AppUtils.sanitizeString(item.nombre).includes(sanitized) ||
        AppUtils.sanitizeString(item.sku).includes(sanitized)
      ) {
        results.push({ tipo: 'Inventario', titulo: item.nombre, detalle: item.sku });
      }
    });

    AppState.getShipments().forEach((shipment) => {
      if (
        AppUtils.sanitizeString(shipment.tracking || '').includes(sanitized) ||
        AppUtils.sanitizeString(shipment.destinatario?.nombre || '').includes(sanitized)
      ) {
        results.push({
          tipo: 'Envío',
          titulo: shipment.tracking || shipment.destinatario?.nombre || shipment.id,
          detalle: `${shipment.plataforma} · ${shipment.estado}`
        });
      }
    });

    if (!results.length) {
      AppUI.toast('Sin resultados', { type: 'info' });
      return;
    }

    const list = document.createElement('div');
    list.className = 'list';
    results.slice(0, 20).forEach((item) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `<strong>${item.tipo}:</strong> ${item.titulo}<span class="text-small text-muted">${item.detalle || ''}</span>`;
      list.appendChild(row);
    });

    AppUI.createModal({
      title: `Resultados para "${term}"`,
      content: list,
      actions: [{ label: 'Cerrar', variant: 'outline', onClick: ({ close }) => close() }]
    });
  };

  const handleQuickAction = (action) => {
    if (window.PageController && typeof window.PageController.quickAction === 'function') {
      const handled = window.PageController.quickAction(action);
      if (handled) return;
    }
    const target = actionRedirect[action];
    if (target) {
      window.location.href = target;
    } else {
      AppUI.toast('Acción no disponible en esta vista', { type: 'warning' });
    }
  };

  const bindEvents = () => {
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    if (sidebarToggle && sidebar) {
      sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
      });
    }

    document.querySelectorAll('.nav-link[data-nav]').forEach((link) => {
      link.addEventListener('click', (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        const href = link.getAttribute('href');
        if (href) window.location.href = href;
      });
    });

    document.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => handleQuickAction(button.dataset.action));
    });

    const search = document.getElementById('globalSearch');
    if (search) {
      search.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          performGlobalSearch(event.target.value);
        }
      });
    }

    const shortcutBtn = document.getElementById('shortcutHelpBtn');
    if (shortcutBtn) {
      shortcutBtn.addEventListener('click', () => showShortcutModal());
    }

    document.addEventListener('keydown', (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        if (event.key === 's' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          if (event.target.form && typeof event.target.form.requestSubmit === 'function') {
            event.target.form.requestSubmit();
          } else if (event.target.form) {
            event.target.form.submit();
          }
        }
        return;
      }

      if (event.key === '/') {
        event.preventDefault();
        if (search) search.focus();
      } else if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        handleQuickAction('create-project');
      } else if (event.key === '?') {
        event.preventDefault();
        showShortcutModal();
      } else if (window.PageController && typeof window.PageController.handleShortcut === 'function') {
        window.PageController.handleShortcut(event);
      }
    });
  };

  const init = () => {
    applyTheme();
    highlightNavigation();
    bindEvents();
  };

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => {
  Site.init();
});

window.Site = Site;
