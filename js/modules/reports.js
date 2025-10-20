/* global AppState, AppUtils, AppUI */
const ReportsModule = (() => {
  const colors = ['#3065f8', '#15a362', '#ffb020', '#e53e3e', '#7f9cff', '#33d9a0', '#ff6b6b'];

  const init = () => {};

  const render = (container) => {
    container.innerHTML = '';
    const page = document.createElement('section');
    page.className = 'page';
    const header = document.createElement('div');
    header.className = 'page-header';
    header.innerHTML = '<h1 class="page-title">Informes</h1>';
    page.appendChild(header);

    page.appendChild(renderTasksChart());
    page.appendChild(renderFinanceChart());
    page.appendChild(renderInventoryChart());

    container.appendChild(page);
  };

  const renderTasksChart = () => {
    const card = document.createElement('div');
    card.className = 'card chart-card';
    card.innerHTML = '<h2>Tareas por estado</h2><canvas height="240"></canvas><div class="list"></div>';
    const canvas = card.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const data = collectTasksData();
    drawPieChart(ctx, data.map((item) => item.total), data.map((item) => item.label));
    const list = card.querySelector('.list');
    data.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `<strong>${item.label}</strong> · ${item.total}`;
      list.appendChild(row);
    });
    const exportBtn = document.createElement('button');
    exportBtn.className = 'outline-button';
    exportBtn.textContent = 'Descargar CSV';
    exportBtn.addEventListener('click', () => {
      exportCSV('tareas.csv', [['Estado', 'Total'], ...data.map((item) => [item.label, item.total])]);
    });
    card.appendChild(exportBtn);
    return card;
  };

  const renderFinanceChart = () => {
    const card = document.createElement('div');
    card.className = 'card chart-card';
    card.innerHTML = '<h2>Ingresos vs gastos</h2><canvas height="240"></canvas><div class="list"></div>';
    const canvas = card.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const summary = AppState.getMonthlySummary(6);
    drawBarChart(
      ctx,
      summary.map((item) => item.label),
      summary.map((item) => item.ingresos),
      summary.map((item) => item.gastos)
    );
    const list = card.querySelector('.list');
    summary.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `
        <strong>${item.label}</strong>
        <div class="text-small text-muted">Ingresos: ${AppUtils.formatCurrency(item.ingresos)} · Gastos: ${AppUtils.formatCurrency(item.gastos)}</div>
      `;
      list.appendChild(row);
    });
    const exportBtn = document.createElement('button');
    exportBtn.className = 'outline-button';
    exportBtn.textContent = 'Descargar CSV';
    exportBtn.addEventListener('click', () => {
      exportCSV('finanzas.csv', [['Mes', 'Ingresos', 'Gastos'], ...summary.map((item) => [item.label, item.ingresos, item.gastos])]);
    });
    card.appendChild(exportBtn);
    return card;
  };

  const renderInventoryChart = () => {
    const card = document.createElement('div');
    card.className = 'card chart-card';
    card.innerHTML = '<h2>Rotación inventario (top 10 movimientos)</h2><canvas height="240"></canvas><div class="list"></div>';
    const canvas = card.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const data = collectInventoryData();
    drawHorizontalBarChart(ctx, data.map((item) => item.label), data.map((item) => item.total));
    const list = card.querySelector('.list');
    data.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `<strong>${item.label}</strong> · ${item.total} movimientos`;
      list.appendChild(row);
    });
    const exportBtn = document.createElement('button');
    exportBtn.className = 'outline-button';
    exportBtn.textContent = 'Descargar CSV';
    exportBtn.addEventListener('click', () => {
      exportCSV('inventario.csv', [['Artículo', 'Movimientos'], ...data.map((item) => [item.label, item.total])]);
    });
    card.appendChild(exportBtn);
    return card;
  };

  const collectTasksData = () => {
    const counters = {};
    const projects = AppState.getProjects();
    projects.forEach((project) => {
      project.tareas.forEach((task) => {
        counters[task.estado] = (counters[task.estado] || 0) + 1;
      });
    });
    return Object.entries(counters).map(([estado, total]) => ({
      label: estado.replace('_', ' '),
      total
    }));
  };

  const collectInventoryData = () => {
    const inventory = AppState.getInventory();
    const transactions = AppState.getTransactions();
    const counter = {};
    transactions.forEach((txn) => {
      if (txn.inventarioSku) {
        counter[txn.inventarioSku] = (counter[txn.inventarioSku] || 0) + 1;
      }
    });
    const mapped = Object.entries(counter).map(([sku, total]) => {
      const item = inventory.find((inv) => inv.sku === sku);
      return { label: item ? item.nombre : sku, total };
    });
    return mapped.sort((a, b) => b.total - a.total).slice(0, 10);
  };

  const drawPieChart = (ctx, values, labels) => {
    const total = values.reduce((acc, val) => acc + val, 0) || 1;
    let startAngle = 0;
    values.forEach((value, index) => {
      const slice = (value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(120, 120);
      ctx.fillStyle = colors[index % colors.length];
      ctx.arc(120, 120, 110, startAngle, startAngle + slice);
      ctx.closePath();
      ctx.fill();
      startAngle += slice;
    });
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#444';
    ctx.textAlign = 'center';
    labels.forEach((label, index) => {
      const angle = (values.slice(0, index).reduce((acc, val) => acc + val, 0) + values[index] / 2) / total * Math.PI * 2;
      const x = 120 + Math.cos(angle) * 70;
      const y = 120 + Math.sin(angle) * 70;
      ctx.fillText(label, x, y);
    });
  };

  const drawBarChart = (ctx, labels, ingresos, gastos) => {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    ctx.clearRect(0, 0, width, height);
    const padding = 40;
    const barWidth = (width - padding * 2) / labels.length / 2;
    const max = Math.max(...ingresos, ...gastos, 1);
    labels.forEach((label, index) => {
      const x = padding + index * barWidth * 2.4;
      const ingresoHeight = (ingresos[index] / max) * (height - padding * 2);
      const gastoHeight = (gastos[index] / max) * (height - padding * 2);
      ctx.fillStyle = colors[0];
      ctx.fillRect(x, height - padding - ingresoHeight, barWidth, ingresoHeight);
      ctx.fillStyle = colors[3];
      ctx.fillRect(x + barWidth + 6, height - padding - gastoHeight, barWidth, gastoHeight);
      ctx.fillStyle = '#555';
      ctx.font = '12px sans-serif';
      ctx.fillText(label, x + barWidth, height - padding + 16);
    });
  };

  const drawHorizontalBarChart = (ctx, labels, values) => {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    ctx.clearRect(0, 0, width, height);
    const padding = 40;
    const barHeight = (height - padding * 2) / labels.length - 6;
    const max = Math.max(...values, 1);
    labels.forEach((label, index) => {
      const y = padding + index * (barHeight + 6);
      const barWidth = (values[index] / max) * (width - padding * 2);
      ctx.fillStyle = colors[index % colors.length];
      ctx.fillRect(padding, y, barWidth, barHeight);
      ctx.fillStyle = '#fff';
      ctx.fillText(values[index], padding + barWidth - 20, y + barHeight / 2 + 4);
      ctx.fillStyle = '#444';
      ctx.fillText(label, padding, y - 4);
    });
  };

  const exportCSV = (filename, rows) => {
    const csv = AppUtils.csvSerialize(rows);
    AppUtils.downloadFile(filename, csv, 'text/csv');
    AppUI.toast('Informe exportado', { type: 'success' });
  };

  return {
    init,
    render
  };
})();

window.ReportsModule = ReportsModule;
