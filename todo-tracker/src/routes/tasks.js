const express = require('express');
const db = require('../database');
const {
  ALLOWED_PRIORITIES,
  ALLOWED_STATUSES,
  validateTaskInput,
  validateStatusInput
} = require('../validation');

const router = express.Router();

function sendBadRequest(res, message) {
  return res.status(400).json({ error: { message } });
}

function parseId(rawId) {
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Статистика считается по всем задачам, а не только по текущему фильтру.
router.get('/stats', (req, res) => {
  const stats = db.prepare(`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END), 0) AS done,
      COALESCE(SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress,
      COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending
    FROM tasks
  `).get();

  const completionRate = stats.total === 0
    ? 0
    : Math.round((stats.done / stats.total) * 100);

  res.json({ ...stats, completionRate });
});

router.get('/tasks', (req, res) => {
  const { status, priority, sort = 'newest', search = '' } = req.query;

  if (status && status !== 'all' && !ALLOWED_STATUSES.includes(status)) {
    return sendBadRequest(res, 'Некорректный фильтр по статусу.');
  }
  if (priority && priority !== 'all' && !ALLOWED_PRIORITIES.includes(priority)) {
    return sendBadRequest(res, 'Некорректный фильтр по приоритету.');
  }
  if (!['newest', 'oldest'].includes(sort)) {
    return sendBadRequest(res, 'Некорректный вариант сортировки.');
  }
  if (typeof search !== 'string' || search.length > 120) {
    return sendBadRequest(res, 'Поисковый запрос должен содержать не более 120 символов.');
  }

  const conditions = [];
  const params = {};

  if (status && status !== 'all') {
    conditions.push('status = @status');
    params.status = status;
  }
  if (priority && priority !== 'all') {
    conditions.push('priority = @priority');
    params.priority = priority;
  }
  if (search.trim()) {
    // LIKE позволяет искать по названию и описанию. Значение передаётся
    // параметром запроса, поэтому пользовательский ввод не становится SQL-кодом.
    conditions.push('(title LIKE @search OR description LIKE @search)');
    params.search = `%${search.trim()}%`;
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  // Направление сортировки выбирается только из двух заранее разрешённых значений.
  const direction = sort === 'oldest' ? 'ASC' : 'DESC';
  const tasks = db.prepare(`
    SELECT id, title, description, priority, status, created_at
    FROM tasks
    ${whereClause}
    ORDER BY datetime(created_at) ${direction}, id ${direction}
  `).all(params);

  res.json({ tasks });
});

router.post('/tasks', (req, res) => {
  const result = validateTaskInput(req.body);
  if (result.error) return sendBadRequest(res, result.error);

  const insert = db.prepare(`
    INSERT INTO tasks (title, description, priority, status)
    VALUES (@title, @description, @priority, @status)
  `);
  const info = insert.run(result.value);
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid);

  res.status(201).json({ task });
});

router.get('/tasks/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendBadRequest(res, 'Некорректный идентификатор задачи.');

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!task) {
    return res.status(404).json({ error: { message: 'Задача не найдена.' } });
  }

  res.json({ task });
});

router.put('/tasks/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendBadRequest(res, 'Некорректный идентификатор задачи.');

  const result = validateTaskInput(req.body);
  if (result.error) return sendBadRequest(res, result.error);

  const update = db.prepare(`
    UPDATE tasks
    SET title = @title,
        description = @description,
        priority = @priority,
        status = @status
    WHERE id = @id
  `);
  const info = update.run({ ...result.value, id });

  if (info.changes === 0) {
    return res.status(404).json({ error: { message: 'Задача не найдена.' } });
  }

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json({ task });
});

router.patch('/tasks/:id/status', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendBadRequest(res, 'Некорректный идентификатор задачи.');

  const result = validateStatusInput(req.body);
  if (result.error) return sendBadRequest(res, result.error);

  const info = db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(result.value, id);
  if (info.changes === 0) {
    return res.status(404).json({ error: { message: 'Задача не найдена.' } });
  }

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json({ task });
});

router.delete('/tasks/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendBadRequest(res, 'Некорректный идентификатор задачи.');

  const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  if (info.changes === 0) {
    return res.status(404).json({ error: { message: 'Задача не найдена.' } });
  }

  res.json({ message: 'Задача удалена.', id });
});

module.exports = router;
