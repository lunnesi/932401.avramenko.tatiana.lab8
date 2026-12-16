const express = require('express');
const path = require('node:path');
const tasksRouter = require('./src/routes/tasks');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.use('/api', tasksRouter);
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', (req, res) => {
  res.status(404).json({ error: { message: 'Такой API-эндпоинт не найден.' } });
});

app.use((req, res) => {
  res.status(404).send('Страница не найдена.');
});

// Единая обработка ошибок: API всегда возвращает понятный JSON-ответ.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      error: { message: 'Слишком большой запрос. Уменьшите размер отправляемых данных.' }
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: { message: 'Не удалось прочитать JSON. Проверьте формат запроса.' }
    });
  }

  console.error(err);
  return res.status(500).json({
    error: { message: 'Внутренняя ошибка сервера. Попробуйте повторить действие.' }
  });
});

app.listen(PORT, () => {
  console.log(`ToDo Tracker запущен: http://localhost:${PORT}`);
});
