require('dotenv').config();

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
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const favoritesRoutes = require('./routes/favorites');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const storage = new DataStorage('./db/grief_support.db');

app.get('/', (req, res) => {
    res.json({ message: 'Сервер работает!' });
});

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

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`Сервер запущен: http://localhost:${PORT}`);
});