const sqlite3 = require('sqlite3');
const fs = require('fs');

const db = new sqlite3.Database('./db/grief_support.db');
const sql = fs.readFileSync('./db/create_database.sql', 'utf8');

db.exec(sql, (err) => {
    if (err) {
        console.error('Ошибка:', err.message);
    } else {
        console.log('БД создана: db/grief_support.db');
    }
    db.close();
});
