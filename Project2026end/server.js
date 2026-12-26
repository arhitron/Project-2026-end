require('dotenv').config();

if (!process.env.JWT_SECRET || !String(process.env.JWT_SECRET).trim()) {
    console.error('Ошибка конфигурации: JWT_SECRET не задан. Добавьте JWT_SECRET в Project2026end/.env.');
    process.exit(1);
}

const express = require('express');
const cors = require('cors');
const path = require('path');
const DataStorage = require('./db/DataStorage');

const authRoutes = require('./routes/auth');
const moodRoutes = require('./routes/mood');
const specialistsRoutes = require('./routes/specialists');
const sosRoutes = require('./routes/sos');
const guidesRoutes = require('./routes/guides');
const exercisesRoutes = require('./routes/exercises');
const groupsRoutes = require('./routes/groups');
const messagesRoutes = require('./routes/messages');
const appointmentsRoutes = require('./routes/appointments');
const checklistsRoutes = require('./routes/checklists');
const favoritesRoutes = require('./routes/favorites');
const surveysRoutes = require('./routes/surveys');
const responsesRoutes = require('./routes/responses');
const psychologistsRoutes = require('./routes/psychologists');
const clientsRoutes = require('./routes/clients');
const schedulesRoutes = require('./routes/schedules');
const bookingsRoutes = require('./routes/bookings');
const authMiddleware = require('./middleware/auth');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
// Фронтенд нового проекта (frontend/public) отдаётся тем же сервером,
// чтобы относительный /api работал без CORS и без второго процесса.
app.use(express.static(path.join(__dirname, '..', 'frontend', 'public')));

const storage = new DataStorage('./db/grief_support.db');
authMiddleware.initAuth(storage);

app.get('/', (req, res) => {
    res.json({ message: 'Сервер работает!' });
});

// Старые эндпоинты (функционал сохранён)
app.use('/api/auth', authRoutes(storage));
app.use('/api/mood', moodRoutes(storage));
app.use('/api/specialists', specialistsRoutes(storage));
app.use('/api/sos', sosRoutes());
app.use('/api/guides', guidesRoutes(storage));
app.use('/api/exercises', exercisesRoutes(storage));
app.use('/api/groups', groupsRoutes(storage));
app.use('/api/messages', messagesRoutes(storage));
app.use('/api/appointments', appointmentsRoutes(storage));
app.use('/api/checklists', checklistsRoutes(storage));
app.use('/api/favorites', favoritesRoutes(storage));

// Эндпоинты нового проекта (опросы, клиенты, расписание, записи)
app.use('/api/surveys', surveysRoutes(storage));
app.use('/api/responses', responsesRoutes(storage));
app.use('/api/psychologists', psychologistsRoutes(storage));
app.use('/api/clients', clientsRoutes(storage));
app.use('/api/schedules', schedulesRoutes(storage));
app.use('/api/bookings', bookingsRoutes(storage));

app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
    await storage.ensureSchema();
    app.listen(PORT, () => {
        console.log(`Сервер запущен: http://localhost:${PORT}`);
        console.log(`Фронтенд: http://localhost:${PORT}/login.html`);
    });
}

start().catch((err) => {
    console.error('Не удалось запустить сервер:', err.message);
    process.exit(1);
});
