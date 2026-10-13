const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('./db/grief_support.db');

const sql = `
CREATE TABLE IF NOT EXISTS checklist_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_user INTEGER NOT NULL,
    id_checklist INTEGER NOT NULL,
    is_completed INTEGER DEFAULT 0,
    completed_at TEXT,
    FOREIGN KEY (id_user) REFERENCES users(id),
    FOREIGN KEY (id_checklist) REFERENCES checklists(id),
    UNIQUE (id_user, id_checklist)
);
`;

db.run(sql, (err) => {
    if (err) console.error('Ошибка:', err.message);
    else console.log('Таблица checklist_progress создана.');
    db.close();
});