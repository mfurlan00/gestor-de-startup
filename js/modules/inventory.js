/* global AppState, AppUI, AppUtils */
const InventoryModule = (() => {
  const state = {
    search: '',
    category: 'todas',
    lowStockOnly: false
  };

  let containerRef = null;
  let tableInstance = null;

  const init = () => {};

  const getFilteredInventory = () => {
    const items = AppState.getInventory();
    const text = AppUtils.sanitizeString(state.search);
    return items.filter((item) => {
      if (text) {
        const match =
          AppUtils.sanitizeString(item.nombre).includes(text) ||
          AppUtils.sanitizeString(item.sku).includes(text) ||
          AppUtils.sanitizeString(item.proveedor || '').includes(text);
        if (!match) return false;
      }
      if (state.category !== 'todas' && item.categoria !== state.category) return false;
      if (state.lowStockOnly && item.stock > item.stockMin) return false;
      return true;
    });
  };

  const render = (container) => {
    containerRef = container;
    renderList();
  };

  const renderList = () => {
    const container = containerRef;
    container.innerHTML = '';
    const page = document.createElement('section');
    page.className = 'page';

    const header = document.createElement('div');
    header.className = 'page-header';
    header.innerHTML = `
      <h1 class="page-title">Inventario</h1>
      <div class="actions-group">
        <button id="newItemBtn">Nuevo artículo</button>
        <button class="outline-button" id="exportInventoryBtn">Exportar CSV</button>
        <label for="importInventoryInput" class="outline-button" role="button">Importar CSV</label>
        <input id="importInventoryInput" type="file" accept=".csv,text/csv" class="hidden">
      </div>
    `;
    page.appendChild(header);

    const filters = document.createElement('div');
    filters.className = 'card filter-bar';
    const categories = [
      'todas',
      ...new Set(AppState.getInventory().map((item) => item.categoria).filter(Boolean))
    ];
    filters.innerHTML = `
      <input type="search" id="inventorySearch" placeholder="Buscar por nombre, SKU o proveedor">
      <select id="inventoryCategory">
        ${categories.map((cat) => `<option value="${cat}">${cat === 'todas' ? 'Todas las categorías' : cat}</option>`).join('')}
      </select>
      <label class="text-small"><input type="checkbox" id="inventoryLowStock"> Solo stock bajo</label>
    `;
    page.appendChild(filters);

    const tableContainer = document.createElement('div');
    page.appendChild(tableContainer);
    container.appendChild(page);

    const updateFilters = () => {
      state.search = document.getElementById('inventorySearch').value;
      state.category = document.getElementById('inventoryCategory').value;
      state.lowStockOnly = document.getElementById('inventoryLowStock').checked;
      if (tableInstance && typeof tableInstance.setData === 'function') {
        tableInstance.setData(getFilteredInventory());
      }
    };

    filters.querySelector('#inventorySearch').addEventListener('keyup', AppUtils.debounce(updateFilters, 200));
    filters.querySelector('#inventoryCategory').addEventListener('change', updateFilters);
    filters.querySelector('#inventoryLowStock').addEventListener('change', updateFilters);

    tableInstance = AppUI.renderTable(
      tableContainer,
      getFilteredInventory(),
      [
        { key: 'nombre', label: 'Nombre', sortable: true },
        { key: 'sku', label: 'SKU', sortable: true },
        { key: 'categoria', label: 'Categoría', sortable: true },
        { key: 'stock', label: 'Stock', sortable: true },
        { key: 'stockMin', label: 'Stock mín', sortable: true },
        {
          key: 'precioCompra',
          label: 'P. Compra',
          formatter: (value) => AppUtils.formatCurrency(value)
        },
        {
          key: 'precioVenta',
          label: 'P. Venta',
          formatter: (value) => AppUtils.formatCurrency(value)
        },
        {
          key: 'margen',
          label: 'Margen unitario',
          formatter: (_, row) => AppUtils.formatCurrency(row.precioVenta - row.precioCompra)
        },
        {
          key: 'valorStock',
          label: 'Valor stock',
          formatter: (_, row) => AppUtils.formatCurrency(row.stock * row.precioCompra)
        },
        { key: 'proveedor', label: 'Proveedor' },
        {
          key: 'acciones',
          label: 'Acciones',
          formatter: (_, row) =>
            `<div class="flex">
              <button class="outline-button" data-item-action="edit" data-item-id="${row.id}">Editar</button>
              <button class="outline-button" data-item-action="adjust" data-item-id="${row.id}">Ajustar stock</button>
              <button class="outline-button" data-item-action="delete" data-item-id="${row.id}">Eliminar</button>
            </div>`
        }
      ],
      { pageSize: 10 }
    );

    tableContainer.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-item-action]');
      if (!btn) return;
      const itemId = btn.dataset.itemId;
      if (btn.dataset.itemAction === 'edit') {
        const item = AppState.getInventory().find((entry) => entry.id === itemId);
        openItemForm(item);
      } else if (btn.dataset.itemAction === 'adjust') {
        const item = AppState.getInventory().find((entry) => entry.id === itemId);
        openAdjustStockModal(item);
      } else if (btn.dataset.itemAction === 'delete') {
        AppState.deleteItem(itemId);
        AppUI.toast('Artículo eliminado', { type: 'success' });
        renderList();
      }
    });

    document.getElementById('newItemBtn').addEventListener('click', () => openItemForm());
    document.getElementById('exportInventoryBtn').addEventListener('click', exportInventoryCSV);
    document.getElementById('importInventoryInput').addEventListener('change', importInventoryCSV);
  };

  const openItemForm = (item = null) => {
    const isEdit = Boolean(item);
    const form = document.createElement('form');
    form.className = 'form-grid';
    const itemData = item || {};
    form.innerHTML = `
      <div class="form-group">
        <label for="itemName">Nombre</label>
        <input id="itemName" name="nombre" required value="${itemData.nombre || ''}">
      </div>
      <div class="form-group">
        <label for="itemCategory">Categoría</label>
        <input id="itemCategory" name="categoria" value="${itemData.categoria || ''}">
      </div>
      <div class="form-group">
        <label for="itemSku">SKU</label>
        <input id="itemSku" name="sku" required value="${itemData.sku || ''}">
      </div>
      <div class="form-group">
        <label for="itemStock">Stock</label>
        <input type='number' id="itemStock" name="stock" min="0" value="${(typeof itemData.stock === 'number' ? itemData.stock : 0)}">
      </div>
      <div class="form-group">
        <label for="itemStockMin">Stock mínimo</label>
        <input type='number' id="itemStockMin" name="stockMin" min="0" value="${(typeof itemData.stockMin === 'number' ? itemData.stockMin : 0)}">
      </div>
      <div class="form-group">
        <label for="itemBuy">Precio compra</label>
        <input type='number' id="itemBuy" name="precioCompra" min="0" step="0.01" value="${(typeof itemData.precioCompra === 'number' ? itemData.precioCompra : 0)}">
      </div>
      <div class="form-group">
        <label for="itemSell">Precio venta</label>
        <input type='number' id="itemSell" name="precioVenta" min="0" step="0.01" value="${(typeof itemData.precioVenta === 'number' ? itemData.precioVenta : 0)}">
      </div>
      <div class="form-group">
        <label for="itemVendor">Proveedor</label>
        <input id="itemVendor" name="proveedor" value="${itemData.proveedor || ''}">
      </div>
      <div class="form-group">
        <label for="itemNotes">Notas</label>
        <textarea id="itemNotes" name="notas" rows="3">${itemData.notas || ''}</textarea>
      </div>
    `;
    const { close } = AppUI.createModal({
      title: isEdit ? 'Editar artículo' : 'Nuevo artículo',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Guardar',
          onClick: () => {
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());
            payload.stock = Number(payload.stock);
            payload.stockMin = Number(payload.stockMin);
            payload.precioCompra = Number(payload.precioCompra);
            payload.precioVenta = Number(payload.precioVenta);
            if (isEdit) {
              AppState.updateItem(item.id, payload);
              AppUI.toast('Artículo actualizado', { type: 'success' });
            } else {
              AppState.addItem(payload);
              AppUI.toast('Artículo creado', { type: 'success' });
            }
            renderList();
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  const openAdjustStockModal = (item) => {
    const form = document.createElement('form');
    form.className = 'form-grid';
    const itemData = item || {};
    form.innerHTML = `
      <p>Stock actual: <strong>${item.stock}</strong></p>
      <div class="form-group">
        <label for="stockDelta">Cantidad (+/-)</label>
        <input id="stockDelta" name="delta" type='number' step="1" value="1">
      </div>
      <div class="form-group">
        <label><input type="checkbox" id="createTransaction"> Registrar transacción</label>
      </div>
      <div id="transactionFields" class="form-grid hidden">
        <div class="form-group">
          <label for="transactionType">Tipo</label>
          <select id="transactionType">
            <option value="ingreso">Ingreso</option>
            <option value="gasto">Gasto</option>
          </select>
        </div>
        <div class="form-group">
          <label for="transactionConcepto">Concepto</label>
          <input id="transactionConcepto" value="Ajuste stock ${item.nombre}">
        </div>
        <div class="form-group">
          <label for="transactionImporte">Importe</label>
          <input type='number' id="transactionImporte" step="0.01" value="${item.precioCompra}">
        </div>
      </div>
    `;
    const transactionFields = form.querySelector('#transactionFields');
    form.querySelector('#createTransaction').addEventListener('change', (event) => {
      transactionFields.classList.toggle('hidden', !event.target.checked);
    });

    const { close } = AppUI.createModal({
      title: `Ajustar stock · ${item.nombre}`,
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Aplicar',
          onClick: () => {
            const delta = Number(form.querySelector('#stockDelta').value);
            const registerTxn = form.querySelector('#createTransaction').checked;
            const options = registerTxn
              ? {
                  transaction: {
                    tipo: form.querySelector('#transactionType').value,
                    concepto: form.querySelector('#transactionConcepto').value,
                    importe: Number(form.querySelector('#transactionImporte').value),
                    inventarioSku: item.sku
                  }
                }
              : {};
            AppState.adjustStock(item.sku, delta, options);
            AppUI.toast('Stock ajustado', { type: 'success' });
            renderList();
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  const exportInventoryCSV = () => {
    const rows = [['Nombre', 'SKU', 'Categoría', 'Stock', 'PrecioCompra', 'PrecioVenta']];
    AppState.getInventory().forEach((item) => {
      rows.push([
        item.nombre,
        item.sku,
        item.categoria,
        item.stock,
        item.precioCompra,
        item.precioVenta
      ]);
    });
    const csv = AppUtils.csvSerialize(rows);
    AppUtils.downloadFile('inventario.csv', csv, 'text/csv');
    AppUI.toast('Inventario exportado', { type: 'success' });
  };

  const importInventoryCSV = async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      const text = await AppUtils.readFileAsText(file);
      const rows = AppUtils.csvParse(text);
      const [, ...dataRows] = rows;
      dataRows.forEach((row) => {
        const [nombre, sku, categoria, stock, precioCompra, precioVenta] = row;
        if (!nombre) return;
        AppState.addItem({
          nombre,
          sku: sku || undefined,
          categoria: categoria || '',
          stock: Number(stock) || 0,
          stockMin: 0,
          precioCompra: Number(precioCompra) || 0,
          precioVenta: Number(precioVenta) || 0,
          proveedor: '',
          notas: ''
        });
      });
      AppUI.toast('CSV importado', { type: 'success' });
      renderList();
    } catch (error) {
      console.error(error);
      AppUI.toast('No se pudo importar el CSV', { type: 'error' });
    } finally {
      event.target.value = '';
    }
  };

  const openNewItemModal = () => openItemForm();

  return {
    init,
    render,
    openNewItemModal
  };
})();

window.InventoryModule = InventoryModule;
