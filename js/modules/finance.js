/* global AppState, AppUtils, AppUI */
const FinanceModule = (() => {
  const categories = ['Ventas', 'COGS', 'Envíos', 'Embalaje', 'Publicidad', 'Comisiones', 'Otros'];
  const methods = ['efectivo', 'transferencia', 'plataforma'];

  const state = {
    activeTab: 'libro',
    filters: {
      tipo: 'todos',
      categoria: 'todas',
      proyecto: 'todos',
      desde: '',
      hasta: ''
    }
  };

  let containerRef = null;

  const init = () => {};

  const render = (container) => {
    containerRef = container;
    renderPage();
  };

  const renderPage = () => {
    const container = containerRef;
    container.innerHTML = '';
    const page = document.createElement('section');
    page.className = 'page';

    const header = document.createElement('div');
    header.className = 'page-header';
    header.innerHTML = `
      <h1 class="page-title">Finanzas</h1>
      <div class="actions-group">
        <button id="newIncomeBtn">Registro ingreso</button>
        <button id="newExpenseBtn" class="outline-button">Registro gasto</button>
        <button id="exportTransactionsBtn" class="outline-button">Exportar CSV</button>
      </div>
    `;
    page.appendChild(header);

    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    tabs.innerHTML = `
      <div class="tablist" role="tablist">
        <button class="tab" data-tab="libro" role="tab">Libro mayor</button>
        <button class="tab" data-tab="resumen" role="tab">Resumen mensual</button>
        <button class="tab" data-tab="flujo" role="tab">Flujo de caja</button>
        <button class="tab" data-tab="presupuestos" role="tab">Presupuestos</button>
      </div>
      <div class="card" id="financeTabContent"></div>
    `;
    page.appendChild(tabs);
    container.appendChild(page);

    const updateTabs = () => {
      tabs.querySelectorAll('.tab').forEach((btn) => {
        btn.setAttribute('aria-selected', btn.dataset.tab === state.activeTab ? 'true' : 'false');
      });
      const tabContent = document.getElementById('financeTabContent');
      tabContent.innerHTML = '';
      if (state.activeTab === 'libro') renderLedger(tabContent);
      if (state.activeTab === 'resumen') renderSummary(tabContent);
      if (state.activeTab === 'flujo') renderCashflow(tabContent);
      if (state.activeTab === 'presupuestos') renderBudgets(tabContent);
    };
    updateTabs();

    tabs.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        updateTabs();
      });
    });

    header.querySelector('#newIncomeBtn').addEventListener('click', () => openTransactionForm('ingreso'));
    header.querySelector('#newExpenseBtn').addEventListener('click', () => openTransactionForm('gasto'));
    header.querySelector('#exportTransactionsBtn').addEventListener('click', exportTransactionsCSV);
  };

  const renderLedger = (container) => {
    const filters = document.createElement('div');
    filters.className = 'card filter-bar';
    const projects = [
      'todos',
      ...AppState.getProjects()
        .map((project) => project.id)
    ];
    filters.innerHTML = `
      <select id="ledgerType">
        <option value="todos">Todos los tipos</option>
        <option value="ingreso">Ingresos</option>
        <option value="gasto">Gastos</option>
      </select>
      <select id="ledgerCategory">
        <option value="todas">Todas las categorías</option>
        ${categories.map((category) => `<option value="${category}">${category}</option>`).join('')}
      </select>
      <select id="ledgerProject">
        ${projects
          .map((id) => {
            if (id === 'todos') return '<option value="todos">Todos los proyectos</option>';
            const project = AppState.getProjects().find((p) => p.id === id);
            return `<option value="${id}">${project ? project.nombre : 'Proyecto'}</option>`;
          })
          .join('')}
      </select>
      <input type="date" id="ledgerFrom">
      <input type="date" id="ledgerTo">
    `;
    container.appendChild(filters);

    const tableContainer = document.createElement('div');
    container.appendChild(tableContainer);

    const applyFilters = () => {
      const transactions = AppState.getTransactions();
      const { tipo, categoria, proyecto, desde, hasta } = state.filters;
      return transactions.filter((txn) => {
        if (tipo !== 'todos' && txn.tipo !== tipo) return false;
        if (categoria !== 'todas' && txn.categoria !== categoria) return false;
        if (proyecto !== 'todos' && txn.proyectoId !== proyecto) return false;
        if (desde && txn.fecha < desde) return false;
        if (hasta && txn.fecha > hasta) return false;
        return true;
      });
    };

    const renderTable = () => {
      tableContainer.innerHTML = '';
      const data = applyFilters();
      AppUI.renderTable(
        tableContainer,
        data,
        [
          { key: 'fecha', label: 'Fecha', sortable: true, formatter: (value) => AppUtils.formatDate(value) },
          { key: 'tipo', label: 'Tipo', sortable: true },
          { key: 'categoria', label: 'Categoría', sortable: true },
          { key: 'concepto', label: 'Concepto' },
          {
            key: 'importe',
            label: 'Importe',
            formatter: (_, row) => {
              const sign = row.tipo === 'ingreso' ? 1 : -1;
              return AppUtils.formatCurrency(sign * row.importe);
            }
          },
          { key: 'metodo', label: 'Método' },
          {
            key: 'acciones',
            label: 'Acciones',
            formatter: (_, row) =>
              `<div class="flex">
                <button class="outline-button" data-ledger-action="edit" data-ledger-id="${row.id}">Editar</button>
                <button class="outline-button" data-ledger-action="delete" data-ledger-id="${row.id}">Eliminar</button>
              </div>`
          }
        ],
        { pageSize: 10 }
      );
    };
    renderTable();

    if (!tableContainer.dataset.listenersAttached) {
      tableContainer.dataset.listenersAttached = 'true';
      tableContainer.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-ledger-action]');
        if (!btn) return;
        const txn = AppState.getTransactions().find((entry) => entry.id === btn.dataset.ledgerId);
        if (!txn) return;
        if (btn.dataset.ledgerAction === 'edit') {
          openTransactionForm(txn.tipo, txn);
        } else if (btn.dataset.ledgerAction === 'delete') {
          AppState.deleteTransaction(txn.id);
          AppUI.toast('Movimiento eliminado', { type: 'success' });
          renderPage();
        }
      });
    }

    const updateFilters = () => {
      state.filters.tipo = filters.querySelector('#ledgerType').value;
      state.filters.categoria = filters.querySelector('#ledgerCategory').value;
      state.filters.proyecto = filters.querySelector('#ledgerProject').value;
      state.filters.desde = filters.querySelector('#ledgerFrom').value;
      state.filters.hasta = filters.querySelector('#ledgerTo').value;
      renderTable();
    };

    filters.querySelectorAll('select, input[type="date"]').forEach((element) => {
      element.addEventListener('change', updateFilters);
    });
  };

  const renderSummary = (container) => {
    const settings = AppState.getSettings();
    const summary = AppState.getMonthlySummary(6);
    const wrapper = document.createElement('div');
    wrapper.className = 'grid-2';
    container.appendChild(wrapper);

    const table = document.createElement('div');
    table.className = 'card';
    table.innerHTML = '<h3>Ingresos vs gastos (últimos 6 meses)</h3>';
    const rows = document.createElement('div');
    rows.className = 'list';
    summary.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `
        <div class="row-between">
          <strong>${item.label}</strong>
          <span>${AppUtils.formatCurrency(item.beneficio, settings.moneda)}</span>
        </div>
        <div class="flex text-small text-muted">
          <span>Ingresos: ${AppUtils.formatCurrency(item.ingresos, settings.moneda)}</span>
          <span> · Gastos: ${AppUtils.formatCurrency(item.gastos, settings.moneda)}</span>
        </div>
      `;
      rows.appendChild(row);
    });
    table.appendChild(rows);
    wrapper.appendChild(table);

    const ivaCard = document.createElement('div');
    ivaCard.className = 'card';
    ivaCard.innerHTML = `
      <h3>IVA estimado (${settings.ivaPct}%)</h3>
      <p class="text-muted">Basado en los ingresos del último mes.</p>
      <p><strong>${AppUtils.formatCurrency((summary.length ? summary[summary.length - 1].ingresos : 0) * (settings.ivaPct / 100), settings.moneda)}</strong></p>
    `;
    wrapper.appendChild(ivaCard);

    const categoriesCard = document.createElement('div');
    categoriesCard.className = 'card';
    categoriesCard.innerHTML = '<h3>Distribución por categoría</h3>';
    const categoriesList = document.createElement('div');
    categoriesList.className = 'list';
    AppState.getCategorySummary().forEach((cat) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `
        <div class="row-between">
          <strong>${cat.categoria}</strong>
          <span>${AppUtils.formatCurrency(cat.ingresos - cat.gastos, settings.moneda)}</span>
        </div>
        <div class="flex text-small text-muted">
          <span>Ingresos: ${AppUtils.formatCurrency(cat.ingresos, settings.moneda)}</span>
          <span> · Gastos: ${AppUtils.formatCurrency(cat.gastos, settings.moneda)}</span>
        </div>
      `;
      categoriesList.appendChild(item);
    });
    categoriesCard.appendChild(categoriesList);
    container.appendChild(categoriesCard);
  };

  const renderCashflow = (container) => {
    const series = AppState.getCashflowSeries();
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = '<h3>Flujo de caja acumulado</h3>';
    const list = document.createElement('div');
    list.className = 'list';
    series.forEach((entry) => {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `
        <div class="row-between">
          <strong>${AppUtils.formatDate(entry.fecha)}</strong>
          <span>${AppUtils.formatCurrency(entry.balance)}</span>
        </div>
        <div class="text-small text-muted">${entry.concepto} · ${entry.tipo}</div>
      `;
      list.appendChild(item);
    });
    card.appendChild(list);
    container.appendChild(card);
  };

  const renderBudgets = (container) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="row-between">
        <h3>Presupuestos</h3>
        <button id="addBudgetBtn">Nuevo presupuesto</button>
      </div>
      <div class="list" id="budgetList"></div>
    `;
    container.appendChild(card);

    const list = card.querySelector('#budgetList');
    const budgets = AppState.getBudgets();
    if (!budgets.length) {
      AppUI.renderEmptyState(list, {
        title: 'Sin presupuestos definidos',
        description: 'Añade un presupuesto para controlar tus gastos.'
      });
      return;
    }
    budgets.forEach((budget) => {
      const transactions = AppState.getTransactions().filter((txn) => {
        if (budget.categoria && txn.categoria !== budget.categoria) return false;
        return txn.tipo === 'gasto';
      });
      const gastado = AppUtils.sumBy(transactions, (txn) => txn.importe);
      const restante = budget.limite - gastado;
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `
        <div class="row-between">
          <div>
            <strong>${budget.nombre}</strong>
            <div class="text-small text-muted">${budget.periodo} · ${budget.categoria || 'General'}</div>
          </div>
          <div class="text-right">
            <div>${AppUtils.formatCurrency(gastado)} / ${AppUtils.formatCurrency(budget.limite)}</div>
            <div class="text-small ${restante < 0 ? 'text-muted badge badge--danger' : ''}">${restante < 0 ? 'Presupuesto excedido' : `Restante: ${AppUtils.formatCurrency(restante)}`}</div>
          </div>
        </div>
        <div class="flex">
          <button class="outline-button" data-budget-action="edit" data-budget-id="${budget.id}">Editar</button>
          <button class="outline-button" data-budget-action="delete" data-budget-id="${budget.id}">Eliminar</button>
        </div>
      `;
      list.appendChild(item);
    });

    card.querySelector('#addBudgetBtn').addEventListener('click', () => openBudgetForm());
    list.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-budget-action]');
      if (!btn) return;
      const budgetId = btn.dataset.budgetId;
      const budget = AppState.getBudgets().find((entry) => entry.id === budgetId);
      if (!budget) return;
      if (btn.dataset.budgetAction === 'edit') {
        openBudgetForm(budget);
      } else if (btn.dataset.budgetAction === 'delete') {
        AppState.deleteBudget(budgetId);
        AppUI.toast('Presupuesto eliminado', { type: 'success' });
        renderPage();
      }
    });
  };

  const openTransactionForm = (tipo = 'gasto', transaction = null) => {
    const isEdit = Boolean(transaction);
    const transactionData = transaction || {};
    const form = document.createElement('form');
    form.className = 'form-grid';
    const projects = AppState.getProjects();
    form.innerHTML = `
      <div class="form-group">
        <label for="txnTipo">Tipo</label>
        <select id="txnTipo" name="tipo">
          <option value="ingreso" ${tipo === 'ingreso' ? 'selected' : ''}>Ingreso</option>
          <option value="gasto" ${tipo === 'gasto' ? 'selected' : ''}>Gasto</option>
        </select>
      </div>
      <div class="form-group">
        <label for="txnCategoria">Categoría</label>
        <select id="txnCategoria" name="categoria">
          ${categories
            .map(
              (category) =>
                `<option value="${category}" ${transactionData.categoria === category ? 'selected' : ''}>${category}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="txnConcepto">Concepto</label>
        <input id="txnConcepto" name="concepto" required value="${transactionData.concepto || ''}">
      </div>
      <div class="form-group">
        <label for="txnFecha">Fecha</label>
        <input id="txnFecha" type="date" name="fecha" value="${transactionData.fecha || AppUtils.toISODate(new Date())}">
      </div>
      <div class="form-group">
        <label for="txnImporte">Importe</label>
        <input id="txnImporte" type="number" step="0.01" name="importe" value="${(typeof transactionData.importe === 'number' ? transactionData.importe : 0)}">
      </div>
      <div class="form-group">
        <label for="txnProyecto">Proyecto</label>
        <select id="txnProyecto" name="proyectoId">
          <option value="">Sin proyecto</option>
          ${projects
            .map(
              (project) =>
                `<option value="${project.id}" ${transactionData.proyectoId === project.id ? 'selected' : ''}>${project.nombre}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="txnMetodo">Método</label>
        <select id="txnMetodo" name="metodo">
          ${methods
            .map(
              (method) =>
                `<option value="${method}" ${transactionData.metodo === method ? 'selected' : ''}>${method}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="txnNota">Nota</label>
        <textarea id="txnNota" name="nota" rows="3">${transactionData.nota || ''}</textarea>
      </div>
    `;
    const { close } = AppUI.createModal({
      title: isEdit ? 'Editar movimiento' : 'Nuevo movimiento',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Guardar',
          onClick: () => {
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());
            payload.importe = Number(payload.importe);
            payload.proyectoId = payload.proyectoId || undefined;
            if (isEdit) {
              AppState.updateTransaction(transaction.id, payload);
            } else {
              AppState.addTransaction(payload);
            }
            AppUI.toast('Movimiento guardado', { type: 'success' });
            renderPage();
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  const openBudgetForm = (budget = null) => {
    const isEdit = Boolean(budget);
    const budgetData = budget || {};
    const form = document.createElement('form');
    form.className = 'form-grid';
    form.innerHTML = `
      <div class="form-group">
        <label for="budgetName">Nombre</label>
        <input id="budgetName" name="nombre" required value="${budgetData.nombre || ''}">
      </div>
      <div class="form-group">
        <label for="budgetPeriod">Periodo</label>
        <select id="budgetPeriod" name="periodo">
          <option value="mensual" ${budgetData.periodo === 'mensual' ? 'selected' : ''}>Mensual</option>
          <option value="trimestral" ${budgetData.periodo === 'trimestral' ? 'selected' : ''}>Trimestral</option>
          <option value="anual" ${budgetData.periodo === 'anual' ? 'selected' : ''}>Anual</option>
        </select>
      </div>
      <div class="form-group">
        <label for="budgetLimit">Límite</label>
        <input id="budgetLimit" type="number" step="0.01" name="limite" value="${(typeof budgetData.limite === 'number' ? budgetData.limite : 0)}">
      </div>
      <div class="form-group">
        <label for="budgetCategory">Categoría</label>
        <select id="budgetCategory" name="categoria">
          <option value="">General</option>
          ${categories
            .map(
              (category) =>
                `<option value="${category}" ${budgetData.categoria === category ? 'selected' : ''}>${category}</option>`
            )
            .join('')}
        </select>
      </div>
    `;
    const { close } = AppUI.createModal({
      title: isEdit ? 'Editar presupuesto' : 'Nuevo presupuesto',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Guardar',
          onClick: () => {
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());
            payload.limite = Number(payload.limite);
            payload.categoria = payload.categoria || undefined;
            if (isEdit) {
              AppState.updateBudget(budget.id, payload);
            } else {
              AppState.addBudget(payload);
            }
            AppUI.toast('Presupuesto guardado', { type: 'success' });
            renderPage();
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  const exportTransactionsCSV = () => {
    const rows = [['Fecha', 'Tipo', 'Categoría', 'Concepto', 'Importe', 'Método', 'Proyecto']];
    AppState.getTransactions().forEach((txn) => {
      rows.push([
        txn.fecha,
        txn.tipo,
        txn.categoria,
        txn.concepto,
        txn.importe,
        txn.metodo,
        txn.proyectoId || ''
      ]);
    });
    const csv = AppUtils.csvSerialize(rows);
    AppUtils.downloadFile('transacciones.csv', csv, 'text/csv');
    AppUI.toast('Transacciones exportadas', { type: 'success' });
  };

  const openQuickTransaction = (tipo) => openTransactionForm(tipo);

  return {
    init,
    render,
    openQuickTransaction
  };
})();

window.FinanceModule = FinanceModule;
