const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('./db/grief_support.db');

db.all('SELECT id, email, password FROM users', (err, rows) => {
    if (err) console.error(err.message);
    else {
        console.log('Пользователи:');
        rows.forEach(r => console.log(` ID=${r.id} email=${r.email} password=${r.password}`));
    }
    db.close();
});