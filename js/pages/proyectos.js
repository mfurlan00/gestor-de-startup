/* global ProjectsModule */
const ProjectsPage = (() => {
  const render = () => {
    const container = document.getElementById('content');
    if (!container) return;
    ProjectsModule.render(container);
  };

  const init = () => {
    if (typeof ProjectsModule.init === 'function') {
      ProjectsModule.init();
    }
    render();

    window.PageController = {
      quickAction: (action) => {
        if (action === 'create-project') {
          ProjectsModule.openCreateProject();
          return true;
        }
        if (action === 'create-task') {
          ProjectsModule.openQuickTask();
          return true;
        }
        return false;
      },
      handleShortcut: (event) => {
        if (event.key.toLowerCase() === 'n') {
          event.preventDefault();
          ProjectsModule.openCreateProject();
        }
      }
    };
  };

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => {
  ProjectsPage.init();
});

window.ProjectsPage = ProjectsPage;
