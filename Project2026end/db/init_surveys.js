// Применение схемы нового проекта к существующей БД.
// Сервер выполняет это автоматически при старте; скрипт нужен для ручного запуска.
const path = require('path');
const DataStorage = require('./DataStorage');

const storage = new DataStorage(path.join(__dirname, 'grief_support.db'));

storage
    .ensureSchema()
    .then(() => {
        console.log('Схема нового проекта применена: surveys, questions, responses, survey_assignments, schedules, bookings, роли пользователей.');
        process.exit(0);
    })
    .catch((err) => {
        console.error('Ошибка миграции:', err.message);
        process.exit(1);
    });
