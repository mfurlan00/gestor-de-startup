/* global AppUtils */
/**
 * @typedef {{id:string,titulo:string,done:boolean}} Subtask
 * @typedef {{id:string,titulo:string,descripcion:string,estado:'pendiente'|'en_progreso'|'hecha',prioridad:'Alta'|'Media'|'Baja',fechaLimite:string,responsable:string,etiquetas:string[],subtareas:Subtask[]}} Task
 * @typedef {{id:string,texto:string,done:boolean}} ChecklistItem
 * @typedef {{id:string,titulo:string,items:ChecklistItem[]}} Checklist
 * @typedef {{id:string,titulo:string,fecha:string,nota:string}} Milestone
 * @typedef {{id:string,nombre:string,descripcion:string,etiquetas:string[],fase:'Idea'|'Planificación'|'Diseño'|'Implementación'|'Lanzamiento'|'Mantenimiento',prioridad:'Alta'|'Media'|'Baja',fechaInicio:string,fechaFinObjetivo:string,tareas:Task[],checklists:Checklist[],hitos:Milestone[]}} Project
 * @typedef {{id:string,nombre:string,categoria:string,sku:string,stock:number,stockMin:number,precioCompra:number,precioVenta:number,proveedor:string,notas:string}} InventoryItem
 * @typedef {{id:string,tipo:'ingreso'|'gasto',categoria:string,concepto:string,fecha:string,importe:number,proyectoId?:string,inventarioSku?:string,metodo:'efectivo'|'transferencia'|'plataforma',nota:string}} Transaction
 * @typedef {{id:string,nombre:string,periodo:'mensual'|'trimestral'|'anual',limite:number,categoria?:string}} Budget
 * @typedef {{id:string,titulo:string,fecha:string,tipo:'hito'|'tarea'|'evento',proyectoId?:string,etiquetas?:string[],descripcion?:string}} CalendarEvent
 * @typedef {{tema:'claro'|'oscuro',moneda:string,ivaPct:number,nombrePerfil:string,email?:string}} Settings
 * @typedef {{projects:Project[],inventory:InventoryItem[],transactions:Transaction[],budgets:Budget[],calendarEvents:CalendarEvent[],settings:Settings,activityLog:Array<{id:string,tipo:string,mensaje:string,fecha:string}>}} DatabaseSchema
 *
 * @typedef {Object} Shipment
 * @property {string} id
 * @property {'Vinted'|'Wallapop'|'Milanuncios'|'Venta directa'} plataforma
 * @property {'Correos'|'Correos Express'|'MRW'|'SEUR'|'GLS'|'Otro'} transportista
 * @property {'pendiente'|'preparado'|'en tránsito'|'incidencia'|'entregado'|'devuelto'} estado
 * @property {string} creadoEn
 * @property {string} [preparadoEn]
 * @property {string} [entregadoEn]
 * @property {{nombre:string,direccion:string,ciudad?:string,cp?:string,telefono?:string}} destinatario
 * @property {string} [tracking]
 * @property {Array<{sku:string,nombre:string,unidades:number,precioVentaUnit?:number}>} items
 * @property {{envio?:number,embalaje?:number,comisionPlataforma?:number,otros?:number,moneda:'EUR'}} costes
 * @property {{proyectoId?:string,transaccionId?:string[]}} [vinculos]
 * @property {string} [notas]
 *
 * Repositorio central de datos con persistencia en localStorage.
 */
const AppState = (() => {
  const STORAGE_KEY = 'uw_planner_db';
  const MAX_ACTIVITY_LOG = 75;
  const subscribers = new Set();

  const defaultSettings = () => ({
    tema: 'claro',
    moneda: 'EUR',
    ivaPct: 21,
    nombrePerfil: 'Mi perfil',
    email: ''
  });

  /** @type {DatabaseSchema & {shipments:Shipment[]}} */
  let db = {
    projects: [],
    inventory: [],
    transactions: [],
    budgets: [],
    calendarEvents: [],
    shipments: [],
    settings: defaultSettings(),
    activityLog: []
  };

  const notify = (event, payload) => {
    subscribers.forEach((handler) => {
      try {
        handler(event, payload);
      } catch (error) {
        console.error('[AppState] Error en listener', error);
      }
    });
  };

  const persist = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (error) {
      console.warn('[AppState] No se pudo persistir el estado', error);
    }
  };

  const addActivity = (tipo, mensaje) => {
    const entry = {
      id: (AppUtils && typeof AppUtils.uid === 'function') ? AppUtils.uid('act') : String(Date.now()),
      tipo,
      mensaje,
      fecha: new Date().toISOString()
    };
    db.activityLog.unshift(entry);
    db.activityLog = db.activityLog.slice(0, MAX_ACTIVITY_LOG);
    notify('activity', entry);
    persist();
  };

  const seedDatabase = () => {
    const today = new Date();
    const iso = (date) => AppUtils.toISODate(date);
    const addDays = (date, days) => AppUtils.addDays(date, days);

    const projectTemplate = (data = {}) => ({
      id: AppUtils.uid('prj'),
      nombre: 'Proyecto sin nombre',
      descripcion: '',
      etiquetas: [],
      fase: 'Idea',
      prioridad: 'Media',
      fechaInicio: iso(today),
      fechaFinObjetivo: iso(addDays(today, 30)),
      tareas: [],
      checklists: [],
      hitos: [],
      ...data
    });

    const taskTemplate = (data = {}) => ({
      id: AppUtils.uid('tsk'),
      titulo: 'Nueva tarea',
      descripcion: '',
      estado: 'pendiente',
      prioridad: 'Media',
      fechaLimite: iso(addDays(today, 7)),
      responsable: '',
      etiquetas: [],
      subtareas: [],
      ...data
    });

    const checklistTemplate = (data = {}) => ({
      id: AppUtils.uid('chk'),
      titulo: 'Checklist',
      items: [],
      ...data
    });

    const milestoneTemplate = (data = {}) => ({
      id: AppUtils.uid('mil'),
      titulo: 'Nuevo hito',
      fecha: iso(addDays(today, 14)),
      nota: '',
      ...data
    });

    const projects = [
      projectTemplate({
        nombre: 'Urban Pack v1',
        descripcion: 'Diseño y lanzamiento de la primera colección urbana.',
        etiquetas: ['ropa', 'urbano', 'fase1'],
        fase: 'Diseño',
        prioridad: 'Alta',
        fechaFinObjetivo: iso(addDays(today, 45)),
        tareas: [
          taskTemplate({
            titulo: 'Definir briefing creativo',
            estado: 'hecha',
            prioridad: 'Alta',
            fechaLimite: iso(addDays(today, -3)),
            responsable: 'Marta',
            etiquetas: ['diseño']
          }),
          taskTemplate({
            titulo: 'Seleccionar proveedores textiles',
            estado: 'en_progreso',
            prioridad: 'Alta',
            fechaLimite: iso(addDays(today, 5)),
            responsable: 'Luis',
            etiquetas: ['proveedores', 'compras'],
            subtareas: [
              { id: AppUtils.uid('sub'), titulo: 'Solicitar muestras', done: true },
              { id: AppUtils.uid('sub'), titulo: 'Evaluar calidad', done: false }
            ]
          }),
          taskTemplate({
            titulo: 'Costear prototipos iniciales',
            prioridad: 'Media',
            fechaLimite: iso(addDays(today, 10)),
            responsable: 'Sara',
            etiquetas: ['finanzas']
          }),
          taskTemplate({
            titulo: 'Diseñar packaging sostenible',
            prioridad: 'Media',
            fechaLimite: iso(addDays(today, 15)),
            responsable: 'Jorge',
            etiquetas: ['marca']
          }),
          taskTemplate({
            titulo: 'Planificar sesión de fotos',
            prioridad: 'Baja',
            fechaLimite: iso(addDays(today, 25)),
            responsable: 'Marta',
            etiquetas: ['marketing']
          })
        ],
        checklists: [
          checklistTemplate({
            titulo: 'Checklist de diseño',
            items: [
              { id: AppUtils.uid('chi'), texto: 'Moodboard final', done: true },
              { id: AppUtils.uid('chi'), texto: 'AB testing colores', done: false },
              { id: AppUtils.uid('chi'), texto: 'Aprobación de dirección', done: false }
            ]
          }),
          checklistTemplate({
            titulo: 'Checklist de lanzamiento',
            items: [
              { id: AppUtils.uid('chi'), texto: 'Campaña teaser', done: false },
              { id: AppUtils.uid('chi'), texto: 'Reserva de stock', done: false }
            ]
          })
        ],
        hitos: [
          milestoneTemplate({
            titulo: 'Prototipo aprobado',
            fecha: iso(addDays(today, 18)),
            nota: 'Revisión con el comité.'
          }),
          milestoneTemplate({
            titulo: 'Inicio pre-venta',
            fecha: iso(addDays(today, 32)),
            nota: 'Campaña en redes.'
          })
        ]
      }),
      projectTemplate({
        nombre: 'Redline Drop 01',
        descripcion: 'Colección cápsula de edición limitada.',
        etiquetas: ['cápsula', 'premium'],
        fase: 'Planificación',
        prioridad: 'Media',
        fechaFinObjetivo: iso(addDays(today, 60)),
        tareas: [
          taskTemplate({
            titulo: 'Analizar tendencias SS24',
            estado: 'en_progreso',
            prioridad: 'Alta',
            fechaLimite: iso(addDays(today, 4)),
            responsable: 'Lucía',
            etiquetas: ['investigación']
          }),
          taskTemplate({
            titulo: 'Definir cápsula (3 conjuntos)',
            prioridad: 'Alta',
            fechaLimite: iso(addDays(today, 12)),
            responsable: 'Pablo',
            etiquetas: ['diseño']
          }),
          taskTemplate({
            titulo: 'Costeo preliminar',
            prioridad: 'Media',
            fechaLimite: iso(addDays(today, 20)),
            responsable: 'Sara',
            etiquetas: ['finanzas']
          }),
          taskTemplate({
            titulo: 'Plan de marketing',
            prioridad: 'Media',
            fechaLimite: iso(addDays(today, 28)),
            responsable: 'Marta',
            etiquetas: ['marketing']
          }),
          taskTemplate({
            titulo: 'Calendario de producción',
            prioridad: 'Baja',
            fechaLimite: iso(addDays(today, 35)),
            responsable: 'Luis',
            etiquetas: ['producción']
          })
        ],
        checklists: [
          checklistTemplate({
            titulo: 'Checklist de colección',
            items: [
              { id: AppUtils.uid('chi'), texto: 'Paleta cromática', done: false },
              { id: AppUtils.uid('chi'), texto: 'Referencias textiles', done: false }
            ]
          }),
          checklistTemplate({
            titulo: 'Checklist de marketing',
            items: [
              { id: AppUtils.uid('chi'), texto: 'Calendario de contenidos', done: false },
              { id: AppUtils.uid('chi'), texto: 'Colaboraciones', done: false }
            ]
          })
        ],
        hitos: [
          milestoneTemplate({
            titulo: 'Presentación interna',
            fecha: iso(addDays(today, 14)),
            nota: 'Con dirección creativa.'
          }),
          milestoneTemplate({
            titulo: 'Campaña de lanzamiento',
            fecha: iso(addDays(today, 55)),
            nota: 'Evento con influencers.'
          })
        ]
      })
    ];

    const inventory = [
      {
        id: AppUtils.uid('inv'),
        nombre: 'Sudadera Urban Grey',
        categoria: 'Ropa',
        sku: 'UP-SUD-GRY',
        stock: 35,
        stockMin: 20,
        precioCompra: 18.5,
        precioVenta: 39.9,
        proveedor: 'Textiles Norte',
        notas: 'Algodón orgánico'
      },
      {
        id: AppUtils.uid('inv'),
        nombre: 'Camiseta Redline',
        categoria: 'Ropa',
        sku: 'RL-CAM-RED',
        stock: 12,
        stockMin: 25,
        precioCompra: 9.2,
        precioVenta: 24.9,
        proveedor: 'Moda Sur',
        notas: 'Reposición urgente'
      },
      {
        id: AppUtils.uid('inv'),
        nombre: 'Gorra Streetwave',
        categoria: 'Accesorios',
        sku: 'ST-GOR-001',
        stock: 5,
        stockMin: 10,
        precioCompra: 5.8,
        precioVenta: 17.5,
        proveedor: 'Caps Factory',
        notas: 'Nueva variante azul'
      },
      {
        id: AppUtils.uid('inv'),
        nombre: 'Mochila Urban Pack',
        categoria: 'Accesorios',
        sku: 'UP-MOC-001',
        stock: 18,
        stockMin: 12,
        precioCompra: 22,
        precioVenta: 59,
        proveedor: 'Outdoor Labs',
        notas: ''
      },
      {
        id: AppUtils.uid('inv'),
        nombre: 'Chaqueta Windbreaker',
        categoria: 'Ropa',
        sku: 'UP-CHA-002',
        stock: 8,
        stockMin: 8,
        precioCompra: 35,
        precioVenta: 79,
        proveedor: 'Textiles Norte',
        notas: 'Versión impermeable'
      },
      {
        id: AppUtils.uid('inv'),
        nombre: 'Calcetines Runner',
        categoria: 'Accesorios',
        sku: 'RUN-CAL-01',
        stock: 80,
        stockMin: 30,
        precioCompra: 2.1,
        precioVenta: 9.9,
        proveedor: 'Sport Partners',
        notas: ''
      }
    ];

    const transactions = [
      {
        id: AppUtils.uid('txn'),
        tipo: 'ingreso',
        categoria: 'Ventas',
        concepto: 'Venta Urban Pack v1',
        fecha: iso(addDays(today, -5)),
        importe: 1250,
        proyectoId: projects[0].id,
        inventarioSku: 'UP-MOC-001',
        metodo: 'plataforma',
        nota: 'Ventas tienda online'
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'gasto',
        categoria: 'COGS',
        concepto: 'Producción Sudadera Urban Grey',
        fecha: iso(addDays(today, -8)),
        importe: 450,
        proyectoId: projects[0].id,
        inventarioSku: 'UP-SUD-GRY',
        metodo: 'transferencia',
        nota: ''
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'gasto',
        categoria: 'Publicidad',
        concepto: 'Campaña Social Ads',
        fecha: iso(addDays(today, -3)),
        importe: 320,
        proyectoId: projects[0].id,
        metodo: 'plataforma',
        nota: 'Meta Ads'
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'gasto',
        categoria: 'Comisiones',
        concepto: 'Comisiones marketplace',
        fecha: iso(addDays(today, -2)),
        importe: 90,
        metodo: 'plataforma',
        nota: 'Marketplace global'
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'ingreso',
        categoria: 'Ventas',
        concepto: 'Venta Redline Drop',
        fecha: iso(addDays(today, -1)),
        importe: 980,
        proyectoId: projects[1].id,
        inventarioSku: 'RL-CAM-RED',
        metodo: 'efectivo',
        nota: 'Evento pop-up'
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'gasto',
        categoria: 'COGS',
        concepto: 'Coste camisetas Redline',
        fecha: iso(addDays(today, -1)),
        importe: 280,
        proyectoId: projects[1].id,
        inventarioSku: 'RL-CAM-RED',
        metodo: 'transferencia',
        nota: ''
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'gasto',
        categoria: 'Embalaje',
        concepto: 'Cajas premium',
        fecha: iso(addDays(today, -4)),
        importe: 120,
        metodo: 'transferencia',
        nota: 'Pedido 200 cajas'
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'gasto',
        categoria: 'Envíos',
        concepto: 'Mensajería nacional',
        fecha: iso(addDays(today, -6)),
        importe: 95,
        metodo: 'plataforma',
        nota: ''
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'ingreso',
        categoria: 'Ventas',
        concepto: 'Pedidos tienda física',
        fecha: iso(addDays(today, -9)),
        importe: 560,
        metodo: 'efectivo',
        nota: 'Fin de semana'
      },
      {
        id: AppUtils.uid('txn'),
        tipo: 'gasto',
        categoria: 'Otros',
        concepto: 'Servicios de limpieza',
        fecha: iso(addDays(today, -7)),
        importe: 65,
        metodo: 'efectivo',
        nota: ''
      }
    ];

    const budgets = [
      {
        id: AppUtils.uid('bdg'),
        nombre: 'Publicidad mensual',
        periodo: 'mensual',
        limite: 400,
        categoria: 'Publicidad'
      },
      {
        id: AppUtils.uid('bdg'),
        nombre: 'Compras stock',
        periodo: 'mensual',
        limite: 1200,
        categoria: 'COGS'
      }
    ];

    const calendarEvents = [
      {
        id: AppUtils.uid('cal'),
        titulo: 'Reunión de kickoff Urban Pack',
        fecha: iso(addDays(today, 2)),
        tipo: 'evento',
        proyectoId: projects[0].id,
        etiquetas: ['reunión']
      },
      {
        id: AppUtils.uid('cal'),
        titulo: 'Entrega prototipos Redline',
        fecha: iso(addDays(today, 7)),
        tipo: 'hito',
        proyectoId: projects[1].id,
        etiquetas: ['hito']
      },
      {
        id: AppUtils.uid('cal'),
        titulo: 'Revisión stock inventario',
        fecha: iso(addDays(today, 9)),
        tipo: 'evento'
      },
      {
        id: AppUtils.uid('cal'),
        titulo: 'Sesión de fotos Urban Pack',
        fecha: iso(addDays(today, 12)),
        tipo: 'evento',
        proyectoId: projects[0].id
      }
    ];

    const inventoryIndex = inventory.reduce((acc, item) => {
      acc[item.sku] = item;
      return acc;
    }, {});

    const shipments = [
      {
        id: AppUtils.uid('shp'),
        plataforma: 'Vinted',
        transportista: 'Correos',
        estado: 'pendiente',
        creadoEn: new Date().toISOString(),
        destinatario: {
          nombre: 'Laura Gomez',
          direccion: 'Calle Mayor 12',
          ciudad: 'Madrid',
          cp: '28013',
          telefono: '600123123'
        },
        tracking: '',
        items: [
          {
            sku: 'SW-001',
            nombre: inventoryIndex['SW-001']?.nombre || 'Articulo SW-001',
            unidades: 1,
            precioVentaUnit: 22.5
          }
        ],
        costes: { envio: 3.5, embalaje: 1.2, moneda: 'EUR' },
        vinculos: { transaccionId: [] },
        notas: 'Enviar etiqueta antes del viernes'
      },
      {
        id: AppUtils.uid('shp'),
        plataforma: 'Wallapop',
        transportista: 'MRW',
        estado: 'en tránsito',
        creadoEn: iso(addDays(today, -2)),
        preparadoEn: iso(addDays(today, -1)),
        destinatario: {
          nombre: 'Carlos Ruiz',
          direccion: 'Av. Andalucia 45',
          ciudad: 'Sevilla',
          cp: '41005'
        },
        tracking: 'MRW123456',
        items: [
          {
            sku: 'UP-MOC-001',
            nombre: inventoryIndex['UP-MOC-001']?.nombre || 'Urban Pack',
            unidades: 1,
            precioVentaUnit: 65
          }
        ],
        costes: { envio: 5.2, embalaje: 1.5, comisionPlataforma: 2.0, moneda: 'EUR' },
        vinculos: { proyectoId: projects[0].id, transaccionId: [] },
        notas: 'Cliente solicita seguimiento diario'
      },
      {
        id: AppUtils.uid('shp'),
        plataforma: 'Venta directa',
        transportista: 'SEUR',
        estado: 'entregado',
        creadoEn: iso(addDays(today, -5)),
        preparadoEn: iso(addDays(today, -4)),
        entregadoEn: iso(addDays(today, -1)),
        destinatario: {
          nombre: 'Beatriz Martin',
          direccion: 'Passeig de Gracia 22',
          ciudad: 'Barcelona',
          cp: '08007',
          telefono: '612998877'
        },
        tracking: 'SEUR998877',
        items: [
          {
            sku: 'UP-SUD-GRY',
            nombre: inventoryIndex['UP-SUD-GRY']?.nombre || 'Sudadera Urban Grey',
            unidades: 1,
            precioVentaUnit: 42
          },
          {
            sku: 'RL-CAM-RED',
            nombre: inventoryIndex['RL-CAM-RED']?.nombre || 'Camiseta Redline',
            unidades: 1,
            precioVentaUnit: 27
          }
        ],
        costes: { envio: 6.0, embalaje: 1.5, moneda: 'EUR' },
        vinculos: { transaccionId: [] },
        notas: 'Cliente satisfecho, confirmar resena'
      }
    ];


    db = {
      projects,
      inventory,
      transactions,
      budgets,
      calendarEvents,
      shipments,
      settings: defaultSettings(),
      activityLog: []
    };
    persist();
  };

  const loadDB = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        seedDatabase();
        return db;
      }
      const parsed = JSON.parse(raw);
      db = {
        projects: parsed.projects || [],
        inventory: parsed.inventory || [],
        transactions: parsed.transactions || [],
        budgets: parsed.budgets || [],
        calendarEvents: parsed.calendarEvents || [],
        shipments: parsed.shipments || [],
        settings: { ...defaultSettings(), ...(parsed.settings || {}) },
        activityLog: parsed.activityLog || []
      };
      if (!Array.isArray(db.shipments)) {
        db.shipments = [];
      }
    } catch (error) {
      console.error('[AppState] Error al cargar la base de datos', error);
      seedDatabase();
    }
    return db;
  };

  const getSnapshot = () => JSON.parse(JSON.stringify(db));

  const saveDB = () => {
    persist();
    notify('save', getSnapshot());
  };

  const exportJSON = () => JSON.stringify(getSnapshot(), null, 2);

  const importJSON = async (input) => {
    let payload = input;
    try {
      if (input instanceof File) {
        const text = await AppUtils.readFileAsText(input);
        payload = text;
      }
      if (typeof payload === 'string') {
        payload = JSON.parse(payload);
      }
      db = {
        projects: payload.projects || [],
        inventory: payload.inventory || [],
        transactions: payload.transactions || [],
        budgets: payload.budgets || [],
        calendarEvents: payload.calendarEvents || [],
        shipments: payload.shipments || [],
        settings: { ...defaultSettings(), ...(payload.settings || {}) },
        activityLog: payload.activityLog || []
      };
      if (!Array.isArray(db.shipments)) {
        db.shipments = [];
      }
      saveDB();
      notify('import', getSnapshot());
      return true;
    } catch (error) {
      console.error('[AppState] Error al importar JSON', error);
      throw new Error('No se pudo importar el JSON. Verifica el formato.');
    }
  };

  const resetDB = () => {
    seedDatabase();
    notify('reset', getSnapshot());
  };

  const subscribe = (handler) => {
    subscribers.add(handler);
    return () => subscribers.delete(handler);
  };

  const findProject = (id) => db.projects.find((project) => project.id === id);

  const getProjects = () => [...db.projects];

  const addProject = (project) => {
    const newProject = {
      id: AppUtils.uid('prj'),
      nombre: 'Proyecto sin nombre',
      descripcion: '',
      etiquetas: [],
      fase: 'Idea',
      prioridad: 'Media',
      fechaInicio: AppUtils.toISODate(new Date()),
      fechaFinObjetivo: AppUtils.toISODate(AppUtils.addDays(new Date(), 30)),
      tareas: [],
      checklists: [],
      hitos: [],
      ...project
    };
    db.projects.push(newProject);
    saveDB();
    addActivity('proyecto', `Nuevo proyecto "${newProject.nombre}"`);
    return newProject;
  };

  const updateProject = (id, updates) => {
    const project = findProject(id);
    if (!project) throw new Error('Proyecto no encontrado');
    Object.assign(project, updates);
    saveDB();
    notify('project:update', { id, updates });
    return project;
  };

  const deleteProject = (id) => {
    const index = db.projects.findIndex((project) => project.id === id);
    if (index === -1) return false;
    const [removed] = db.projects.splice(index, 1);
    db.transactions = db.transactions.map((txn) =>
      txn.proyectoId === id ? { ...txn, proyectoId: undefined } : txn
    );
    db.calendarEvents = db.calendarEvents.filter((event) => event.proyectoId !== id);
    saveDB();
    addActivity('proyecto', `Proyecto eliminado "${removed.nombre}"`);
    return true;
  };

  const duplicateProject = (id) => {
    const project = findProject(id);
    if (!project) throw new Error('Proyecto no encontrado');
    const clone = JSON.parse(JSON.stringify(project));
    const refreshTask = (task) => ({
      ...task,
      id: AppUtils.uid('tsk'),
      subtareas: (task.subtareas || []).map((sub) => ({ ...sub, id: AppUtils.uid('sub') }))
    });
    const refreshChecklist = (checklist) => ({
      ...checklist,
      id: AppUtils.uid('chk'),
      items: (checklist.items || []).map((item) => ({ ...item, id: AppUtils.uid('chi') }))
    });
    const refreshMilestone = (mil) => ({ ...mil, id: AppUtils.uid('mil') });
    const duplicated = addProject({
      nombre: `${project.nombre} (copia)`,
      descripcion: project.descripcion,
      etiquetas: [...project.etiquetas],
      fase: project.fase,
      prioridad: project.prioridad,
      fechaInicio: project.fechaInicio,
      fechaFinObjetivo: project.fechaFinObjetivo,
      tareas: (clone.tareas || []).map(refreshTask),
      checklists: (clone.checklists || []).map(refreshChecklist),
      hitos: (clone.hitos || []).map(refreshMilestone)
    });
    addActivity('proyecto', `Proyecto duplicado "${project.nombre}"`);
    return duplicated;
  };

  const getTasks = (projectId) => {
    const project = findProject(projectId);
    return project ? [...project.tareas] : [];
  };

  const addTask = (projectId, task) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const newTask = {
      id: AppUtils.uid('tsk'),
      titulo: 'Nueva tarea',
      descripcion: '',
      estado: 'pendiente',
      prioridad: 'Media',
      fechaLimite: '',
      responsable: '',
      etiquetas: [],
      subtareas: [],
      ...task
    };
    project.tareas.push(newTask);
    saveDB();
    addActivity('tarea', `Nueva tarea "${newTask.titulo}" en ${project.nombre}`);
    return newTask;
  };

  const updateTask = (projectId, taskId, updates) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const task = project.tareas.find((item) => item.id === taskId);
    if (!task) throw new Error('Tarea no encontrada');
    Object.assign(task, updates);
    saveDB();
    notify('task:update', { projectId, taskId, updates });
    return task;
  };

  const deleteTask = (projectId, taskId) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const index = project.tareas.findIndex((item) => item.id === taskId);
    if (index === -1) return false;
    const [removed] = project.tareas.splice(index, 1);
    saveDB();
    addActivity('tarea', `Tarea eliminada "${removed.titulo}"`);
    return true;
  };

  const toggleSubtask = (projectId, taskId, subtaskId, done) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const task = project.tareas.find((item) => item.id === taskId);
    if (!task) throw new Error('Tarea no encontrada');
    const subtask = task.subtareas.find((item) => item.id === subtaskId);
    if (!subtask) throw new Error('Subtarea no encontrada');
    subtask.done = done;
    saveDB();
    notify('task:subtask', { projectId, taskId, subtaskId, done });
    return subtask;
  };

  const setTaskSubtasks = (projectId, taskId, subtareas) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const task = project.tareas.find((item) => item.id === taskId);
    if (!task) throw new Error('Tarea no encontrada');
    task.subtareas = subtareas.map((sub) => ({ id: sub.id || AppUtils.uid('sub'), ...sub }));
    saveDB();
    notify('task:subtasks', { projectId, taskId });
    return task.subtareas;
  };
  const getChecklists = (projectId) => {
    const project = findProject(projectId);
    return project ? [...project.checklists] : [];
  };

  const addChecklist = (projectId, checklist) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const newChecklist = {
      id: AppUtils.uid('chk'),
      titulo: 'Nueva lista',
      items: [],
      ...checklist
    };
    project.checklists.push(newChecklist);
    saveDB();
    addActivity('checklist', `Checklist creada "${newChecklist.titulo}"`);
    return newChecklist;
  };

  const updateChecklist = (projectId, checklistId, updates) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const checklist = project.checklists.find((item) => item.id === checklistId);
    if (!checklist) throw new Error('Checklist no encontrada');
    Object.assign(checklist, updates);
    saveDB();
    return checklist;
  };

  const deleteChecklist = (projectId, checklistId) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    project.checklists = project.checklists.filter((item) => item.id !== checklistId);
    saveDB();
    return true;
  };

  const setChecklistItems = (projectId, checklistId, items) => {
    const checklist = updateChecklist(projectId, checklistId, {});
    checklist.items = items.map((item) => ({
      id: item.id || AppUtils.uid('chi'),
      texto: item.texto,
      done: Boolean(item.done)
    }));
    saveDB();
    return checklist.items;
  };

  const getMilestones = (projectId) => {
    const project = findProject(projectId);
    return project ? [...project.hitos] : [];
  };

  const addMilestone = (projectId, milestone) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const newMilestone = {
      id: AppUtils.uid('mil'),
      titulo: 'Nuevo hito',
      fecha: AppUtils.toISODate(new Date()),
      nota: '',
      ...milestone
    };
    project.hitos.push(newMilestone);
    saveDB();
    addActivity('hito', `Hito añadido "${newMilestone.titulo}"`);
    return newMilestone;
  };

  const updateMilestone = (projectId, milestoneId, updates) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    const milestone = project.hitos.find((item) => item.id === milestoneId);
    if (!milestone) throw new Error('Hito no encontrado');
    Object.assign(milestone, updates);
    saveDB();
    return milestone;
  };

  const deleteMilestone = (projectId, milestoneId) => {
    const project = findProject(projectId);
    if (!project) throw new Error('Proyecto no encontrado');
    project.hitos = project.hitos.filter((item) => item.id !== milestoneId);
    db.calendarEvents = db.calendarEvents.filter((event) => event.id !== milestoneId);
    saveDB();
    return true;
  };

  const addCalendarEvent = (event) => {
    const newEvent = {
      id: AppUtils.uid('cal'),
      titulo: 'Nuevo evento',
      fecha: AppUtils.toISODate(new Date()),
      tipo: 'evento',
      etiquetas: [],
      ...event
    };
    db.calendarEvents.push(newEvent);
    saveDB();
    addActivity('calendario', `Evento añadido "${newEvent.titulo}"`);
    return newEvent;
  };

  const updateCalendarEvent = (eventId, updates) => {
    const event = db.calendarEvents.find((item) => item.id === eventId);
    if (!event) throw new Error('Evento no encontrado');
    Object.assign(event, updates);
    saveDB();
    return event;
  };

  const deleteCalendarEvent = (eventId) => {
    const index = db.calendarEvents.findIndex((item) => item.id === eventId);
    if (index === -1) return false;
    db.calendarEvents.splice(index, 1);
    saveDB();
    return true;
  };

  const getCalendarEvents = (filters = {}) => {
    const from = filters.from;
    const to = filters.to;
    const proyectoId = filters.proyectoId;
    const etiquetas = filters.etiquetas || [];
    return db.calendarEvents.filter((event) => {
      const eventDate = AppUtils.parseDate(event.fecha);
      if (from && eventDate < AppUtils.parseDate(from)) return false;
      if (to && eventDate > AppUtils.parseDate(to)) return false;
      if (proyectoId && event.proyectoId !== proyectoId) return false;
      if (etiquetas.length) {
        const eventTags = event.etiquetas || [];
        const includeAll = etiquetas.every((tag) => eventTags.indexOf(tag) !== -1);
        if (!includeAll) return false;
      }
      return true;
    });
  };
  const getInventory = () => [...db.inventory];

  const addItem = (item) => {
    const newItem = {
      id: AppUtils.uid('inv'),
      nombre: '',
      categoria: '',
      sku: `SKU-${AppUtils.uid().slice(-4).toUpperCase()}`,
      stock: 0,
      stockMin: 0,
      precioCompra: 0,
      precioVenta: 0,
      proveedor: '',
      notas: '',
      ...item
    };
    db.inventory.push(newItem);
    saveDB();
    addActivity('inventario', `Artículo añadido "${newItem.nombre || newItem.sku}"`);
    return newItem;
  };

  const updateItem = (itemId, updates) => {
    const item = db.inventory.find((entry) => entry.id === itemId);
    if (!item) throw new Error('Artículo no encontrado');
    Object.assign(item, updates);
    saveDB();
    notify('inventory:update', { itemId, updates });
    return item;
  };

  const deleteItem = (itemId) => {
    const index = db.inventory.findIndex((entry) => entry.id === itemId);
    if (index === -1) return false;
    const [removed] = db.inventory.splice(index, 1);
    saveDB();
    addActivity('inventario', `Artículo eliminado "${removed.nombre}"`);
    return true;
  };

  const adjustStock = (sku, delta, options = {}) => {
    const item = db.inventory.find((entry) => entry.sku === sku);
    if (!item) throw new Error('Artículo no encontrado');
    item.stock = Math.max(0, item.stock + Number(delta || 0));
    saveDB();
    addActivity('inventario', `Stock ajustado (${delta > 0 ? '+' : ''}${delta}) para ${item.nombre}`);
    if (options.transaction) {
      const { tipo = delta >= 0 ? 'ingreso' : 'gasto', categoria = 'COGS', concepto, importe, proyectoId } =
        options.transaction;
        addTransaction({
          tipo,
          categoria,
          concepto: concepto || `Ajuste stock ${item.nombre}`,
          fecha: AppUtils.toISODate(new Date()),
          importe: Number(typeof importe === 'number' ? importe : item.precioCompra * Math.abs(delta)),
        proyectoId,
        inventarioSku: item.sku,
        metodo: 'efectivo',
        nota: 'Generada automáticamente desde inventario'
      });
    }
    notify('inventory:stock', { sku, delta });
    return item;
  };

  const getTransactions = () => [...db.transactions];

  const addTransaction = (txn) => {
    const newTxn = {
      id: AppUtils.uid('txn'),
      tipo: 'gasto',
      categoria: 'Otros',
      concepto: '',
      fecha: AppUtils.toISODate(new Date()),
      importe: 0,
      proyectoId: undefined,
      inventarioSku: undefined,
      metodo: 'efectivo',
      nota: '',
      ...txn
    };
    db.transactions.push(newTxn);
    saveDB();
    addActivity('finanzas', `Transacción registrada "${newTxn.concepto}"`);
    return newTxn;
  };

  const updateTransaction = (txnId, updates) => {
    const txn = db.transactions.find((entry) => entry.id === txnId);
    if (!txn) throw new Error('Transacción no encontrada');
    Object.assign(txn, updates);
    saveDB();
    notify('finance:update', { txnId, updates });
    return txn;
  };

  const deleteTransaction = (txnId) => {
    const index = db.transactions.findIndex((entry) => entry.id === txnId);
    if (index === -1) return false;
    db.transactions.splice(index, 1);
    saveDB();
    return true;
  };
  const getBudgets = () => [...db.budgets];

  const addBudget = (budget) => {
    const newBudget = {
      id: AppUtils.uid('bdg'),
      nombre: '',
      periodo: 'mensual',
      limite: 0,
      categoria: undefined,
      ...budget
    };
    db.budgets.push(newBudget);
    saveDB();
    return newBudget;
  };

  const updateBudget = (budgetId, updates) => {
    const budget = db.budgets.find((entry) => entry.id === budgetId);
    if (!budget) throw new Error('Presupuesto no encontrado');
    Object.assign(budget, updates);
    saveDB();
    return budget;
  };

  const deleteBudget = (budgetId) => {
    db.budgets = db.budgets.filter((entry) => entry.id !== budgetId);
    saveDB();
    return true;
  };

  const getMonthlySummary = (months = 6) => {
    const ranges = AppUtils.getMonthRange(months);
    return ranges.map(({ date, label }) => {
      const month = date.getMonth();
      const year = date.getFullYear();
        const entries = db.transactions.filter((txn) => {
          const txnDate = AppUtils.parseDate(txn.fecha);
          return txnDate && txnDate.getMonth() === month && txnDate.getFullYear() === year;
        });
      const ingresos = AppUtils.sumBy(
        entries.filter((txn) => txn.tipo === 'ingreso'),
        (txn) => txn.importe
      );
      const gastos = AppUtils.sumBy(
        entries.filter((txn) => txn.tipo === 'gasto'),
        (txn) => txn.importe
      );
      return { label, ingresos, gastos, beneficio: ingresos - gastos };
    });
  };

  const getCategorySummary = () => {
    const groups = AppUtils.groupBy(db.transactions, 'categoria');
    return Object.entries(groups).map(([categoria, items]) => ({
      categoria,
      ingresos: AppUtils.sumBy(items.filter((txn) => txn.tipo === 'ingreso'), (txn) => txn.importe),
      gastos: AppUtils.sumBy(items.filter((txn) => txn.tipo === 'gasto'), (txn) => txn.importe)
    }));
  };

  const getCashflowSeries = () => {
    const sorted = AppUtils.sortBy(db.transactions, (txn) => AppUtils.parseDate(txn.fecha));
    let balance = 0;
    return sorted.map((txn) => {
      balance += txn.tipo === 'ingreso' ? txn.importe : -txn.importe;
      return {
        fecha: txn.fecha,
        balance,
        concepto: txn.concepto,
        tipo: txn.tipo
      };
    });
  };

  const getCOGSSummary = () =>
    AppUtils.sumBy(db.transactions.filter((txn) => txn.categoria === 'COGS'), (txn) => txn.importe);

  const getDashboardKPIs = () => {
    const fases = ['Idea', 'Planificación', 'Diseño', 'Implementación', 'Lanzamiento', 'Mantenimiento'];
    const proyectosPorFase = fases.map((fase) => ({
      fase,
      total: db.projects.filter((project) => project.fase === fase).length
    }));

    const hoy = AppUtils.toISODate(new Date());
    const semana = AppUtils.toISODate(AppUtils.addDays(new Date(), 7));
    const pendientes = [];
    db.projects.forEach((project) => {
      project.tareas.forEach((task) => {
        if (task.estado !== 'hecha') pendientes.push(task);
      });
    });
    const pendientesHoy = pendientes.filter((task) => task.fechaLimite === hoy).length;
    const pendientesSemana = pendientes.filter(
      (task) => task.fechaLimite >= hoy && task.fechaLimite <= semana
    ).length;

    const proximosHitos = db.projects
      .flatMap((project) =>
        project.hitos
          .filter((hito) => AppUtils.parseDate(hito.fecha) >= AppUtils.parseDate(hoy))
          .map((hito) => ({ ...hito, proyecto: project.nombre }))
      )
      .sort((a, b) => (a.fecha > b.fecha ? 1 : -1))
      .slice(0, 3);

    const stockBajo = db.inventory.filter((item) => item.stock <= item.stockMin);
    const resumenMes = getMonthlySummary(1)[0] || { ingresos: 0, gastos: 0, beneficio: 0 };
    const beneficioAcumulado = AppUtils.sumBy(getMonthlySummary(12), (item) => item.beneficio);

    return {
      proyectosPorFase,
      pendientesHoy,
      pendientesSemana,
      proximosHitos,
      stockBajo,
      balanceMes: resumenMes.ingresos - resumenMes.gastos,
      beneficioAcumulado
    };
  };

  const getActivityLog = () => [...db.activityLog];

  const getSettings = () => ({ ...db.settings });

  const updateSettings = (updates) => {
    db.settings = { ...db.settings, ...updates };
    saveDB();
    notify('settings:update', { ...db.settings });
    return getSettings();
  };

  // Shipments repository
  const normaliseShipment = (shipment) => {
    const copy = JSON.parse(JSON.stringify(shipment));
    copy.costes = copy.costes || {};
    copy.costes.moneda = copy.costes.moneda || 'EUR';
    if (!copy.vinculos) copy.vinculos = { transaccionId: [] };
    if (!copy.vinculos.transaccionId) copy.vinculos.transaccionId = [];
    return copy;
  };

  const getShipments = () => db.shipments.map((shipment) => normaliseShipment(shipment));

  const addShipment = (shipment) => {
    const base = normaliseShipment({
      id: AppUtils.uid('shp'),
      plataforma: 'Venta directa',
      transportista: 'Otro',
      estado: 'pendiente',
      creadoEn: new Date().toISOString(),
      destinatario: {
        nombre: '',
        direccion: '',
        ciudad: '',
        cp: '',
        telefono: ''
      },
      tracking: '',
      items: [],
      costes: { moneda: 'EUR' },
      vinculos: { transaccionId: [] },
      notas: '',
      ...shipment
    });
    db.shipments.push(base);
    saveDB();
    addActivity('envio', `Nuevo envio (${base.plataforma})`);
    return normaliseShipment(base);
  };

  const addShipments = (shipments) => {
    if (!Array.isArray(shipments)) return [];
    return shipments.map((shipment) => addShipment(shipment));
  };

  const updateShipment = (id, patch) => {
    const shipment = db.shipments.find((entry) => entry.id === id);
    if (!shipment) throw new Error('Envio no encontrado');
    Object.assign(shipment, patch);
    if (!shipment.costes) shipment.costes = {};
    if (!shipment.costes.moneda) shipment.costes.moneda = 'EUR';
    if (!shipment.vinculos) shipment.vinculos = { transaccionId: [] };
    if (!shipment.vinculos.transaccionId) shipment.vinculos.transaccionId = [];
    saveDB();
    notify('shipment:update', { id, patch });
    return normaliseShipment(shipment);
  };

  const deleteShipment = (id) => {
    const index = db.shipments.findIndex((entry) => entry.id === id);
    if (index === -1) return false;
    const [removed] = db.shipments.splice(index, 1);
    saveDB();
    addActivity('envio', `Envio eliminado (${removed.tracking || removed.destinatario?.nombre || removed.id})`);
    return true;
  };

  const findShipmentByStatus = (estado) =>
    db.shipments.filter((shipment) => shipment.estado === estado).map((shipment) => normaliseShipment(shipment));

  const findShipmentByPlatform = (plataforma) =>
    db.shipments
      .filter((shipment) => shipment.plataforma === plataforma)
      .map((shipment) => normaliseShipment(shipment));

  loadDB();

  return {
    loadDB,
    saveDB,
    exportJSON,
    importJSON,
    resetDB,
    subscribe,
    getSnapshot,
    getProjects,
    addProject,
    updateProject,
    deleteProject,
    duplicateProject,
    getTasks,
    addTask,
    updateTask,
    deleteTask,
    toggleSubtask,
    setTaskSubtasks,
    getChecklists,
    addChecklist,
    updateChecklist,
    deleteChecklist,
    setChecklistItems,
    getMilestones,
    addMilestone,
    updateMilestone,
    deleteMilestone,
    addCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    getCalendarEvents,
    getInventory,
    addItem,
    updateItem,
    deleteItem,
    adjustStock,
    getTransactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    getBudgets,
    addBudget,
    updateBudget,
    deleteBudget,
    getMonthlySummary,
    getCategorySummary,
    getCashflowSeries,
    getCOGSSummary,
    getDashboardKPIs,
    getActivityLog,
    getSettings,
    updateSettings,
    getShipments,
    addShipment,
    addShipments,
    updateShipment,
    deleteShipment,
    findByStatus: findShipmentByStatus,
    findByPlatform: findShipmentByPlatform
  };
})();

window.AppState = AppState;
