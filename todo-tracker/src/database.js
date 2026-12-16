const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

// Путь можно переопределить переменной DB_PATH, например для тестовой базы.
const databasePath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'tasks.db');
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

// Используем встроенный SQLite API Node.js (версия 22.5 и новее).
// Нативный пакет better-sqlite3 и инструменты его компиляции больше не нужны.
const db = new DatabaseSync(databasePath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

// CHECK защищает базу даже при записи данных в обход HTTP API.
db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
    description TEXT DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'medium'
      CHECK(priority IN ('low', 'medium', 'high')),
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK(status IN ('pending', 'in_progress', 'done')),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
  CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
  CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at);
`);

module.exports = db;
