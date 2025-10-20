/* global AppState, AppUtils, AppUI */
const DashboardPage = (() => {
  const render = () => {
    const container = document.getElementById('content');
    if (!container) return;

    const kpis = AppState.getDashboardKPIs();
    container.innerHTML = '';

    const page = document.createElement('section');
    page.className = 'page';

    const header = document.createElement('div');
    header.className = 'page-header';
    const title = document.createElement('h1');
    title.className = 'page-title';
    title.textContent = 'Dashboard';
    header.appendChild(title);
    page.appendChild(header);

    const kpiCard = document.createElement('div');
    kpiCard.className = 'card';
    kpiCard.innerHTML = '<h2>Actividad</h2>';

    const kpiGrid = document.createElement('div');
    kpiGrid.className = 'kpi-grid';

    kpis.proyectosPorFase.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'card kpi';
      card.innerHTML = `
        <span class="kpi__label">Proyectos en ${item.fase}</span>
        <span class="kpi__value">${item.total}</span>
      `;
      kpiGrid.appendChild(card);
    });

    const tareasCard = document.createElement('div');
    tareasCard.className = 'card kpi';
    tareasCard.innerHTML = `
      <span class="kpi__label">Tareas pendientes hoy</span>
      <span class="kpi__value">${kpis.pendientesHoy}</span>
      <span class="kpi__label">Esta semana: ${kpis.pendientesSemana}</span>
    `;

    const balanceCard = document.createElement('div');
    balanceCard.className = 'card kpi';
    balanceCard.innerHTML = `
      <span class="kpi__label">Balance mensual</span>
      <span class="kpi__value">${AppUtils.formatCurrency(kpis.balanceMes)}</span>
      <span class="kpi__label">Beneficio acumulado: ${AppUtils.formatCurrency(kpis.beneficioAcumulado)}</span>
    `;

    kpiCard.appendChild(kpiGrid);
    kpiCard.appendChild(tareasCard);
    kpiCard.appendChild(balanceCard);
    page.appendChild(kpiCard);

    const lowerGrid = document.createElement('div');
    lowerGrid.className = 'grid-2';

    const hitosCard = document.createElement('div');
    hitosCard.className = 'card';
    hitosCard.innerHTML = '<h3>Próximos hitos</h3>';
    if (!kpis.proximosHitos.length) {
      const empty = document.createElement('p');
      empty.className = 'text-muted';
      empty.textContent = 'No hay hitos próximos.';
      hitosCard.appendChild(empty);
    } else {
      const list = document.createElement('ul');
      list.className = 'list';
      kpis.proximosHitos.forEach((hito) => {
        const item = document.createElement('li');
        item.className = 'list-item';
        item.innerHTML = `
          <strong>${hito.titulo}</strong>
          <span class="text-small text-muted">${AppUtils.formatDate(hito.fecha)} · ${hito.proyecto}</span>
          <span class="text-small">${hito.nota || ''}</span>
        `;
        list.appendChild(item);
      });
      hitosCard.appendChild(list);
    }
    lowerGrid.appendChild(hitosCard);

    const stockCard = document.createElement('div');
    stockCard.className = 'card';
    stockCard.innerHTML = '<h3>Stock bajo</h3>';
    if (!kpis.stockBajo.length) {
      const ok = document.createElement('p');
      ok.className = 'text-muted';
      ok.textContent = 'Todos los artículos con stock suficiente.';
      stockCard.appendChild(ok);
    } else {
      const list = document.createElement('div');
      list.className = 'list';
      kpis.stockBajo.forEach((item) => {
        const entry = document.createElement('div');
        entry.className = 'list-item';
        entry.innerHTML = `
          <div class="row-between">
            <span><strong>${item.nombre}</strong> · ${item.sku}</span>
            <span class="badge badge--danger">Stock ${item.stock}/${item.stockMin}</span>
          </div>
          <span class="text-small text-muted">Proveedor: ${item.proveedor || 'N/D'}</span>
        `;
        list.appendChild(entry);
      });
      stockCard.appendChild(list);
    }
    lowerGrid.appendChild(stockCard);

    page.appendChild(lowerGrid);

    const activityCard = document.createElement('div');
    activityCard.className = 'card';
    activityCard.innerHTML = '<h3>Últimas actividades</h3>';
    const log = AppState.getActivityLog().slice(0, 8);
    if (!log.length) {
      const empty = document.createElement('p');
      empty.className = 'text-muted';
      empty.textContent = 'Sin actividad reciente.';
      activityCard.appendChild(empty);
    } else {
      const activityList = document.createElement('div');
      activityList.className = 'list';
      log.forEach((entry) => {
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `
          <span><strong>${entry.tipo}</strong> · ${entry.mensaje}</span>
          <span class="text-small text-muted">${AppUtils.formatRelativeDate(entry.fecha)}</span>
        `;
        activityList.appendChild(item);
      });
      activityCard.appendChild(activityList);
    }

    page.appendChild(activityCard);
    container.appendChild(page);
  };

  const init = () => {
    render();
    window.PageController = {
      quickAction: () => false,
      handleShortcut: () => {}
    };
  };

  return {
    init,
    render
  };
})();

window.addEventListener('DOMContentLoaded', () => {
  DashboardPage.init();
});

window.DashboardPage = DashboardPage;
