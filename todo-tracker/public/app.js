const API_URL = '/api';

const elements = {
  addButtons: [
    document.getElementById('add-task-button'),
    document.getElementById('desktop-add-task-button'),
    document.getElementById('empty-add-button')
  ],
  taskList: document.getElementById('task-list'),
  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptyCopy: document.getElementById('empty-copy'),
  resetFiltersButton: document.getElementById('reset-filters-button'),
  visibleCount: document.getElementById('visible-count'),
  searchInput: document.getElementById('search-input'),
  statusFilter: document.getElementById('status-filter'),
  priorityFilter: document.getElementById('priority-filter'),
  sortSelect: document.getElementById('sort-select'),
  loadError: document.getElementById('load-error'),
  statTotal: document.getElementById('stat-total'),
  statProgress: document.getElementById('stat-progress'),
  statDone: document.getElementById('stat-done'),
  progressPercent: document.getElementById('progress-percent'),
  progressFill: document.getElementById('progress-fill'),
  progressbar: document.getElementById('progressbar'),
  progressCaption: document.getElementById('progress-caption'),
  dialog: document.getElementById('task-dialog'),
  form: document.getElementById('task-form'),
  dialogTitle: document.getElementById('dialog-title'),
  titleInput: document.getElementById('task-title'),
  descriptionInput: document.getElementById('task-description'),
  priorityInput: document.getElementById('task-priority'),
  statusInput: document.getElementById('task-status'),
  formError: document.getElementById('form-error'),
  saveButton: document.getElementById('save-task-button'),
  cancelButton: document.getElementById('cancel-dialog-button'),
  closeButton: document.getElementById('close-dialog-button'),
  toast: document.getElementById('toast')
};

const state = {
  editingTaskId: null,
  searchTimer: null,
  toastTimer: null
};

const STATUS_LABELS = {
  pending: 'Ожидает',
  in_progress: 'В процессе',
  done: 'Выполнена'
};

const PRIORITY_LABELS = {
  low: 'Низкий приоритет',
  medium: 'Средний приоритет',
  high: 'Высокий приоритет'
};

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const message = data?.error?.message || `Не удалось выполнить запрос (код ${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return data;
}

function getCurrentFilters() {
  return {
    status: elements.statusFilter.value,
    priority: elements.priorityFilter.value,
    sort: elements.sortSelect.value,
    search: elements.searchInput.value.trim()
  };
}

function makeQueryString(filters) {
  const params = new URLSearchParams();
  params.set('status', filters.status);
  params.set('priority', filters.priority);
  params.set('sort', filters.sort);
  if (filters.search) params.set('search', filters.search);
  return params.toString();
}

async function refreshDashboard() {
  elements.loadError.hidden = true;
  elements.taskList.setAttribute('aria-busy', 'true');

  try {
    const query = makeQueryString(getCurrentFilters());
    const [tasksData, stats] = await Promise.all([
      apiRequest(`/tasks?${query}`),
      apiRequest('/stats')
    ]);

    renderTasks(tasksData.tasks);
    renderStats(stats);
  } catch (error) {
    elements.loadError.textContent = error.message || 'Не удалось загрузить задачи.';
    elements.loadError.hidden = false;
    elements.emptyState.hidden = true;
    showToast('Не удалось обновить список задач.');
  } finally {
    elements.taskList.setAttribute('aria-busy', 'false');
  }
}

function renderStats(stats) {
  elements.statTotal.textContent = stats.total;
  elements.statProgress.textContent = stats.in_progress;
  elements.statDone.textContent = stats.done;
  elements.progressPercent.textContent = `${stats.completionRate}%`;
  elements.progressFill.style.width = `${stats.completionRate}%`;
  elements.progressbar.setAttribute('aria-valuenow', String(stats.completionRate));

  if (stats.total === 0) {
    elements.progressCaption.textContent = 'Добавьте первую задачу, чтобы начать.';
  } else {
    elements.progressCaption.textContent = `Выполнено ${stats.done} из ${stats.total} задач.`;
  }
}

function renderTasks(tasks) {
  elements.taskList.replaceChildren();
  elements.visibleCount.textContent = String(tasks.length);

  if (tasks.length === 0) {
    const hasFilters = elements.statusFilter.value !== 'all'
      || elements.priorityFilter.value !== 'all'
      || elements.searchInput.value.trim() !== '';

    elements.emptyTitle.textContent = hasFilters ? 'Ничего не найдено' : 'Пока здесь пусто';
    elements.emptyCopy.textContent = hasFilters
      ? 'Попробуйте изменить параметры поиска или сбросить фильтры.'
      : 'Добавьте первую задачу — и пусть дела двигаются вперёд.';
    elements.emptyAddButton = document.getElementById('empty-add-button');
    elements.emptyAddButton.hidden = hasFilters;
    elements.resetFiltersButton.hidden = !hasFilters;
    elements.emptyState.hidden = false;
    return;
  }

  elements.emptyState.hidden = true;
  const fragment = document.createDocumentFragment();
  tasks.forEach((task) => fragment.appendChild(createTaskCard(task)));
  elements.taskList.appendChild(fragment);
}

function createElement(tagName, className, text) {
  const node = document.createElement(tagName);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createIconButton(label, iconName, extraClass = '') {
  const button = createElement('button', `icon-button ${extraClass}`.trim());
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.innerHTML = iconName === 'edit'
    ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.8 4.2 3 3M4 16l3.5-.7L16 6.8a1.7 1.7 0 0 0-2.4-2.4l-8.5 8.5L4 16Z"/></svg>'
    : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 6V4h4v2m-6 0 .7 10h6.6L14 6M8.5 9v4M11.5 9v4"/></svg>';
  return button;
}

function createTaskCard(task) {
  const card = createElement('article', `task-card${task.status === 'done' ? ' is-done' : ''}`);
  card.setAttribute('aria-label', `Задача: ${task.title}`);

  const top = createElement('div', 'task-card-top');
  const badges = createElement('div', 'badges');
  badges.appendChild(createElement('span', `pill priority-${task.priority}`, PRIORITY_LABELS[task.priority]));
  badges.appendChild(createElement('span', `pill status-${task.status}`, STATUS_LABELS[task.status]));
  const createdAt = createElement('time', 'task-date', formatDate(task.created_at));
  createdAt.dateTime = `${task.created_at.replace(' ', 'T')}Z`;
  top.append(badges, createdAt);

  const title = createElement('h3', 'task-title', task.title);
  const description = createElement('p', `task-description${task.description ? '' : ' is-empty'}`,
    task.description || 'Без описания');

  const footer = createElement('div', 'task-card-footer');
  const statusButton = createElement('button', 'status-action');
  statusButton.type = 'button';
  statusButton.appendChild(createStatusIcon());
  statusButton.appendChild(document.createTextNode(getNextStatusLabel(task.status)));
  statusButton.setAttribute('aria-label', `${getNextStatusLabel(task.status)}: ${task.title}`);
  statusButton.addEventListener('click', () => changeTaskStatus(task));

  const actions = createElement('div', 'task-actions');
  const editButton = createIconButton(`Редактировать задачу: ${task.title}`, 'edit');
  editButton.addEventListener('click', () => openEditDialog(task));
  const deleteButton = createIconButton(`Удалить задачу: ${task.title}`, 'delete', 'danger');
  deleteButton.addEventListener('click', () => deleteTask(task));
  actions.append(editButton, deleteButton);
  footer.append(statusButton, actions);

  card.append(top, title, description, footer);
  return card;
}

function createStatusIcon() {
  const wrapper = document.createElement('span');
  wrapper.setAttribute('aria-hidden', 'true');
  wrapper.innerHTML = '<svg viewBox="0 0 16 16"><path d="m3 8 3.2 3.2L13 4.8"/></svg>';
  return wrapper;
}

function getNextStatusLabel(status) {
  if (status === 'pending') return 'Начать';
  if (status === 'in_progress') return 'Завершить';
  return 'Вернуть в ожидание';
}

function getNextStatus(status) {
  if (status === 'pending') return 'in_progress';
  if (status === 'in_progress') return 'done';
  return 'pending';
}

function formatDate(value) {
  // SQLite CURRENT_TIMESTAMP хранится в UTC; добавляем Z, чтобы браузер
  // корректно перевёл время в локальный часовой пояс пользователя.
  const date = new Date(`${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

function openCreateDialog() {
  state.editingTaskId = null;
  elements.form.reset();
  elements.priorityInput.value = 'medium';
  elements.statusInput.value = 'pending';
  elements.dialogTitle.textContent = 'Новая задача';
  elements.saveButton.textContent = 'Сохранить задачу';
  hideFormError();
  elements.dialog.showModal();
  elements.titleInput.focus();
}

function openEditDialog(task) {
  state.editingTaskId = task.id;
  elements.titleInput.value = task.title;
  elements.descriptionInput.value = task.description || '';
  elements.priorityInput.value = task.priority;
  elements.statusInput.value = task.status;
  elements.dialogTitle.textContent = 'Редактировать задачу';
  elements.saveButton.textContent = 'Сохранить изменения';
  hideFormError();
  elements.dialog.showModal();
  elements.titleInput.focus();
}

function closeDialog() {
  if (elements.dialog.open) elements.dialog.close();
}

function showFormError(message) {
  elements.formError.textContent = message;
  elements.formError.hidden = false;
}

function hideFormError() {
  elements.formError.textContent = '';
  elements.formError.hidden = true;
}

async function handleTaskSubmit(event) {
  event.preventDefault();
  hideFormError();

  const payload = {
    title: elements.titleInput.value.trim(),
    description: elements.descriptionInput.value.trim(),
    priority: elements.priorityInput.value,
    status: elements.statusInput.value
  };

  if (!payload.title) {
    showFormError('Введите название задачи.');
    elements.titleInput.focus();
    return;
  }
  if (payload.title.length > 120 || payload.description.length > 1000) {
    showFormError('Проверьте длину названия и описания задачи.');
    return;
  }

  const isEditing = state.editingTaskId !== null;
  const endpoint = isEditing ? `/tasks/${state.editingTaskId}` : '/tasks';
  const method = isEditing ? 'PUT' : 'POST';
  elements.saveButton.disabled = true;

  try {
    await apiRequest(endpoint, { method, body: JSON.stringify(payload) });
    closeDialog();
    await refreshDashboard();
    showToast(isEditing ? 'Изменения сохранены.' : 'Задача добавлена.');
  } catch (error) {
    showFormError(error.message || 'Не удалось сохранить задачу.');
  } finally {
    elements.saveButton.disabled = false;
  }
}

async function changeTaskStatus(task) {
  const status = getNextStatus(task.status);
  try {
    await apiRequest(`/tasks/${task.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    await refreshDashboard();
    showToast(`Статус изменён: ${STATUS_LABELS[status].toLowerCase()}.`);
  } catch (error) {
    showToast(error.message || 'Не удалось изменить статус.');
  }
}

async function deleteTask(task) {
  const shouldDelete = window.confirm(`Удалить задачу «${task.title}»?`);
  if (!shouldDelete) return;

  try {
    await apiRequest(`/tasks/${task.id}`, { method: 'DELETE' });
    await refreshDashboard();
    showToast('Задача удалена.');
  } catch (error) {
    showToast(error.message || 'Не удалось удалить задачу.');
  }
}

function resetFilters() {
  elements.statusFilter.value = 'all';
  elements.priorityFilter.value = 'all';
  elements.sortSelect.value = 'newest';
  elements.searchInput.value = '';
  refreshDashboard();
}

function showToast(message) {
  window.clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add('is-visible');
  state.toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove('is-visible');
  }, 2600);
}

function scheduleSearch() {
  window.clearTimeout(state.searchTimer);
  state.searchTimer = window.setTimeout(refreshDashboard, 250);
}

function bindEvents() {
  elements.addButtons.forEach((button) => button.addEventListener('click', openCreateDialog));
  elements.cancelButton.addEventListener('click', closeDialog);
  elements.closeButton.addEventListener('click', closeDialog);
  elements.form.addEventListener('submit', handleTaskSubmit);
  elements.statusFilter.addEventListener('change', refreshDashboard);
  elements.priorityFilter.addEventListener('change', refreshDashboard);
  elements.sortSelect.addEventListener('change', refreshDashboard);
  elements.searchInput.addEventListener('input', scheduleSearch);
  elements.resetFiltersButton.addEventListener('click', resetFilters);

  // Закрытие при нажатии на затемнённую область за пределами диалога.
  elements.dialog.addEventListener('click', (event) => {
    if (event.target === elements.dialog) closeDialog();
  });
}

bindEvents();
refreshDashboard();
