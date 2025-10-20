/* global AppState, AppUI, AppUtils */
const ShippingModule = (() => {
  const STATES = [
    { value: 'pendiente', label: 'Pendiente', badge: 'ship-badge--pendiente', order: 1 },
    { value: 'preparado', label: 'Preparado', badge: 'ship-badge--preparado', order: 2 },
    { value: 'en tránsito', label: 'En tránsito', badge: 'ship-badge--en-transito', order: 3 },
    { value: 'incidencia', label: 'Incidencia', badge: 'ship-badge--incidencia', order: 4 },
    { value: 'entregado', label: 'Entregado', badge: 'ship-badge--entregado', order: 5 },
    { value: 'devuelto', label: 'Devuelto', badge: 'ship-badge--devuelto', order: 6 }
  ];

  const PLATFORMS = ['Vinted', 'Wallapop', 'Milanuncios', 'Venta directa'];
  const CARRIERS = ['Correos', 'Correos Express', 'MRW', 'SEUR', 'GLS', 'Otro'];

  const INITIAL_FILTERS = {
    texto: '',
    estado: 'todos',
    plataforma: 'todas',
    transportista: 'todos',
    desde: '',
    hasta: ''
  };

  const state = {
    filters: { ...INITIAL_FILTERS },
    selection: new Set(),
    container: null,
    tableInstance: null,
    detailContainer: null,
    shipmentsCache: []
  };

  const getStateMeta = (value) => STATES.find((item) => item.value === value) || STATES[0];

  const formatMoney = (value) => AppUtils.formatCurrency(value || 0, 'EUR', 'es-ES');

  const loadShipments = () => {
    state.shipmentsCache = AppState.getShipments();
  };

  const filterShipments = () => {
    const { texto, estado, plataforma, transportista, desde, hasta } = state.filters;
    const search = AppUtils.sanitizeString(texto);
    return state.shipmentsCache.filter((shipment) => {
      if (estado !== 'todos' && shipment.estado !== estado) return false;
      if (plataforma !== 'todas' && shipment.plataforma !== plataforma) return false;
      if (transportista !== 'todos' && shipment.transportista !== transportista) return false;
      if (desde && shipment.creadoEn < `${desde}T00:00:00`) return false;
      if (hasta && shipment.creadoEn > `${hasta}T23:59:59`) return false;
      if (search) {
        const match =
          AppUtils.sanitizeString(shipment.tracking || '').includes(search) ||
          AppUtils.sanitizeString(shipment.destinatario?.nombre || '').includes(search) ||
          AppUtils.sanitizeString(shipment.destinatario?.direccion || '').includes(search) ||
          shipment.items.some(
            (item) =>
              AppUtils.sanitizeString(item.sku).includes(search) ||
              AppUtils.sanitizeString(item.nombre || '').includes(search)
          );
        if (!match) return false;
      }
      return true;
    });
  };

  const getUnitsTotal = (shipment) =>
    shipment.items.reduce((acc, item) => acc + (Number(item.unidades) || 0), 0);

  const renderTable = (container, data) => {
    if (state.tableInstance) {
      state.tableInstance.destroy();
      state.tableInstance = null;
    }
    state.tableInstance = AppUI.renderTable(
      container,
      data.map((shipment) => ({
        ...shipment,
        fecha: AppUtils.formatDate(shipment.creadoEn),
        unidades: getUnitsTotal(shipment),
        costeTotal: AppUtils.computeShipmentTotalCost(shipment)
      })),
      [
        {
          key: 'seleccion',
          label: '',
          formatter: (_, row) =>
            `<input type="checkbox" data-ship-select="${row.id}" ${state.selection.has(row.id) ? 'checked' : ''}>`,
          width: '40px'
        },
        { key: 'fecha', label: 'Fecha', sortable: true },
        {
          key: 'estado',
          label: 'Estado',
          formatter: (value) => {
            const meta = getStateMeta(value);
            return `<span class="ship-badge ${meta.badge}">${meta.label}</span>`;
          },
          sortable: true
        },
        { key: 'plataforma', label: 'Plataforma', sortable: true },
        { key: 'transportista', label: 'Transportista', sortable: true },
        {
          key: 'tracking',
          label: 'Tracking',
          formatter: (value) => value || '—'
        },
        {
          key: 'destinatario',
          label: 'Destinatario',
          formatter: (_, row) => row.destinatario?.nombre || '—'
        },
        {
          key: 'unidades',
          label: 'Unidades',
          sortable: true
        },
        {
          key: 'costeTotal',
          label: 'Coste total',
          sortable: true,
          formatter: (value) => formatMoney(value)
        },
        {
          key: 'acciones',
          label: 'Acciones',
          formatter: (_, row) =>
            `<div class="flex" style="gap:0.35rem;">
              <button class="outline-button" data-ship-action="detail" data-ship-id="${row.id}">Detalle</button>
              <button class="outline-button" data-ship-action="edit" data-ship-id="${row.id}">Editar</button>
              <button class="outline-button" data-ship-action="delete" data-ship-id="${row.id}">Borrar</button>
            </div>`
        }
      ],
      {
        defaultSortKey: 'fecha',
        defaultSortDir: 'desc'
      }
    );
  };

  const renderDetail = (shipment) => {
    if (!state.detailContainer) return;
    if (!shipment) {
      state.detailContainer.innerHTML = '';
      return;
    }
    const meta = getStateMeta(shipment.estado);
    const ingresos = AppUtils.computeShipmentRevenue(shipment);
    const costes = AppUtils.computeShipmentTotalCost(shipment);
    const margen = AppUtils.computeShipmentMargin(shipment);
    state.detailContainer.innerHTML = `
      <div class="ship-sidepanel">
        <div class="row-between">
          <h2>Envío ${shipment.tracking || shipment.id.slice(-6)}</h2>
          <span class="ship-badge ${meta.badge}">${meta.label}</span>
        </div>
        <div class="ship-summary__grid" style="margin-bottom:1rem;">
          <div class="ship-summary__card">
            <div class="ship-label">Destinatario</div>
            <div class="ship-value">${shipment.destinatario?.nombre || '—'}</div>
            <div class="text-small">${shipment.destinatario?.direccion || ''}</div>
            <div class="text-small">${shipment.destinatario?.cp || ''} ${shipment.destinatario?.ciudad || ''}</div>
            <div class="text-small">${shipment.destinatario?.telefono || ''}</div>
          </div>
          <div class="ship-summary__card">
            <div class="ship-label">Plataforma</div>
            <div class="ship-value">${shipment.plataforma}</div>
            <div class="text-small">${shipment.transportista}</div>
          </div>
          <div class="ship-summary__card">
            <div class="ship-label">Coste total</div>
            <div class="ship-value">${formatMoney(costes)}</div>
          </div>
          <div class="ship-summary__card">
            <div class="ship-label">Ingresos</div>
            <div class="ship-value">${formatMoney(ingresos)}</div>
          </div>
          <div class="ship-summary__card">
            <div class="ship-label">Margen</div>
            <div class="ship-value">${formatMoney(margen)}</div>
          </div>
          <div class="ship-summary__card">
            <div class="ship-label">Unidades</div>
            <div class="ship-value">${getUnitsTotal(shipment)}</div>
          </div>
        </div>
        <div class="ship-batch-actions">
          <button class="outline-button" data-ship-status="preparado" data-ship-id="${shipment.id}">Marcar preparado</button>
          <button class="outline-button" data-ship-status="en tránsito" data-ship-id="${shipment.id}">Marcar en tránsito</button>
          <button class="outline-button" data-ship-status="entregado" data-ship-id="${shipment.id}">Marcar entregado</button>
          <button class="outline-button" data-ship-status="incidencia" data-ship-id="${shipment.id}">Incidencia</button>
          <button class="outline-button" data-ship-status="devuelto" data-ship-id="${shipment.id}">Devolver</button>
          <button class="outline-button" data-ship-print="${shipment.id}">Imprimir albarán</button>
          ${
            shipment.costes?.comisionPlataforma && shipment.costes.comisionPlataforma > 0 && shipment.plataforma !== 'Venta directa'
              ? `<button class="outline-button" data-ship-register-comision="${shipment.id}">Registrar comisión</button>`
              : ''
          }
        </div>
      </div>
    `;
  };

  const updateSelection = (id, checked) => {
    if (checked) state.selection.add(id);
    else state.selection.delete(id);
    const counter = state.container.querySelector('[data-ship-selected-count]');
    if (counter) counter.textContent = `${state.selection.size} seleccionado${state.selection.size === 1 ? '' : 's'}`;
  };

  const getSelectedShipments = () =>
    AppState.getShipments().filter((shipment) => state.selection.has(shipment.id));

  const renderToolbar = (container) => {
    container.innerHTML = `
      <section class="page">
        <div class="page-header">
          <h1 class="page-title">Envíos</h1>
        </div>
        <div class="ship-toolbar">
          <div class="ship-actions">
            <button id="shipNewBtn">Nuevo envío</button>
            <button class="outline-button" id="shipBatchStatusBtn">Cambiar estado</button>
            <button class="outline-button" id="shipBatchPrintBtn">Imprimir albaranes</button>
            <button class="outline-button" id="shipBatchExportBtn">Exportar CSV</button>
            <button class="outline-button" id="shipExportJsonBtn">Exportar JSON</button>
            <label class="outline-button" for="shipImportInput" role="button">Importar JSON</label>
            <input id="shipImportInput" type="file" accept="application/json" class="hidden">
          </div>
          <div class="ship-filters">
            <input type="search" id="shipFilterText" placeholder="Buscar tracking, destinatario o SKU">
            <select id="shipFilterEstado">
              <option value="todos">Todos los estados</option>
              ${STATES.map((stateOption) => `<option value="${stateOption.value}">${stateOption.label}</option>`).join('')}
            </select>
            <select id="shipFilterPlataforma">
              <option value="todas">Todas las plataformas</option>
              ${PLATFORMS.map((platform) => `<option value="${platform}">${platform}</option>`).join('')}
            </select>
            <select id="shipFilterTransportista">
              <option value="todos">Todos los transportistas</option>
              ${CARRIERS.map((carrier) => `<option value="${carrier}">${carrier}</option>`).join('')}
            </select>
            <input type="date" id="shipFilterDesde">
            <input type="date" id="shipFilterHasta">
          </div>
        </div>
        <div class="ship-batch-actions">
          <span data-ship-selected-count>0 seleccionados</span>
        </div>
        <div data-ship-table></div>
        <div data-ship-detail style="margin-top:1.5rem;"></div>
      </section>
    `;
  };

  const openShipmentModal = (shipment) => {
    const isEdit = Boolean(shipment);
    const inventory = AppState.getInventory();
    const projects = AppState.getProjects();
    const buildItemRows = (items) =>
      items
        .map(
          (item, index) => `
        <div class="ship-item-row" data-row="${index}">
          <select data-field="sku">
            <option value="">Selecciona SKU</option>
            ${inventory
              .map(
                (inv) =>
                  `<option value="${inv.sku}" ${inv.sku === item.sku ? 'selected' : ''}>${inv.sku} · ${inv.nombre}</option>`
              )
              .join('')}
          </select>
          <input type="text" data-field="nombre" value="${item.nombre || ''}" placeholder="Nombre">
          <input type="number" min="1" data-field="unidades" value="${item.unidades || 1}">
          <input type="number" min="0" step="0.01" data-field="precioVentaUnit" value="${
            item.precioVentaUnit != null ? item.precioVentaUnit : ''
          }" placeholder="Precio venta">
          <button type="button" class="icon-button" data-action="remove-item">×</button>
        </div>`
        )
        .join('');

    const form = document.createElement('form');
    form.className = 'form-grid';
    form.innerHTML = `
      <h3>1. Destinatario</h3>
      <div class="grid-2">
        <div class="form-group">
          <label for="shipDestNombre">Nombre</label>
          <input id="shipDestNombre" value="${shipment?.destinatario?.nombre || ''}" required>
        </div>
        <div class="form-group">
          <label for="shipDestTelefono">Teléfono</label>
          <input id="shipDestTelefono" value="${shipment?.destinatario?.telefono || ''}">
        </div>
        <div class="form-group">
          <label for="shipDestDireccion">Dirección</label>
          <input id="shipDestDireccion" value="${shipment?.destinatario?.direccion || ''}" required>
        </div>
        <div class="form-group">
          <label for="shipDestCiudad">Ciudad</label>
          <input id="shipDestCiudad" value="${shipment?.destinatario?.ciudad || ''}">
        </div>
        <div class="form-group">
          <label for="shipDestCP">Código postal</label>
          <input id="shipDestCP" value="${shipment?.destinatario?.cp || ''}">
        </div>
      </div>
      <h3>2. Datos de envío</h3>
      <div class="grid-3">
        <div class="form-group">
          <label for="shipPlataforma">Plataforma</label>
          <select id="shipPlataforma">
            ${PLATFORMS.map(
              (platform) =>
                `<option value="${platform}" ${shipment?.plataforma === platform ? 'selected' : ''}>${platform}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="shipTransportista">Transportista</label>
          <select id="shipTransportista">
            ${CARRIERS.map(
              (carrier) =>
                `<option value="${carrier}" ${shipment?.transportista === carrier ? 'selected' : ''}>${carrier}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="shipEstadoModal">Estado</label>
          <select id="shipEstadoModal">
            ${STATES.map(
              (stateOption) =>
                `<option value="${stateOption.value}" ${shipment?.estado === stateOption.value ? 'selected' : ''}>${stateOption.label}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="shipTracking">Tracking</label>
          <input id="shipTracking" value="${shipment?.tracking || ''}">
        </div>
      </div>
      <h3>3. Items</h3>
      <div id="shipItemsContainer" class="stack">
        ${buildItemRows(shipment?.items?.length ? shipment.items : [{ sku: '', nombre: '', unidades: 1 }])}
      </div>
      <button type="button" class="outline-button" data-action="add-item">Añadir item</button>
      <h3>4. Costes</h3>
      <div class="grid-3">
        <div class="form-group">
          <label for="shipCostEnvio">Coste envío</label>
          <input type="number" min="0" step="0.01" id="shipCostEnvio" value="${shipment?.costes?.envio ?? ''}">
        </div>
        <div class="form-group">
          <label for="shipCostEmbalaje">Coste embalaje</label>
          <input type="number" min="0" step="0.01" id="shipCostEmbalaje" value="${shipment?.costes?.embalaje ?? ''}">
        </div>
        <div class="form-group">
          <label for="shipCostComision">Comisión plataforma</label>
          <input type="number" min="0" step="0.01" id="shipCostComision" value="${shipment?.costes?.comisionPlataforma ?? ''}">
        </div>
        <div class="form-group">
          <label for="shipCostOtros">Otros costes</label>
          <input type="number" min="0" step="0.01" id="shipCostOtros" value="${shipment?.costes?.otros ?? ''}">
        </div>
      </div>
      <h3>5. Vinculación y notas</h3>
      <div class="grid-2">
        <div class="form-group">
          <label for="shipProyecto">Proyecto</label>
          <select id="shipProyecto">
            <option value="">Sin proyecto</option>
            ${projects
              .map(
                (project) =>
                  `<option value="${project.id}" ${shipment?.vinculos?.proyectoId === project.id ? 'selected' : ''}>${project.nombre}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="shipNotas">Notas</label>
          <textarea id="shipNotas" rows="3">${shipment?.notas || ''}</textarea>
        </div>
      </div>
    `;

    const { close } = AppUI.createModal({
      title: isEdit ? 'Editar envío' : 'Nuevo envío',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Guardar',
          onClick: () => {
            const destinatario = {
              nombre: form.querySelector('#shipDestNombre').value.trim(),
              direccion: form.querySelector('#shipDestDireccion').value.trim(),
              ciudad: form.querySelector('#shipDestCiudad').value.trim(),
              cp: form.querySelector('#shipDestCP').value.trim(),
              telefono: form.querySelector('#shipDestTelefono').value.trim()
            };
            if (!destinatario.nombre || !destinatario.direccion) {
              AppUI.toast('Nombre y dirección del destinatario son obligatorios', { type: 'warning' });
              return;
            }
            const items = Array.from(form.querySelectorAll('.ship-item-row')).map((row) => ({
              sku: row.querySelector('[data-field="sku"]').value.trim(),
              nombre: row.querySelector('[data-field="nombre"]').value.trim(),
              unidades: Number(row.querySelector('[data-field="unidades"]').value) || 1,
              precioVentaUnit: row.querySelector('[data-field="precioVentaUnit"]').value
                ? Number(row.querySelector('[data-field="precioVentaUnit"]').value)
                : undefined
            }));
            if (!items.length || !items.every((item) => item.unidades > 0)) {
              AppUI.toast('Añade al menos un item con unidades mayores a 0', { type: 'warning' });
              return;
            }
            const payload = {
              plataforma: form.querySelector('#shipPlataforma').value,
              transportista: form.querySelector('#shipTransportista').value,
              estado: form.querySelector('#shipEstadoModal').value,
              tracking: form.querySelector('#shipTracking').value.trim(),
              destinatario,
              items,
              costes: {
                envio: form.querySelector('#shipCostEnvio').value ? Number(form.querySelector('#shipCostEnvio').value) : undefined,
                embalaje: form.querySelector('#shipCostEmbalaje').value
                  ? Number(form.querySelector('#shipCostEmbalaje').value)
                  : undefined,
                comisionPlataforma: form.querySelector('#shipCostComision').value
                  ? Number(form.querySelector('#shipCostComision').value)
                  : undefined,
                otros: form.querySelector('#shipCostOtros').value ? Number(form.querySelector('#shipCostOtros').value) : undefined,
                moneda: 'EUR'
              },
              vinculos: {
                proyectoId: form.querySelector('#shipProyecto').value || undefined
              },
              notas: form.querySelector('#shipNotas').value.trim()
            };
            if (shipment) {
              AppState.updateShipment(shipment.id, payload);
              AppUI.toast('Envío actualizado', { type: 'success' });
            } else {
              AppState.addShipment(payload);
              AppUI.toast('Envío creado', { type: 'success' });
            }
            close();
            applyFiltersAndRender();
          }
        }
      ]
    });

    const itemsContainer = form.querySelector('#shipItemsContainer');
    form.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'add-item') {
        const index = itemsContainer.querySelectorAll('.ship-item-row').length;
        itemsContainer.insertAdjacentHTML(
          'beforeend',
          `
            <div class="ship-item-row" data-row="${index}">
              <select data-field="sku">
                <option value="">Selecciona SKU</option>
                ${inventory.map((inv) => `<option value="${inv.sku}">${inv.sku} · ${inv.nombre}</option>`).join('')}
              </select>
              <input type="text" data-field="nombre" placeholder="Nombre">
              <input type="number" min="1" data-field="unidades" value="1">
              <input type="number" min="0" step="0.01" data-field="precioVentaUnit" placeholder="Precio venta">
              <button type="button" class="icon-button" data-action="remove-item">×</button>
            </div>
          `
        );
      }
      if (btn.dataset.action === 'remove-item') {
        const row = btn.closest('.ship-item-row');
        if (row) row.remove();
      }
    });

    itemsContainer.addEventListener('change', (event) => {
      const select = event.target.closest('select[data-field="sku"]');
      if (!select) return;
      const row = select.closest('.ship-item-row');
      const inventoryItem = inventory.find((item) => item.sku === select.value);
      if (inventoryItem && row) {
        row.querySelector('[data-field="nombre"]').value = inventoryItem.nombre || '';
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
    });
  };

  const adjustInventoryForShipment = (shipment, revert = false) => {
    const multiplier = revert ? 1 : -1;
    shipment.items.forEach((item) => {
      if (!item.sku) return;
      AppState.adjustStock(item.sku, multiplier * (Number(item.unidades) || 0));
    });
  };

  const registerCostTransaction = (shipment, type) => {
    const costes = shipment.costes || {};
    let importe = 0;
    let categoria = 'Envíos';
    let concepto = `Coste envío ${shipment.tracking || shipment.id}`;
    if (type === 'envio') {
      importe += Number(costes.envio) || 0;
      importe += Number(costes.embalaje) || 0;
    } else if (type === 'comision') {
      importe += Number(costes.comisionPlataforma) || 0;
      categoria = 'Comisiones';
      concepto = `Comisión ${shipment.plataforma}`;
    }
    if (!importe) return null;
    const txn = AppState.addTransaction({
      tipo: 'gasto',
      categoria,
      concepto,
      fecha: AppUtils.toISODate(new Date()),
      importe,
      proyectoId: shipment.vinculos?.proyectoId,
      metodo: 'transferencia',
      nota: 'Generado desde envíos'
    });
    const vinculos = shipment.vinculos || {};
    const transaccionId = vinculos.transaccionId || [];
    transaccionId.push(txn.id);
    AppState.updateShipment(shipment.id, { vinculos: { ...vinculos, transaccionId } });
    return txn;
  };

  const updateShipmentState = async (shipment, nuevoEstado) => {
    if (nuevoEstado === 'en tránsito' && (!shipment.tracking || !shipment.transportista)) {
      AppUI.toast('Completa transportista y tracking antes de marcar en tránsito', { type: 'warning' });
      return;
    }
    const patch = { estado: nuevoEstado };
    if (nuevoEstado === 'preparado' && !shipment.preparadoEn) {
      patch.preparadoEn = new Date().toISOString();
      const confirmarStock = await AppUI.confirmDialog({
        title: 'Descontar stock',
        message: '¿Deseas descontar el stock de los artículos del envío?',
        confirmText: 'Descontar'
      });
      if (confirmarStock) adjustInventoryForShipment(shipment);

      if (shipment.costes?.envio || shipment.costes?.embalaje) {
        const registrar = await AppUI.confirmDialog({
          title: 'Registrar coste de envío',
          message: '¿Registrar los costes de envío y embalaje como gasto?',
          confirmText: 'Registrar'
        });
        if (registrar) registerCostTransaction(shipment, 'envio');
      }
    }
    if (nuevoEstado === 'entregado') {
      patch.entregadoEn = new Date().toISOString();
    }
    if (nuevoEstado === 'devuelto') {
      const reingresar = await AppUI.confirmDialog({
        title: 'Reingresar stock',
        message: '¿Reingresar el stock de los artículos devueltos?',
        confirmText: 'Reingresar'
      });
      if (reingresar) adjustInventoryForShipment(shipment, true);
    }
    if (nuevoEstado === 'incidencia') {
      const nota = window.prompt('Describe la incidencia', shipment.notas || '');
      if (nota !== null) {
        patch.notas = nota.trim();
      }
    }
    AppState.updateShipment(shipment.id, patch);
  };

  const exportShipmentsCSV = (shipments) => {
    const header = [
      'ID',
      'Plataforma',
      'Transportista',
      'Estado',
      'Tracking',
      'Destinatario',
      'Direccion',
      'Ciudad',
      'CP',
      'Telefono',
      'Creado',
      'Preparado',
      'Entregado',
      'Coste',
      'Unidades'
    ];
    const rows = shipments.map((shipment) => [
      shipment.id,
      shipment.plataforma,
      shipment.transportista,
      shipment.estado,
      shipment.tracking || '',
      shipment.destinatario?.nombre || '',
      shipment.destinatario?.direccion || '',
      shipment.destinatario?.ciudad || '',
      shipment.destinatario?.cp || '',
      shipment.destinatario?.telefono || '',
      shipment.creadoEn,
      shipment.preparadoEn || '',
      shipment.entregadoEn || '',
      AppUtils.computeShipmentTotalCost(shipment),
      getUnitsTotal(shipment)
    ]);
    const csv = AppUtils.csvSerialize([header, ...rows]);
    AppUtils.downloadFile('envios.csv', csv, 'text/csv');
  };

  const exportShipmentsJSON = (shipments) => {
    AppUtils.downloadFile('envios.json', JSON.stringify(shipments, null, 2), 'application/json');
  };

  const importShipmentsJSON = async (file) => {
    try {
      const text = await AppUtils.readFileAsText(file);
      const data = JSON.parse(text);
      if (!Array.isArray(data)) throw new Error('Formato no válido');
      data.forEach((shipment) => {
        const copy = { ...shipment };
        delete copy.id;
        AppState.addShipment(copy);
      });
      AppUI.toast('Envíos importados', { type: 'success' });
      applyFiltersAndRender();
    } catch (error) {
      console.error(error);
      AppUI.toast('Error al importar envíos', { type: 'error' });
    }
  };

  const openPrintModal = (shipment) => {
    const content = document.createElement('div');
    content.className = 'ship-print';
    const settings = AppState.getSettings();
    content.innerHTML = `
      <div class="ship-print__header">
        <div>
          <h2>${settings.nombrePerfil || 'Remitente'}</h2>
          <div class="text-small">${settings.email || ''}</div>
        </div>
        <div class="ship-print__tracking">${shipment.tracking || shipment.id}</div>
      </div>
      <div>
        <h3>Destinatario</h3>
        <p>
          ${shipment.destinatario?.nombre || ''}<br>
          ${shipment.destinatario?.direccion || ''}<br>
          ${shipment.destinatario?.cp || ''} ${shipment.destinatario?.ciudad || ''}
        </p>
        <p>Teléfono: ${shipment.destinatario?.telefono || '—'}</p>
      </div>
      <div>
        <h3>Artículos</h3>
        <table class="ship-print__table">
          <thead>
            <tr><th>SKU</th><th>Descripción</th><th>Unidades</th></tr>
          </thead>
          <tbody>
            ${shipment.items
              .map(
                (item) => `
                  <tr>
                    <td>${item.sku}</td>
                    <td>${item.nombre || ''}</td>
                    <td>${item.unidades}</td>
                  </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
      ${
        shipment.notas
          ? `<div>
              <h3>Observaciones</h3>
              <p>${shipment.notas}</p>
            </div>`
          : ''
      }
      <div style="margin-top:1rem; display:flex; gap:0.5rem;">
        <button class="outline-button" data-print-now>Imprimir</button>
        <button class="outline-button" data-close-print>Cerrar</button>
      </div>
    `;
    const { close } = AppUI.createModal({
      title: 'Albarán',
      content,
      actions: []
    });
    content.querySelector('[data-print-now]').addEventListener('click', () => window.print());
    content.querySelector('[data-close-print]').addEventListener('click', () => close());
  };

  const registerPlatformCommission = (shipment) => {
    if (!shipment.costes?.comisionPlataforma) {
      AppUI.toast('No hay comisión registrada', { type: 'info' });
      return;
    }
    registerCostTransaction(shipment, 'comision');
    AppUI.toast('Comisión registrada en Finanzas', { type: 'success' });
  };

  const handleBatchStatusChange = async () => {
    const selected = getSelectedShipments();
    if (!selected.length) {
      AppUI.toast('Selecciona al menos un envío', { type: 'warning' });
      return;
    }
    const form = document.createElement('form');
    form.className = 'form-grid';
    form.innerHTML = `
      <div class="form-group">
        <label for="shipBatchEstado">Nuevo estado</label>
        <select id="shipBatchEstado">
          ${STATES.map((stateOption) => `<option value="${stateOption.value}">${stateOption.label}</option>`).join('')}
        </select>
      </div>
    `;
    const { close } = AppUI.createModal({
      title: 'Cambiar estado',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Aplicar',
          onClick: async () => {
            const nuevoEstado = form.querySelector('#shipBatchEstado').value;
            await Promise.all(selected.map((shipment) => updateShipmentState(shipment, nuevoEstado)));
            state.selection.clear();
            close();
            applyFiltersAndRender();
            AppUI.toast('Estados actualizados', { type: 'success' });
          }
        }
      ]
    });
    return close;
  };

  const applyFiltersAndRender = () => {
    loadShipments();
    const tableContainer = state.container.querySelector('[data-ship-table]');
    const detailContainer = state.container.querySelector('[data-ship-detail]');
    state.detailContainer = detailContainer;
    const filtered = filterShipments();
    const validIds = new Set(filtered.map((shipment) => shipment.id));
    Array.from(state.selection).forEach((id) => {
      if (!validIds.has(id)) state.selection.delete(id);
    });
    renderTable(tableContainer, filtered);
    if (filtered.length) {
      const selected = filtered.find((shipment) => state.selection.has(shipment.id)) || filtered[0];
      renderDetail(selected);
    } else {
      renderDetail(null);
    }
    const counter = state.container.querySelector('[data-ship-selected-count]');
    if (counter) counter.textContent = `${state.selection.size} seleccionado${state.selection.size === 1 ? '' : 's'}`;
  };

  const bindEvents = () => {
    state.container.addEventListener('change', (event) => {
      if (event.target.matches('[data-ship-select]')) {
        updateSelection(event.target.dataset.shipSelect, event.target.checked);
      }
      if (event.target.id === 'shipFilterEstado') {
        state.filters.estado = event.target.value;
        applyFiltersAndRender();
      }
      if (event.target.id === 'shipFilterPlataforma') {
        state.filters.plataforma = event.target.value;
        applyFiltersAndRender();
      }
      if (event.target.id === 'shipFilterTransportista') {
        state.filters.transportista = event.target.value;
        applyFiltersAndRender();
      }
      if (event.target.id === 'shipFilterDesde') {
        state.filters.desde = event.target.value;
        applyFiltersAndRender();
      }
      if (event.target.id === 'shipFilterHasta') {
        state.filters.hasta = event.target.value;
        applyFiltersAndRender();
      }
    });

    state.container.addEventListener(
      'keyup',
      AppUtils.debounce((event) => {
        if (event.target.id === 'shipFilterText') {
          state.filters.texto = event.target.value;
          applyFiltersAndRender();
        }
      }, 200)
    );

    state.container.addEventListener('click', async (event) => {
      const actionBtn = event.target.closest('[data-ship-action]');
      if (actionBtn) {
        const shipment = AppState.getShipments().find((item) => item.id === actionBtn.dataset.shipId);
        if (!shipment) return;
        if (actionBtn.dataset.shipAction === 'detail') {
          renderDetail(shipment);
        } else if (actionBtn.dataset.shipAction === 'edit') {
          openShipmentModal(shipment);
        } else if (actionBtn.dataset.shipAction === 'delete') {
          const confirm = await AppUI.confirmDialog({
            title: 'Eliminar envío',
            message: '¿Seguro que deseas eliminar este envío?',
            confirmText: 'Eliminar',
            destructive: true
          });
          if (confirm) {
            AppState.deleteShipment(shipment.id);
            applyFiltersAndRender();
            AppUI.toast('Envío eliminado', { type: 'success' });
          }
        }
        return;
      }
      const statusBtn = event.target.closest('[data-ship-status]');
      if (statusBtn) {
        const shipment = AppState.getShipments().find((item) => item.id === statusBtn.dataset.shipId);
        if (!shipment) return;
        await updateShipmentState(shipment, statusBtn.dataset.shipStatus);
        applyFiltersAndRender();
      }
      const printBtn = event.target.closest('[data-ship-print]');
      if (printBtn) {
        const shipment = AppState.getShipments().find((item) => item.id === printBtn.dataset.shipPrint);
        if (shipment) openPrintModal(shipment);
      }
      const comisionBtn = event.target.closest('[data-ship-register-comision]');
      if (comisionBtn) {
        const shipment = AppState.getShipments().find(
          (item) => item.id === comisionBtn.dataset.shipRegisterComision
        );
        if (shipment) registerPlatformCommission(shipment);
      }
    });

    state.container.querySelector('#shipNewBtn').addEventListener('click', () => openShipmentModal());
    state.container.querySelector('#shipBatchStatusBtn').addEventListener('click', handleBatchStatusChange);
    state.container.querySelector('#shipBatchPrintBtn').addEventListener('click', () => {
      const selected = getSelectedShipments();
      if (!selected.length) {
        AppUI.toast('Selecciona al menos un envío', { type: 'warning' });
        return;
      }
      selected.forEach((shipment) => openPrintModal(shipment));
    });
    state.container.querySelector('#shipBatchExportBtn').addEventListener('click', () => {
      const selected = getSelectedShipments();
      exportShipmentsCSV(selected.length ? selected : state.shipmentsCache);
    });
    state.container.querySelector('#shipExportJsonBtn').addEventListener('click', () => {
      exportShipmentsJSON(state.shipmentsCache);
    });
    state.container.querySelector('#shipImportInput').addEventListener('change', (event) => {
      const [file] = event.target.files;
      if (file) importShipmentsJSON(file);
      event.target.value = '';
    });
  };

  const init = () => {};

  const render = (container) => {
    state.container = container;
    renderToolbar(container);
    bindEvents();
    applyFiltersAndRender();
  };

  const quickAction = (action) => {
    if (action === 'create-shipment') {
      openShipmentModal();
      return true;
    }
    if (action === 'create-project') {
      openShipmentModal();
      return true;
    }
    return false;
  };

  const handleShortcut = (event) => {
    if (event.key.toLowerCase() === 'n') {
      event.preventDefault();
      openShipmentModal();
    }
  };

  return {
    init,
    render,
    quickAction,
    handleShortcut,
    openShipmentModal
  };
})();

window.ShippingModule = ShippingModule;
