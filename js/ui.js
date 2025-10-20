/* global AppUtils */
/**
 * Capa de utilidades UI reutilizables: modales, toasts, tablas y helpers.
 */
const AppUI = (() => {
  const modalRoot = () => document.getElementById('modalRoot');
  const toastRoot = () => document.getElementById('toastRoot');

  let lastActiveElement = null;

  const trapFocus = (container) => {
    const focusableSelectors =
      'a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const handleKeydown = (event) => {
      if (event.key !== 'Tab') return;
      const focusables = container.querySelectorAll(focusableSelectors);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    container.addEventListener('keydown', handleKeydown);
    return () => container.removeEventListener('keydown', handleKeydown);
  };

  const closeModal = (modalElement, onClose) => {
    if (!modalElement) return;
    modalElement.classList.remove('active');
    setTimeout(() => {
      modalElement.remove();
      if (typeof onClose === 'function') onClose();
      if (lastActiveElement) {
        lastActiveElement.focus({ preventScroll: true });
        lastActiveElement = null;
      }
    }, 140);
  };

  const createModal = ({
    id,
    title,
    content,
    size = 'md',
    closeOnBackdrop = true,
    actions = [],
    onClose
  }) => {
    const root = modalRoot();
    if (!root) throw new Error('No se encontró el contenedor de modales');

    root.classList.add('active');
    root.innerHTML = '';

    const overlay = document.createElement('div');
    overlay.className = 'modal';
    overlay.dataset.size = size;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    if (id) overlay.id = id;

    const titleEl = document.createElement('h2');
    titleEl.className = 'modal__title';
    titleEl.textContent = title || 'Modal';
    overlay.appendChild(titleEl);

    const body = document.createElement('div');
    body.className = 'modal__body';
    if (typeof content === 'string') {
      body.innerHTML = content;
    } else if (content instanceof Node) {
      body.appendChild(content);
    }
    overlay.appendChild(body);

    if (actions.length) {
      const footer = document.createElement('div');
      footer.className = 'modal__footer';
      actions.forEach((action) => {
        const btn = document.createElement('button');
        btn.type = action.type || 'button';
        btn.className = action.variant === 'outline' ? 'outline-button' : '';
        btn.textContent = action.label;
        btn.addEventListener('click', () => {
          if (typeof action.onClick === 'function') action.onClick({ close });
        });
        footer.appendChild(btn);
      });
      overlay.appendChild(footer);
    }

    const releaseTrap = trapFocus(overlay);

    const onBackdrop = (event) => {
      if (!closeOnBackdrop) return;
      if (event.target === root) {
        event.stopPropagation();
        close();
      }
    };

    root.appendChild(overlay);
    root.addEventListener('click', onBackdrop, { once: true });
    window.setTimeout(() => {
      const focusTarget = overlay.querySelector('button, [href], input, select, textarea, [tabindex]');
      (focusTarget || overlay).focus({ preventScroll: true });
    }, 30);

    const close = () => {
      releaseTrap();
      root.classList.remove('active');
      closeModal(overlay, onClose);
    };

    lastActiveElement = document.activeElement;

    overlay.dataset.modal = 'true';
    overlay.close = close;

    return { element: overlay, close };
  };

  const toast = (message, { type = 'info', duration = 4000 } = {}) => {
    const root = toastRoot();
    if (!root) throw new Error('No se encontró el contenedor de toasts');
    const toastEl = document.createElement('div');
    toastEl.className = `toast${type ? ` toast--${type}` : ''}`;
    toastEl.setAttribute('role', 'status');
    toastEl.textContent = message;
    root.appendChild(toastEl);
    const timer = window.setTimeout(() => {
      toastEl.classList.add('closing');
      window.setTimeout(() => toastEl.remove(), 180);
    }, duration);
    toastEl.addEventListener('click', () => {
      window.clearTimeout(timer);
      toastEl.remove();
    });
    return toastEl;
  };

  const confirmDialog = ({
    title = 'Confirmar',
    message = '¿Seguro?',
    confirmText = 'Aceptar',
    cancelText = 'Cancelar',
    destructive = false
  }) =>
    new Promise((resolve) => {
      const content = document.createElement('div');
      content.className = 'stack';
      const text = document.createElement('p');
      text.textContent = message;
      content.appendChild(text);
      const { close } = createModal({
        title,
        content,
        actions: [
          {
            label: cancelText,
            variant: 'outline',
            onClick: ({ close: closeModalFn }) => {
              closeModalFn();
              resolve(false);
            }
          },
          {
            label: confirmText,
            onClick: ({ close: closeModalFn }) => {
              closeModalFn();
              resolve(true);
            },
            type: 'button',
            variant: destructive ? 'danger' : undefined
          }
        ],
        onClose: () => resolve(false)
      });
      return close;
    });

  const renderPagination = (container, state, onChange) => {
    container.innerHTML = '';
    if (state.totalPages <= 1) return;
    const pagination = document.createElement('div');
    pagination.className = 'pagination';
    const prev = document.createElement('button');
    prev.textContent = 'Anterior';
    prev.disabled = state.page <= 1;
    prev.addEventListener('click', () => onChange(state.page - 1));
    const next = document.createElement('button');
    next.textContent = 'Siguiente';
    next.disabled = state.page >= state.totalPages;
    next.addEventListener('click', () => onChange(state.page + 1));
    const info = document.createElement('span');
    info.className = 'text-small';
    info.textContent = `Página ${state.page} de ${state.totalPages}`;

    pagination.append(prev, info, next);
    container.appendChild(pagination);
  };

  const renderTable = (container, data, columns, options = {}) => {
    const state = {
      sortKey: options.defaultSortKey || null,
      sortDir: options.defaultSortDir || 'asc',
      pageSize: options.pageSize || 10,
      page: options.page || 1
    };

    const wrapper = document.createElement('div');
    wrapper.className = 'table-wrapper';
    const tableContainer = document.createElement('div');
    tableContainer.className = 'table-container';
    const paginationContainer = document.createElement('div');
    wrapper.appendChild(tableContainer);
    wrapper.appendChild(paginationContainer);
    container.innerHTML = '';
    container.appendChild(wrapper);

    const applySort = (items) => {
      if (!state.sortKey) return items;
      return AppUtils.sortBy(items, (item) => item[state.sortKey], state.sortDir);
    };

    const render = () => {
      const sorted = applySort([...data]);
      const { items, page, totalPages, total } = AppUtils.paginate(sorted, state.page, state.pageSize);
      state.page = page;
      state.totalPages = totalPages;
      state.total = total;

      const table = document.createElement('table');
      table.setAttribute('role', 'grid');
      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');

      columns.forEach((column) => {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = column.label;
        if (column.width) th.style.width = column.width;
        if (column.sortable) {
          th.dataset.sortable = 'true';
          th.tabIndex = 0;
          th.setAttribute('role', 'button');
          th.setAttribute('aria-pressed', state.sortKey === column.key);
          if (state.sortKey === column.key) {
            th.textContent = `${column.label} ${state.sortDir === 'asc' ? '▲' : '▼'}`;
          }
          const toggleSort = () => {
            if (state.sortKey === column.key) {
              state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
            } else {
              state.sortKey = column.key;
              state.sortDir = 'asc';
            }
            state.page = 1;
            render();
            if (typeof options.onSort === 'function') {
              options.onSort({ key: state.sortKey, direction: state.sortDir });
            }
          };
          th.addEventListener('click', toggleSort);
          th.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              toggleSort();
            }
          });
        }
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      if (!items.length) {
        const emptyRow = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = columns.length;
        cell.textContent = options.emptyMessage || 'Sin datos para mostrar.';
        cell.className = 'text-muted';
        emptyRow.appendChild(cell);
        tbody.appendChild(emptyRow);
      } else {
        items.forEach((row) => {
          const tr = document.createElement('tr');
          tr.tabIndex = 0;
          tr.setAttribute('role', 'row');
          if (typeof options.onRowClick === 'function') {
            tr.addEventListener('click', () => options.onRowClick(row));
            tr.addEventListener('keydown', (event) => {
              if (event.key === 'Enter') options.onRowClick(row);
            });
          }
          columns.forEach((column) => {
            const td = document.createElement('td');
            td.setAttribute('role', 'gridcell');
            td.className = column.className || '';
            const value = row[column.key];
            if (column.formatter) {
              td.innerHTML = column.formatter(value, row);
            } else {
              td.textContent = value != null ? value : '';
            }
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
      }
      table.appendChild(tbody);
      tableContainer.innerHTML = '';
      tableContainer.appendChild(table);

      renderPagination(paginationContainer, state, (newPage) => {
        state.page = newPage;
        render();
      });

      if (typeof options.onRendered === 'function') {
        options.onRendered({ page: state.page, total: state.total });
      }
    };

    render();

    return {
      setData: (rows = []) => {
        data = Array.isArray(rows) ? rows : [];
        state.page = 1;
        render();
      },
      refresh: render,
      destroy: () => {
        container.innerHTML = '';
      },
      state
    };
  };

  const renderEmptyState = (container, { title, description, action }) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'empty-state';
    const titleEl = document.createElement('h3');
    titleEl.textContent = title || 'Sin resultados';
    const descEl = document.createElement('p');
    descEl.className = 'text-muted';
    descEl.textContent = description || '';
    wrapper.append(titleEl, descEl);
    if (action) {
      const btn = document.createElement('button');
      btn.textContent = action.label;
      btn.addEventListener('click', action.onClick);
      wrapper.appendChild(btn);
    }
    container.innerHTML = '';
    container.appendChild(wrapper);
    return wrapper;
  };

  return {
    createModal,
    toast,
    confirmDialog,
    renderTable,
    renderPagination,
    renderEmptyState
  };
})();

window.AppUI = AppUI;
