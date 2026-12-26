const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const DATE_TIME_REGEX = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

function badRequest(message) {
    const error = new Error(message);
    error.status = 400;
    return error;
}

function pad2(value) {
    return String(value).padStart(2, '0');
}

function localDateString(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function localTimeString(date = new Date()) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function normalizeAppointmentDate(value) {
    const raw = String(value || '').trim();
    const match = DATE_TIME_REGEX.exec(raw);

    if (!match) {
        throw badRequest('Дата должна быть в формате YYYY-MM-DD или YYYY-MM-DD HH:MM');
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (year < 2000 || year > 2100) {
        throw badRequest('Некорректный год');
    }

    const parsed = new Date(year, month - 1, day);
    if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month - 1 ||
        parsed.getDate() !== day
    ) {
        throw badRequest('Такой даты не существует');
    }

    let time = null;
    if (match[4] !== undefined) {
        const hours = Number(match[4]);
        const minutes = Number(match[5]);
        const seconds = match[6] === undefined ? 0 : Number(match[6]);

        if (hours > 23 || minutes > 59 || seconds > 59) {
            throw badRequest('Некорректное время');
        }

        time = `${pad2(hours)}:${pad2(minutes)}`;
    }

    const today = localDateString();
    const now = localTimeString();

    if (raw.slice(0, 10) < today) {
        throw badRequest('Нельзя записаться на прошедшую дату');
    }

    if (raw.slice(0, 10) === today && time && time <= now) {
        throw badRequest('Нельзя записаться на прошедшее время');
    }

    return raw;
}

module.exports = (storage) => {
    // Создать запись к специалисту
    router.post('/', authMiddleware, async (req, res) => {
        try {
            const { id_specialist, date, format } = req.body;

            if (!id_specialist || !date || !format) {
                return res.status(400).json({ error: 'Поля id_specialist, date и format обязательны' });
            }

            const normalizedDate = normalizeAppointmentDate(date);

            const specialist = await storage.getSpecialistById(id_specialist);
            if (!specialist) {
                return res.status(404).json({ error: 'Специалист не найден' });
            }

            const appointmentId = await storage.createAppointment(
                req.userId, id_specialist, normalizedDate, format
            );

            res.json({ status: 'created', appointment_id: appointmentId });
        } catch (err) {
            res.status(err.status || 400).json({ error: err.message });
        }
    });

    // Мои записи
    router.get('/', authMiddleware, async (req, res) => {
        try {
            const appointments = await storage.getAppointmentsByUser(req.userId);
            res.json(appointments);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Перенести запись
    router.patch('/:id', authMiddleware, async (req, res) => {
        try {
            const appointment = await storage.getAppointmentById(req.params.id);

            if (!appointment) {
                return res.status(404).json({ error: 'Запись не найдена' });
            }

            if (appointment.id_user !== req.userId) {
                return res.status(403).json({ error: 'Это не ваша запись' });
            }

            const { date, format } = req.body;

            if (!date || !format) {
                return res.status(400).json({ error: 'Поля date и format обязательны' });
            }

            const normalizedDate = normalizeAppointmentDate(date);
            await storage.updateAppointment(req.params.id, normalizedDate, format);
            res.json({ status: 'updated', appointment_id: Number(req.params.id) });
        } catch (err) {
            res.status(err.status || 400).json({ error: err.message });
        }
    });

    // Отменить запись
    router.delete('/:id', authMiddleware, async (req, res) => {
        try {
            const appointment = await storage.getAppointmentById(req.params.id);

            if (!appointment) {
                return res.status(404).json({ error: 'Запись не найдена' });
            }

            if (appointment.id_user !== req.userId) {
                return res.status(403).json({ error: 'Это не ваша запись' });
            }

            await storage.cancelAppointment(req.params.id);
            res.json({ status: 'cancelled', appointment_id: Number(req.params.id) });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
