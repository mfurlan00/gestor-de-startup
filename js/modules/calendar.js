/* global AppState, AppUtils, AppUI */
const CalendarModule = (() => {
  const state = {
    currentDate: new Date(),
    view: 'month',
    project: 'todos',
    etiqueta: ''
  };

  let containerRef = null;

  const init = () => {};

  const render = (container) => {
    containerRef = container;
    renderCalendarPage();
  };

  const getAllEvents = () => {
    const events = [...AppState.getCalendarEvents()];
    AppState.getProjects().forEach((project) => {
      project.hitos.forEach((hito) => {
        events.push({
          id: `milestone-${hito.id}`,
          titulo: `${hito.titulo} (${project.nombre})`,
          fecha: hito.fecha,
          tipo: 'hito',
          proyectoId: project.id
        });
      });
      project.tareas.forEach((task) => {
        if (task.fechaLimite) {
          events.push({
            id: `task-${task.id}`,
            titulo: `Tarea: ${task.titulo}`,
            fecha: task.fechaLimite,
            tipo: 'tarea',
            proyectoId: project.id
          });
        }
      });
    });
    return events;
  };

  const renderCalendarPage = () => {
    const container = containerRef;
    container.innerHTML = '';
    const page = document.createElement('section');
    page.className = 'page';

    const header = document.createElement('div');
    header.className = 'page-header';
    header.innerHTML = `
      <h1 class="page-title">Calendario</h1>
      <div class="actions-group">
        <button id="prevPeriodBtn" class="outline-button">Anterior</button>
        <button id="todayBtn" class="outline-button">Hoy</button>
        <button id="nextPeriodBtn" class="outline-button">Siguiente</button>
        <button id="newEventBtn">Nuevo evento</button>
      </div>
    `;
    page.appendChild(header);

    const filters = document.createElement('div');
    filters.className = 'card filter-bar';
    const projects = [
      'todos',
      ...AppState.getProjects()
        .map((project) => project.id)
    ];
    filters.innerHTML = `
      <select id="calendarView">
        <option value="month">Vista mensual</option>
        <option value="week">Vista semanal</option>
      </select>
      <select id="calendarProject">
        ${projects
          .map((projectId) => {
            if (projectId === 'todos') return '<option value="todos">Todos los proyectos</option>';
            const project = AppState.getProjects().find((p) => p.id === projectId);
            return `<option value="${projectId}">${(project ? project.nombre : 'Proyecto')}</option>`;
          })
          .join('')}
      </select>
      <input type="text" id="calendarTag" placeholder="Etiqueta">
    `;
    page.appendChild(filters);

    const calendarCard = document.createElement('div');
    calendarCard.className = 'card calendar';
    calendarCard.innerHTML = `
      <div class="calendar__header">
        <h2 id="calendarCurrentLabel"></h2>
      </div>
      <div id="calendarGrid"></div>
    `;
    page.appendChild(calendarCard);
    container.appendChild(page);

    filters.querySelector('#calendarView').value = state.view;
    filters.querySelector('#calendarProject').value = state.project;
    filters.querySelector('#calendarTag').value = state.etiqueta;

    filters.querySelector('#calendarView').addEventListener('change', (event) => {
      state.view = event.target.value;
      renderCalendarPage();
    });
    filters.querySelector('#calendarProject').addEventListener('change', (event) => {
      state.project = event.target.value;
      renderCalendarPage();
    });
    filters.querySelector('#calendarTag').addEventListener('keyup', AppUtils.debounce((event) => {
      state.etiqueta = event.target.value;
      renderCalendarPage();
    }, 200));

    header.querySelector('#prevPeriodBtn').addEventListener('click', () => {
      state.currentDate = state.view === 'month'
        ? AppUtils.addDays(new Date(state.currentDate), -30)
        : AppUtils.addDays(new Date(state.currentDate), -7);
      renderCalendarPage();
    });
    header.querySelector('#nextPeriodBtn').addEventListener('click', () => {
      state.currentDate = state.view === 'month'
        ? AppUtils.addDays(new Date(state.currentDate), 30)
        : AppUtils.addDays(new Date(state.currentDate), 7);
      renderCalendarPage();
    });
    header.querySelector('#todayBtn').addEventListener('click', () => {
      state.currentDate = new Date();
      renderCalendarPage();
    });
    header.querySelector('#newEventBtn').addEventListener('click', () => openEventForm());

    renderCalendarGrid(calendarCard.querySelector('#calendarGrid'), calendarCard.querySelector(
      '#calendarCurrentLabel'
    ));
  };

  const filterEvents = (events) => {
    return events.filter((event) => {
      if (state.project !== 'todos' && event.proyectoId && event.proyectoId !== state.project) return false;
      if (state.etiqueta) {
        const clean = AppUtils.sanitizeString(state.etiqueta);
        const matches =
          AppUtils.sanitizeString(event.titulo).includes(clean) ||
          (event.etiquetas || []).some((tag) => AppUtils.sanitizeString(tag).includes(clean));
        if (!matches) return false;
      }
      return true;
    });
  };

  const renderCalendarGrid = (gridContainer, labelElement) => {
    const baseDate = new Date(state.currentDate);
    const events = filterEvents(getAllEvents());
    if (state.view === 'month') {
      const start = AppUtils.startOfMonth(baseDate);
      const days = AppUtils.daysInMonth(baseDate);
      labelElement.textContent = AppUtils.monthLabel(baseDate);
      const grid = document.createElement('div');
      grid.className = 'calendar__grid';
      const firstDay = AppUtils.startOfWeek(start);
      for (let i = 0; i < 42; i += 1) {
        const dayDate = AppUtils.addDays(firstDay, i);
        const iso = AppUtils.toISODate(dayDate);
        const dayCell = document.createElement('div');
        dayCell.className = 'calendar__cell';
        if (dayDate.getMonth() !== baseDate.getMonth()) {
          dayCell.classList.add('text-muted');
        }
        if (AppUtils.isToday(dayDate)) {
          dayCell.classList.add('card--highlight');
        }
        dayCell.dataset.date = iso;
        dayCell.innerHTML = `<div class="calendar__date">${dayDate.getDate()}</div>`;
        const eventList = document.createElement('div');
        eventList.className = 'stack';
        events
          .filter((event) => event.fecha === iso)
          .forEach((event) => {
            const badge = document.createElement('div');
            badge.className = 'calendar__event';
            badge.textContent = event.titulo;
            eventList.appendChild(badge);
          });
        dayCell.appendChild(eventList);
        dayCell.addEventListener('click', () => openEventForm({ fecha: iso }));
        grid.appendChild(dayCell);
      }
      gridContainer.innerHTML = '';
      gridContainer.appendChild(grid);
    } else {
      const weekStart = AppUtils.startOfWeek(baseDate);
      labelElement.textContent = `Semana de ${AppUtils.formatDate(weekStart)}`;
      const list = document.createElement('div');
      list.className = 'list';
      AppUtils.getWeekdays().forEach((weekday, index) => {
        const dayDate = AppUtils.addDays(weekStart, index);
        const iso = AppUtils.toISODate(dayDate);
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `
          <div class="row-between">
            <strong>${weekday.toUpperCase()} · ${AppUtils.formatDate(dayDate)}</strong>
            <button class="outline-button" data-event-add="${iso}">Nuevo evento</button>
          </div>
        `;
        const eventsDay = events.filter((event) => event.fecha === iso);
        if (!eventsDay.length) {
          const empty = document.createElement('p');
          empty.className = 'text-muted';
          empty.textContent = 'Sin eventos';
          item.appendChild(empty);
        } else {
          const eventList = document.createElement('div');
          eventList.className = 'list';
          eventsDay.forEach((event) => {
            const eventItem = document.createElement('div');
            eventItem.className = 'list-item';
            eventItem.textContent = event.titulo;
            eventList.appendChild(eventItem);
          });
          item.appendChild(eventList);
        }
        list.appendChild(item);
      });
      list.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-event-add]');
        if (!btn) return;
        openEventForm({ fecha: btn.dataset.eventAdd });
      });
      gridContainer.innerHTML = '';
      gridContainer.appendChild(list);
    }
  };

  const openEventForm = (defaults = {}) => {
    const projects = AppState.getProjects();
    const defaultsData = defaults || {};
    const defaultTags = defaultsData.etiquetas ? defaultsData.etiquetas.join(', ') : '';
    const form = document.createElement('form');
    form.className = 'form-grid';
    form.innerHTML = `
      <div class="form-group">
        <label for="eventTitle">Título</label>
        <input id="eventTitle" name="titulo" required value="${defaults.titulo || ''}">
      </div>
      <div class="form-group">
        <label for="eventDate">Fecha</label>
        <input id="eventDate" type="date" name="fecha" value="${defaults.fecha || AppUtils.toISODate(new Date())}">
      </div>
      <div class="form-group">
        <label for="eventType">Tipo</label>
        <select id="eventType" name="tipo">
          <option value="evento">Evento</option>
          <option value="hito">Hito</option>
          <option value="tarea">Tarea</option>
        </select>
      </div>
      <div class="form-group">
        <label for="eventProject">Proyecto</label>
        <select id="eventProject" name="proyectoId">
          <option value="">Sin proyecto</option>
          ${projects.map((project) => `<option value="${project.id}">${project.nombre}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="eventTags">Etiquetas (coma)</label>
        <input id="eventTags" name="etiquetas" value="${defaultTags}">
      </div>
      <div class="form-group">
        <label for="eventNotes">Descripción</label>
        <textarea id="eventNotes" name="descripcion" rows="3">${defaults.descripcion || ''}</textarea>
      </div>
    `;
    const { close } = AppUI.createModal({
      title: 'Nuevo evento',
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
            payload.proyectoId = payload.proyectoId || undefined;
            AppState.addCalendarEvent(payload);
            AppUI.toast('Evento creado', { type: 'success' });
            renderCalendarPage();
            close();
          }
        }
      ]
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    return close;
  };

  return {
    init,
    render
  };
})();

window.CalendarModule = CalendarModule;
