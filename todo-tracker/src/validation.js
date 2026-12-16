const ALLOWED_PRIORITIES = ['low', 'medium', 'high'];
const ALLOWED_STATUSES = ['pending', 'in_progress', 'done'];

function validateTaskInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Ожидался объект с данными задачи.' };
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const description = input.description == null ? '' : input.description;
  const priority = input.priority ?? 'medium';
  const status = input.status ?? 'pending';

  if (!title) {
    return { error: 'Введите название задачи.' };
  }
  if (title.length > 120) {
    return { error: 'Название задачи не должно быть длиннее 120 символов.' };
  }
  if (typeof description !== 'string') {
    return { error: 'Описание должно быть текстом.' };
  }
  if (description.length > 1000) {
    return { error: 'Описание не должно быть длиннее 1000 символов.' };
  }
  if (!ALLOWED_PRIORITIES.includes(priority)) {
    return { error: 'Выберите корректный приоритет задачи.' };
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return { error: 'Выберите корректный статус задачи.' };
  }

  return {
    value: {
      title,
      description: description.trim(),
      priority,
      status
    }
  };
}

function validateStatusInput(input) {
  if (!input || typeof input.status !== 'string' || !ALLOWED_STATUSES.includes(input.status)) {
    return { error: 'Выберите корректный статус задачи.' };
  }

  return { value: input.status };
}

module.exports = {
  ALLOWED_PRIORITIES,
  ALLOWED_STATUSES,
  validateTaskInput,
  validateStatusInput
};
