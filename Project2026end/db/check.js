const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('./db/grief_support.db');

db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, rows) => {
    if (err) {
        console.error(err.message);
    } else {
        console.log('Таблицы в БД:');
        rows.forEach(row => console.log(' -', row.name));
    }
    db.close();
});