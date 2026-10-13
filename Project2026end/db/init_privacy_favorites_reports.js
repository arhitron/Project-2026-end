const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('./db/grief_support.db');

const alters = [
    'ALTER TABLE users ADD COLUMN show_name_in_community INTEGER DEFAULT 1',
    'ALTER TABLE users ADD COLUMN show_posts_in_feed INTEGER DEFAULT 1',
    'ALTER TABLE users ADD COLUMN hide_activity INTEGER DEFAULT 0'
];

const creates = [
    `CREATE TABLE IF NOT EXISTS favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_user INTEGER NOT NULL,
        item_type TEXT NOT NULL,
        item_id INTEGER NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (id_user) REFERENCES users(id),
        UNIQUE (id_user, item_type, item_id)
    )`,
    `CREATE TABLE IF NOT EXISTS reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_message INTEGER NOT NULL,
        id_sender INTEGER NOT NULL,
        reason TEXT NOT NULL,
        comment TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (id_message) REFERENCES messages(id),
        FOREIGN KEY (id_sender) REFERENCES users(id)
    )`
];

let done = 0;
const total = alters.length + creates.length;

function check() {
    done++;
    if (done === total) {
        console.log('Готово.');
        db.close();
    }
}

alters.forEach(sql => {
    db.run(sql, (err) => {
        if (err && !err.message.includes('duplicate column')) console.error('ALTER:', err.message);
        else console.log('ALTER OK');
        check();
    });
});

creates.forEach(sql => {
    db.run(sql, (err) => {
        if (err) console.error('CREATE:', err.message);
        else console.log('CREATE OK');
        check();
    });
});