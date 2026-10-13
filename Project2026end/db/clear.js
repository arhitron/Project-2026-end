const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('./db/grief_support.db');

db.serialize(() => {
    db.run('DELETE FROM reactions;');
    db.run('DELETE FROM comments;');
    db.run('DELETE FROM messages;');
    db.run('DELETE FROM mood_entries;');
    db.run('DELETE FROM users;');
    db.run('DELETE FROM sqlite_sequence WHERE name IN ("users", "mood_entries", "messages", "comments", "reactions");');
    console.log('Таблицы очищены.');
});

db.close();