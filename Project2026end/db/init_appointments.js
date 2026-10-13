const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('./db/grief_support.db');

const sql = `
CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_user INTEGER NOT NULL,
    id_specialist INTEGER NOT NULL,
    date TEXT NOT NULL,
    format TEXT NOT NULL,
    status TEXT DEFAULT 'scheduled',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_user) REFERENCES users(id),
    FOREIGN KEY (id_specialist) REFERENCES specialists(id)
);
`;

db.run(sql, (err) => {
    if (err) console.error('Ошибка:', err.message);
    else console.log('Таблица appointments создана.');
    db.close();
});