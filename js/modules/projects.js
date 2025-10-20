/* global AppState, AppUtils, AppUI */
const ProjectsModule = (() => {
  const phases = ['Idea', 'Planificación', 'Diseño', 'Implementación', 'Lanzamiento', 'Mantenimiento'];
  const priorities = ['Alta', 'Media', 'Baja'];

  const state = {
    filters: {
      text: '',
      fase: 'todas',
      prioridad: 'todas',
      etiqueta: '',
      desde: '',
      hasta: ''
    },
    view: 'list',
    selectedProjectId: null,
    activeTab: 'resumen',
    taskFilters: {
      text: '',
      estado: 'todos'
    }
  };

  let containerRef = null;
  let tableInstance = null;

  const init = () => {};

  const getProjectsFiltered = () => {
    const projects = AppState.getProjects();
    const { text, fase, prioridad, etiqueta, desde, hasta } = state.filters;
    const normalized = AppUtils.sanitizeString(text);
    const tagNormalized = AppUtils.sanitizeString(etiqueta);
    return projects.filter((project) => {
      if (normalized) {
        const hayCoincidencia =
          AppUtils.sanitizeString(project.nombre).includes(normalized) ||
          AppUtils.sanitizeString(project.descripcion).includes(normalized) ||
          project.etiquetas.some((tag) => AppUtils.sanitizeString(tag).includes(normalized));
        if (!hayCoincidencia) return false;
      }
      if (fase !== 'todas' && project.fase !== fase) return false;
      if (prioridad !== 'todas' && project.prioridad !== prioridad) return false;
      if (tagNormalized && !project.etiquetas.some((tag) => AppUtils.sanitizeString(tag).includes(tagNormalized)))
        return false;
      if (desde && project.fechaInicio < desde) return false;
      if (hasta && project.fechaFinObjetivo > hasta) return false;
      return true;
    });
  };

  const renderList = (container) => {
    container.innerHTML = '';
    const page = document.createElement('section');
    page.className = 'page';

    const header = document.createElement('div');
    header.className = 'page-header';
    header.innerHTML = `
      <h1 class="page-title">Proyectos</h1>
      <div class="actions-group">
        <button id="newProjectBtn">Nuevo proyecto</button>
        <button class="outline-button" id="exportAllProjectsBtn">Exportar JSON</button>
      </div>
    `;
    page.appendChild(header);

    const filters = document.createElement('div');
    filters.className = 'card filter-bar';
    filters.innerHTML = `
      <input type="search" id="projectFilterText" placeholder="Buscar por nombre, descripción o etiqueta">
      <select id="projectFilterPhase">
        <option value="todas">Todas las fases</option>
        ${phases.map((fase) => `<option value="${fase}">${fase}</option>`).join('')}
      </select>
      <select id="projectFilterPriority">
        <option value="todas">Todas las prioridades</option>
        ${priorities.map((p) => `<option value="${p}">${p}</option>`).join('')}
      </select>
      <input type="text" id="projectFilterTag" placeholder="Etiqueta">
      <input type="date" id="projectFilterFrom">
      <input type="date" id="projectFilterTo">
    `;
    page.appendChild(filters);

    const tableContainer = document.createElement('div');
    page.appendChild(tableContainer);
    container.appendChild(page);

    const updateFilters = () => {
      state.filters.text = document.getElementById('projectFilterText').value;
      state.filters.fase = document.getElementById('projectFilterPhase').value;
      state.filters.prioridad = document.getElementById('projectFilterPriority').value;
      state.filters.etiqueta = document.getElementById('projectFilterTag').value;
      state.filters.desde = document.getElementById('projectFilterFrom').value;
      state.filters.hasta = document.getElementById('projectFilterTo').value;
      if (tableInstance) {
        tableInstance.setData(getProjectsFiltered());
      }
    };

    filters.querySelectorAll('input, select').forEach((input) => {
      if (input.type === 'search' || input.type === 'text') {
        input.addEventListener('keyup', AppUtils.debounce(updateFilters, 220));
      } else {
        input.addEventListener('change', updateFilters);
      }
    });

    tableInstance = AppUI.renderTable(
      tableContainer,
      getProjectsFiltered(),
      [
        { key: 'nombre', label: 'Proyecto', sortable: true },
        { key: 'fase', label: 'Fase', sortable: true },
        { key: 'prioridad', label: 'Prioridad', sortable: true },
        {
          key: 'fechaInicio',
          label: 'Inicio',
          sortable: true,
          formatter: (value) => AppUtils.formatDate(value)
        },
        {
          key: 'fechaFinObjetivo',
          label: 'Objetivo',
          sortable: true,
          formatter: (value) => AppUtils.formatDate(value)
        },
        {
          key: 'etiquetas',
          label: 'Etiquetas',
          formatter: (value) =>
            (value || [])
              .map((tag) => `<span class="pill">${tag}</span>`)
              .join('&nbsp;')
        },
        {
          key: 'acciones',
          label: 'Acciones',
          formatter: (_, row) =>
            `<div class="flex">
              <button class="outline-button" data-project-action="view" data-project-id="${row.id}">Ver</button>
              <button class="outline-button" data-project-action="duplicate" data-project-id="${row.id}">Duplicar</button>
              <button class="outline-button" data-project-action="export" data-project-id="${row.id}">Exportar</button>
            </div>`
        }
      ],
      {
        defaultSortKey: 'nombre',
        pageSize: 7,
        onRendered: ({ total }) => {
          if (!total) {
            AppUI.renderEmptyState(tableContainer, {
              title: 'Aún no hay proyectos',
              description: 'Crea tu primer proyecto para comenzar.',
              action: { label: 'Nuevo proyecto', onClick: () => openProjectForm() }
            });
          }
        }
      }
    );

    tableContainer.addEventListener('click', (event) => {
      const actionBtn = event.target.closest('[data-project-action]');
      if (!actionBtn) return;
      const projectId = actionBtn.dataset.projectId;
      const action = actionBtn.dataset.projectAction;
      if (action === 'view') {
        state.selectedProjectId = projectId;
        state.view = 'detail';
        state.activeTab = 'resumen';
        render(containerRef);
      } else if (action === 'duplicate') {
        AppState.duplicateProject(projectId);
        AppUI.toast('Proyecto duplicado', { type: 'success' });
        tableInstance.setData(getProjectsFiltered());
      } else if (action === 'export') {
        const project = AppState.getProjects().find((item) => item.id === projectId);
        if (project) {
          AppUtils.downloadFile(`${project.nombre.replace(/\s+/g, '_')}.json`, JSON.stringify(project, null, 2));
          AppUI.toast('Proyecto exportado', { type: 'success' });
        }
      }
    });

    page.querySelector('#newProjectBtn').addEventListener('click', () => openProjectForm());
    page.querySelector('#exportAllProjectsBtn').addEventListener('click', () => {
      AppUtils.downloadFile('proyectos.json', JSON.stringify(AppState.getProjects(), null, 2));
      AppUI.toast('Proyectos exportados', { type: 'success' });
    });
  };

  const renderDetail = (container) => {
    const project = AppState.getProjects().find((item) => item.id === state.selectedProjectId);
    if (!project) {
      state.view = 'list';
      render(container);
      return;
    }
    container.innerHTML = '';
    const page = document.createElement('section');
    page.className = 'page';

    const header = document.createElement('div');
    header.className = 'page-header';
    header.innerHTML = `
      <div class="flex align-center">
        <button class="outline-button" id="backToProjectsBtn">Volver</button>
        <h1 class="page-title">${project.nombre}</h1>
        <span class="badge">${project.fase}</span>
      </div>
      <div class="actions-group">
        <button class="outline-button" id="duplicateProjectBtn">Duplicar</button>
        <button class="outline-button" id="exportProjectBtn">Exportar</button>
        <label for="importProjectInput" class="outline-button" role="button">Importar</label>
        <input id="importProjectInput" type="file" accept="application/json" class="hidden">
        <button class="outline-button" id="deleteProjectBtn">Eliminar</button>
      </div>
    `;
    page.appendChild(header);

    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    tabs.innerHTML = `
      <div class="tablist" role="tablist">
        <button class="tab" data-tab="resumen" role="tab">Resumen</button>
        <button class="tab" data-tab="kanban" role="tab">Fases & Kanban</button>
        <button class="tab" data-tab="tareas" role="tab">Tareas</button>
        <button class="tab" data-tab="checklists" role="tab">Checklists</button>
        <button class="tab" data-tab="hitos" role="tab">Hitos</button>
      </div>
      <div class="card" id="projectTabContent"></div>
    `;
    page.appendChild(tabs);
    container.appendChild(page);

    const tabContent = () => document.getElementById('projectTabContent');

    const updateTabsUI = () => {
      tabs.querySelectorAll('.tab').forEach((tabButton) => {
        const isActive = tabButton.dataset.tab === state.activeTab;
        tabButton.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      const target = tabContent();
      target.innerHTML = '';
      if (state.activeTab === 'resumen') renderTabResumen(project, target);
      if (state.activeTab === 'kanban') renderTabKanban(project, target);
      if (state.activeTab === 'tareas') renderTabTareas(project, target);
      if (state.activeTab === 'checklists') renderTabChecklists(project, target);
      if (state.activeTab === 'hitos') renderTabHitos(project, target);
    };
    updateTabsUI();

    tabs.querySelectorAll('.tab').forEach((tabButton) => {
      tabButton.addEventListener('click', () => {
        state.activeTab = tabButton.dataset.tab;
        updateTabsUI();
      });
    });

    header.querySelector('#backToProjectsBtn').addEventListener('click', () => {
      state.view = 'list';
      render(container);
    });
    header.querySelector('#duplicateProjectBtn').addEventListener('click', () => {
      AppState.duplicateProject(project.id);
      AppUI.toast('Proyecto duplicado', { type: 'success' });
    });
    header.querySelector('#exportProjectBtn').addEventListener('click', () => {
      AppUtils.downloadFile(`${project.nombre.replace(/\s+/g, '_')}.json`, JSON.stringify(project, null, 2));
    });
    header.querySelector('#deleteProjectBtn').addEventListener('click', async () => {
      const confirmed = await AppUI.confirmDialog({
        title: 'Eliminar proyecto',
        message: 'Esta acción no se puede deshacer. ¿Deseas continuar?',
        confirmText: 'Eliminar',
        destructive: true
      });
      if (confirmed) {
        AppState.deleteProject(project.id);
        AppUI.toast('Proyecto eliminado', { type: 'success' });
        state.view = 'list';
        render(container);
      }
    });
    header.querySelector('#importProjectInput').addEventListener('change', async (event) => {
      const [file] = event.target.files;
      if (!file) return;
      try {
        const text = await AppUtils.readFileAsText(file);
        const parsed = JSON.parse(text);
        delete parsed.id;
        const nuevo = AppState.addProject(parsed);
        AppUI.toast('Proyecto importado', { type: 'success' });
        state.selectedProjectId = nuevo.id;
        state.activeTab = 'resumen';
        render(containerRef);
      } catch (error) {
        AppUI.toast('Error al importar el proyecto', { type: 'error' });
      } finally {
        event.target.value = '';
      }
    });
  };

  const renderTabResumen = (project, container) => {
    container.innerHTML = `
      <div class="grid-2">
        <div class="stack">
          <h3>Detalles</h3>
          <p>${project.descripcion || 'Sin descripción'}</p>
          <div class="flex flex-wrap">
            ${project.etiquetas.map((tag) => `<span class="tag">${tag}</span>`).join('') || '<span class="text-muted">Sin etiquetas</span>'}
          </div>
          <div class="flex flex-wrap text-small text-muted">
            <span>Prioridad: ${project.prioridad}</span>
            <span> | Inicio: ${AppUtils.formatDate(project.fechaInicio)}</span>
            <span> | Objetivo: ${AppUtils.formatDate(project.fechaFinObjetivo)}</span>
          </div>
        </div>
        <div class="stack">
          <h3>Acciones</h3>
          <div class="flex flex-wrap">
            <button id="editProjectBtn">Editar proyecto</button>
            <button class="outline-button" id="addTaskBtn">Nueva tarea</button>
            <button class="outline-button" id="addChecklistBtn">Nueva checklist</button>
            <button class="outline-button" id="addMilestoneBtn">Nuevo hito</button>
          </div>
        </div>
      </div>
    `;
    container.querySelector('#editProjectBtn').addEventListener('click', () => openProjectForm(project));
    container.querySelector('#addTaskBtn').addEventListener('click', () => openTaskForm(project));
    container.querySelector('#addChecklistBtn').addEventListener('click', () => openChecklistForm(project));
    container.querySelector('#addMilestoneBtn').addEventListener('click', () => openMilestoneForm(project));
  };

  const renderTabKanban = (project, container) => {
    container.innerHTML = '';
    const board = document.createElement('div');
    board.className = 'kanban';

    const card = document.createElement('div');
    card.className = 'kanban-card';
    card.draggable = true;
    card.dataset.projectId = project.id;
    card.innerHTML = `
      <strong>${project.nombre}</strong>
      <span class="text-small text-muted">${project.tareas.length} tareas · ${project.checklists.length} checklists</span>
    `;
    card.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData('text/plain', project.id);
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));

    phases.forEach((fase) => {
      const column = document.createElement('div');
      column.className = 'kanban__column';
      column.dataset.fase = fase;
      column.innerHTML = `
        <div class="kanban__header">
          <span>${fase}</span>
          <span class="badge badge--success">${project.fase === fase ? 'Actual' : ''}</span>
        </div>
        <div class="kanban__list" data-drop-zone="${fase}"></div>
      `;
      const list = column.querySelector('.kanban__list');
      list.addEventListener('dragover', (event) => {
        event.preventDefault();
        list.classList.add('dragover');
      });
      list.addEventListener('dragleave', () => list.classList.remove('dragover'));
      list.addEventListener('drop', (event) => {
        event.preventDefault();
        list.classList.remove('dragover');
        const projectId = event.dataTransfer.getData('text/plain');
        if (projectId === project.id) {
          AppState.updateProject(project.id, { fase });
          AppUI.toast(`Proyecto movido a ${fase}`, { type: 'success' });
          state.activeTab = 'kanban';
          render(containerRef);
        }
      });
      if (project.fase === fase) {
        list.appendChild(card);
      }
      board.appendChild(column);
    });
    container.appendChild(board);
  };

  const renderTabTareas = (project, container) => {
    container.innerHTML = '';
    const toolbar = document.createElement('div');
    toolbar.className = 'flex align-center';
    toolbar.innerHTML = `
      <input type="search" id="taskFilterText" placeholder="Buscar tareas">
      <select id="taskFilterEstado">
        <option value="todos">Todos los estados</option>
        <option value="pendiente">Pendiente</option>
        <option value="en_progreso">En progreso</option>
        <option value="hecha">Hecha</option>
      </select>
      <button id="newTaskBtn">Nueva tarea</button>
    `;
    container.appendChild(toolbar);

    const listContainer = document.createElement('div');
    container.appendChild(listContainer);

    const applyTaskFilters = () => {
      const filters = state.taskFilters;
      const filtered = project.tareas.filter((task) => {
        if (filters.text && !AppUtils.sanitizeString(task.titulo).includes(AppUtils.sanitizeString(filters.text)))
          return false;
        if (filters.estado !== 'todos' && task.estado !== filters.estado) return false;
        return true;
      });
      return filtered;
    };

    const renderTasksTable = () => {
      listContainer.innerHTML = '';
      AppUI.renderTable(
        listContainer,
        applyTaskFilters(),
        [
          { key: 'titulo', label: 'Título', sortable: true },
          { key: 'estado', label: 'Estado', sortable: true },
          { key: 'prioridad', label: 'Prioridad', sortable: true },
          {
            key: 'fechaLimite',
            label: 'Fecha límite',
            formatter: (value) => (value ? AppUtils.formatDate(value) : '—')
          },
          { key: 'responsable', label: 'Responsable' },
          {
            key: 'subtareas',
            label: 'Subtareas',
            formatter: (_, row) => `${row.subtareas.filter((sub) => sub.done).length}/${row.subtareas.length}`
          },
          {
            key: 'acciones',
            label: 'Acciones',
            formatter: (_, row) =>
              `<div class="flex">
                <button class="outline-button" data-task-action="edit" data-task-id="${row.id}">Editar</button>
                <button class="outline-button" data-task-action="delete" data-task-id="${row.id}">Eliminar</button>
              </div>`
          }
        ],
        { pageSize: 8 }
      );
    };
    renderTasksTable();

    toolbar.querySelector('#taskFilterText').value = state.taskFilters.text;
    toolbar.querySelector('#taskFilterEstado').value = state.taskFilters.estado;

    toolbar.querySelector('#taskFilterText').addEventListener(
      'keyup',
      AppUtils.debounce((event) => {
        state.taskFilters.text = event.target.value;
        renderTasksTable();
      }, 220)
    );
    toolbar.querySelector('#taskFilterEstado').addEventListener('change', (event) => {
      state.taskFilters.estado = event.target.value;
      renderTasksTable();
    });

    toolbar.querySelector('#newTaskBtn').addEventListener('click', () => openTaskForm(project));
    listContainer.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-task-action]');
      if (!btn) return;
      const taskId = btn.dataset.taskId;
      if (btn.dataset.taskAction === 'edit') {
        const task = project.tareas.find((item) => item.id === taskId);
        openTaskForm(project, task);
      } else if (btn.dataset.taskAction === 'delete') {
        AppState.deleteTask(project.id, taskId);
        AppUI.toast('Tarea eliminada', { type: 'success' });
        render(containerRef);
      }
    });
  };

  const renderTabChecklists = (project, container) => {
    container.innerHTML = '';
    const actions = document.createElement('div');
    actions.className = 'flex justify-end';
    actions.innerHTML = `<button id="addChecklistFromTabBtn">Añadir checklist</button>`;
    container.appendChild(actions);

    const lists = document.createElement('div');
    lists.className = 'grid-2';
    container.appendChild(lists);

    if (!project.checklists.length) {
      AppUI.renderEmptyState(lists, {
        title: 'Sin checklists',
        description: 'Crea una checklist para organizar tus tareas.',
        action: { label: 'Crear checklist', onClick: () => openChecklistForm(project) }
      });
      return;
    }

    project.checklists.forEach((checklist) => {
      const card = document.createElement('div');
      card.className = 'card checklist';
      const header = document.createElement('div');
      header.className = 'row-between';
      header.innerHTML = `
        <h3>${checklist.titulo}</h3>
        <div class="flex">
          <button class="outline-button" data-checklist-action="add-item" data-checklist-id="${checklist.id}">Nuevo ítem</button>
          <button class="outline-button" data-checklist-action="mark-all" data-checklist-id="${checklist.id}">Marcar todo</button>
          <button class="outline-button" data-checklist-action="delete-list" data-checklist-id="${checklist.id}">Eliminar</button>
        </div>
      `;
      card.appendChild(header);
      const itemList = document.createElement('div');
      itemList.className = 'checklist__items';
      checklist.items.forEach((item) => {
        const row = document.createElement('label');
        row.className = 'flex align-center';
        row.innerHTML = `
          <input type="checkbox" data-checklist-item="${item.id}" ${item.done ? 'checked' : ''}>
          <span>${item.texto}</span>
          <button class="icon-button" data-checklist-action="delete-item" data-checklist-id="${checklist.id}" data-item-id="${item.id}" aria-label="Eliminar elemento">×</button>
        `;
        row.querySelector('input').addEventListener('change', (event) => {
          item.done = event.target.checked;
          AppState.setChecklistItems(project.id, checklist.id, checklist.items);
        });
        itemList.appendChild(row);
      });
      card.appendChild(itemList);
      lists.appendChild(card);
    });

    actions.querySelector('#addChecklistFromTabBtn').addEventListener('click', () => openChecklistForm(project));

    lists.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-checklist-action]');
      if (!btn) return;
      const checklistId = btn.dataset.checklistId;
      const checklist = project.checklists.find((item) => item.id === checklistId);
      if (!checklist) return;
      const action = btn.dataset.checklistAction;
      if (action === 'add-item') {
        const texto = prompt('Texto del ítem');
        if (texto) {
          checklist.items.push({ id: AppUtils.uid('chi'), texto, done: false });
          AppState.setChecklistItems(project.id, checklist.id, checklist.items);
          render(containerRef);
        }
      } else if (action === 'mark-all') {
        checklist.items = checklist.items.map((item) => ({ ...item, done: true }));
        AppState.setChecklistItems(project.id, checklist.id, checklist.items);
        render(containerRef);
      } else if (action === 'delete-list') {
        AppState.deleteChecklist(project.id, checklist.id);
        render(containerRef);
      } else if (action === 'delete-item') {
        const itemId = btn.dataset.itemId;
        checklist.items = checklist.items.filter((item) => item.id !== itemId);
        AppState.setChecklistItems(project.id, checklist.id, checklist.items);
        render(containerRef);
      }
    });
  };

  const renderTabHitos = (project, container) => {
    container.innerHTML = '';
    const header = document.createElement('div');
    header.className = 'flex justify-end';
    header.innerHTML = `<button id="addMilestoneFromTabBtn">Añadir hito</button>`;
    container.appendChild(header);

    const list = document.createElement('div');
    list.className = 'timeline';
    container.appendChild(list);

    if (!project.hitos.length) {
      AppUI.renderEmptyState(list, {
        title: 'Sin hitos',
        description: 'Registra hitos clave para seguir el progreso.',
        action: { label: 'Nuevo hito', onClick: () => openMilestoneForm(project) }
      });
      return;
    }

    project.hitos
      .slice()
      .sort((a, b) => (a.fecha > b.fecha ? 1 : -1))
      .forEach((hito) => {
        const item = document.createElement('div');
        item.className = 'timeline__item';
        item.innerHTML = `
          <div class="row-between">
            <div>
              <strong>${hito.titulo}</strong>
              <span class="text-small text-muted">${AppUtils.formatDate(hito.fecha)}</span>
              <p class="text-small">${hito.nota || ''}</p>
            </div>
            <div class="flex">
              <button class="outline-button" data-milestone-action="calendar" data-milestone-id="${hito.id}">Añadir al calendario</button>
              <button class="outline-button" data-milestone-action="delete" data-milestone-id="${hito.id}">Eliminar</button>
            </div>
          </div>
        `;
        list.appendChild(item);
      });

    header.querySelector('#addMilestoneFromTabBtn').addEventListener('click', () => openMilestoneForm(project));

    list.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-milestone-action]');
      if (!btn) return;
      const milestoneId = btn.dataset.milestoneId;
      if (btn.dataset.milestoneAction === 'calendar') {
        const milestone = project.hitos.find((item) => item.id === milestoneId);
        AppState.addCalendarEvent({
          titulo: `${milestone.titulo} · ${project.nombre}`,
          fecha: milestone.fecha,
          tipo: 'hito',
          proyectoId: project.id
        });
        AppUI.toast('Hito añadido al calendario', { type: 'success' });
      } else if (btn.dataset.milestoneAction === 'delete') {
        AppState.deleteMilestone(project.id, milestoneId);
        render(containerRef);
      }
    });
  };

  const render = (container) => {
    containerRef = container;
    if (state.view === 'detail' && !AppState.getProjects().some((p) => p.id === state.selectedProjectId)) {
      state.view = 'list';
    }
    if (state.view === 'list') {
      renderList(container);
    } else {
      renderDetail(container);
    }
  };

  const openProjectForm = (project = null) => {
    const isEdit = Boolean(project);
    const form = document.createElement('form');
    form.className = 'form-grid';
    const projectData = project || {};
    const projectTagsValue = projectData.etiquetas ? projectData.etiquetas.join(', ') : '';
    form.innerHTML = `
      <div class="form-group">
        <label for="projectName">Nombre</label>
        <input id="projectName" name="nombre" required value="${projectData.nombre || ''}">
      </div>
      <div class="form-group">
        <label for="projectDesc">Descripción</label>
        <textarea id="projectDesc" name="descripcion" rows="3">${projectData.descripcion || ''}</textarea>
      </div>
      <div class="form-group">
        <label for="projectTags">Etiquetas (separadas por coma)</label>
        <input id="projectTags" name="etiquetas" value="${projectTagsValue}">
      </div>
      <div class="form-group">
        <label for="projectPhase">Fase</label>
        <select id="projectPhase" name="fase">
          ${phases
            .map((fase) => `<option value="${fase}" ${projectData.fase === fase ? 'selected' : ''}>${fase}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="projectPriority">Prioridad</label>
        <select id="projectPriority" name="prioridad">
          ${priorities
            .map(
              (prio) =>
                `<option value="${prio}" ${projectData.prioridad === prio ? 'selected' : ''}>${prio}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="projectStart">Fecha de inicio</label>
        <input type="date" id="projectStart" name="fechaInicio" value="${projectData.fechaInicio || ''}">
      </div>
      <div class="form-group">
        <label for="projectEnd">Fecha fin objetivo</label>
        <input type="date" id="projectEnd" name="fechaFinObjetivo" value="${projectData.fechaFinObjetivo || ''}">
      </div>
    `;
    const { close } = AppUI.createModal({
      title: isEdit ? 'Editar proyecto' : 'Nuevo proyecto',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Guardar',
          onClick: () => {
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());
            payload.etiquetas = payload.etiquetas
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean);
            if (!payload.fechaInicio) payload.fechaInicio = AppUtils.toISODate(new Date());
            if (!payload.fechaFinObjetivo) payload.fechaFinObjetivo = AppUtils.toISODate(AppUtils.addDays(new Date(), 30));
            if (isEdit) {
              AppState.updateProject(project.id, payload);
              AppUI.toast('Proyecto actualizado', { type: 'success' });
              state.selectedProjectId = project.id;
              render(containerRef);
            } else {
              const newProject = AppState.addProject(payload);
              AppUI.toast('Proyecto creado', { type: 'success' });
              state.selectedProjectId = newProject.id;
              state.view = 'detail';
              render(containerRef);
            }
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  const openTaskForm = (project, task = null) => {
    const isEdit = Boolean(task);
    const taskData = task || {};
    const taskTagsValue = taskData.etiquetas ? taskData.etiquetas.join(', ') : '';
    const form = document.createElement('form');
    form.className = 'form-grid';
    form.innerHTML = `
      <div class="form-group">
        <label for="taskTitle">Título</label>
        <input id="taskTitle" name="titulo" required value="${taskData.titulo || ''}">
      </div>
      <div class="form-group">
        <label for="taskDesc">Descripción</label>
        <textarea id="taskDesc" name="descripcion" rows="3">${taskData.descripcion || ''}</textarea>
      </div>
      <div class="form-group">
        <label for="taskEstado">Estado</label>
        <select id="taskEstado" name="estado">
          <option value="pendiente" ${taskData.estado === 'pendiente' ? 'selected' : ''}>Pendiente</option>
          <option value="en_progreso" ${taskData.estado === 'en_progreso' ? 'selected' : ''}>En progreso</option>
          <option value="hecha" ${taskData.estado === 'hecha' ? 'selected' : ''}>Hecha</option>
        </select>
      </div>
      <div class="form-group">
        <label for="taskPri">Prioridad</label>
        <select id="taskPri" name="prioridad">
          ${priorities
            .map(
              (prio) =>
                `<option value="${prio}" ${taskData.prioridad === prio ? 'selected' : ''}>${prio}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="taskDue">Fecha límite</label>
        <input type="date" id="taskDue" name="fechaLimite" value="${taskData.fechaLimite || ''}">
      </div>
      <div class="form-group">
        <label for="taskOwner">Responsable</label>
        <input id="taskOwner" name="responsable" value="${taskData.responsable || ''}">
      </div>
      <div class="form-group">
        <label for="taskTags">Etiquetas (coma)</label>
        <input id="taskTags" name="etiquetas" value="${taskTagsValue}">
      </div>
      <div class="form-group">
        <label>Subtareas</label>
        <div id="subtasksContainer" class="stack"></div>
        <button type="button" class="outline-button" id="addSubtaskBtn">Añadir subtarea</button>
      </div>
    `;

    const subtasksContainer = form.querySelector('#subtasksContainer');
    const subtasks = taskData.subtareas ? taskData.subtareas.map((sub) => ({ ...sub })) : [];

    const renderSubtasks = () => {
      subtasksContainer.innerHTML = '';
      if (!subtasks.length) {
        const info = document.createElement('p');
        info.className = 'text-muted';
        info.textContent = 'Sin subtareas';
        subtasksContainer.appendChild(info);
        return;
      }
      subtasks.forEach((subtask, index) => {
        const row = document.createElement('div');
        row.className = 'flex align-center';
        row.innerHTML = `
          <input type="text" value="${subtask.titulo}" data-index="${index}" style="flex:1;margin-right:0.5rem">
          <label class="text-small"><input type="checkbox" data-index="${index}" ${subtask.done ? 'checked' : ''}> Hecha</label>
          <button type="button" class="icon-button" data-remove-index="${index}">×</button>
        `;
        subtasksContainer.appendChild(row);
      });
    };
    renderSubtasks();

    form.querySelector('#addSubtaskBtn').addEventListener('click', () => {
      subtasks.push({ id: AppUtils.uid('sub'), titulo: 'Nueva subtarea', done: false });
      renderSubtasks();
    });
    subtasksContainer.addEventListener('input', (event) => {
      const index = Number(event.target.dataset.index);
      if (Number.isNaN(index)) return;
      if (event.target.type === 'text') {
        subtasks[index].titulo = event.target.value;
      }
    });
    subtasksContainer.addEventListener('change', (event) => {
      const index = Number(event.target.dataset.index);
      if (Number.isNaN(index)) return;
      if (event.target.type === 'checkbox') {
        subtasks[index].done = event.target.checked;
      }
    });
    subtasksContainer.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-remove-index]');
      if (!btn) return;
      const index = Number(btn.dataset.removeIndex);
      subtasks.splice(index, 1);
      renderSubtasks();
    });

    const { close } = AppUI.createModal({
      title: isEdit ? 'Editar tarea' : 'Nueva tarea',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Guardar',
          onClick: () => {
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());
            payload.etiquetas = payload.etiquetas
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean);
            payload.subtareas = subtasks;
            if (isEdit) {
              AppState.updateTask(project.id, task.id, payload);
              AppUI.toast('Tarea actualizada', { type: 'success' });
            } else {
              AppState.addTask(project.id, payload);
              AppUI.toast('Tarea creada', { type: 'success' });
            }
            render(containerRef);
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  const openChecklistForm = (project) => {
    const form = document.createElement('form');
    form.className = 'form-grid';
    form.innerHTML = `
      <div class="form-group">
        <label for="checklistTitle">Título</label>
        <input id="checklistTitle" name="titulo" required>
      </div>
    `;
    const { close } = AppUI.createModal({
      title: 'Nueva checklist',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Guardar',
          onClick: () => {
            const titulo = form.querySelector('#checklistTitle').value.trim();
            if (!titulo) return;
            AppState.addChecklist(project.id, { titulo, items: [] });
            AppUI.toast('Checklist creada', { type: 'success' });
            render(containerRef);
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  const openMilestoneForm = (project, milestone = null) => {
    const isEdit = Boolean(milestone);
    const milestoneData = milestone || {};
    const form = document.createElement('form');
    form.className = 'form-grid';
    form.innerHTML = `
      <div class="form-group">
        <label for="milestoneTitle">Título</label>
        <input id="milestoneTitle" name="titulo" required value="${milestoneData.titulo || ''}">
      </div>
      <div class="form-group">
        <label for="milestoneDate">Fecha</label>
        <input id="milestoneDate" type="date" name="fecha" value="${milestoneData.fecha || AppUtils.toISODate(new Date())}">
      </div>
      <div class="form-group">
        <label for="milestoneNote">Nota</label>
        <textarea id="milestoneNote" name="nota" rows="3">${milestoneData.nota || ''}</textarea>
      </div>
    `;
    const { close } = AppUI.createModal({
      title: isEdit ? 'Editar hito' : 'Nuevo hito',
      content: form,
      actions: [
        { label: 'Cancelar', variant: 'outline', onClick: ({ close: closeModal }) => closeModal() },
        {
          label: 'Guardar',
          onClick: () => {
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());
            if (isEdit) {
              AppState.updateMilestone(project.id, milestone.id, payload);
            } else {
              AppState.addMilestone(project.id, payload);
            }
            AppUI.toast('Hito guardado', { type: 'success' });
            render(containerRef);
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  const openQuickTask = () => {
    const project = AppState.getProjects()[0];
    if (!project) {
      AppUI.toast('Necesitas un proyecto para crear tareas', { type: 'warning' });
      return;
    }
    openTaskForm(project);
  };

  const openCreateProject = () => openProjectForm();

  return {
    init,
    render,
    openCreateProject,
    openQuickTask
  };
})();

window.ProjectsModule = ProjectsModule;
