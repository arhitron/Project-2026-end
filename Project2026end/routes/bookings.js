const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function normalizeDate(value) {
    const date = String(value || '');
    if (!DATE_REGEX.test(date) || Number.isNaN(new Date(`${date}T00:00:00`).getTime())) {
        throw httpError(400, 'Дата должна быть в формате YYYY-MM-DD');
    }
    return date;
}

function normalizeTime(value) {
    const time = String(value || '');
    if (!TIME_REGEX.test(time)) {
        throw httpError(400, 'Время должно быть в формате HH:MM');
    }
    return time;
}

function normalizeFormat(value) {
    const format = String(value || 'Онлайн').trim();
    if (!format || format.length > 40) {
        throw httpError(400, 'Укажите формат консультации');
    }
    return format;
}

function formatBooking(row) {
    return {
        id: row.id,
        clientId: row.client_id,
        clientName: row.client_name || 'Клиент',
        specialistId: row.specialist_id,
        specialistName: row.specialist_name || null,
        date: row.date,
        time: row.time,
        format: row.format,
        status: row.status,
        createdAt: row.created_at
    };
}

function canManage(row, userId) {
    return row.created_by === userId || row.client_id === userId || row.specialist_id === userId;
}

module.exports = (storage) => {
    // Список записей текущего пользователя
    router.get('/', authMiddleware, async (req, res) => {
        try {
            const rows = await storage.getBookingsForUser(req.userId, req.userRole || 'client');
            res.json(rows.map(formatBooking));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Занятые слоты специалиста (без персональных данных клиентов)
    router.get('/busy/:specialistId', authMiddleware, async (req, res) => {
        try {
            const specialistId = Number(req.params.specialistId);
            if (!Number.isInteger(specialistId) || specialistId <= 0) {
                return res.status(400).json({ error: 'Некорректный id специалиста' });
            }

            const rows = await storage.getBusyBookings(specialistId);
            res.json(rows);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Создание записи
    router.post('/', authMiddleware, async (req, res) => {
        try {
            const date = normalizeDate(req.body.date);
            const time = normalizeTime(req.body.time);
            const format = normalizeFormat(req.body.format);
            const role = req.userRole || 'client';

            let specialistId = null;
            let clientId = null;
            let clientName = '';
            let specialistName = '';

            if (role === 'psychologist') {
                const psychologist = await storage.getUserById(req.userId);
                specialistId = req.userId;
                specialistName = psychologist
                    ? (psychologist.full_name || psychologist.nickname)
                    : 'Специалист';

                clientName = String(req.body.clientName || '').trim();
                if (!clientName) {
                    return res.status(400).json({ error: 'Укажите имя клиента' });
                }

                if (req.body.clientId !== undefined && req.body.clientId !== null) {
                    const client = await storage.getUserById(Number(req.body.clientId));
                    if (!client || (client.role || 'client') !== 'client') {
                        return res.status(400).json({ error: 'Клиент не найден' });
                    }
                    clientId = client.id;
                    clientName = client.full_name || client.nickname || clientName;
                }
            } else {
                specialistId = Number(req.body.specialistId);
                if (!Number.isInteger(specialistId) || specialistId <= 0) {
                    return res.status(400).json({ error: 'Выберите специалиста' });
                }

                const specialist = await storage.getUserById(specialistId);
                if (!specialist || (specialist.role || 'client') !== 'psychologist') {
                    return res.status(404).json({ error: 'Специалист не найден' });
                }

                const client = await storage.getUserById(req.userId);
                clientId = req.userId;
                clientName = client ? (client.full_name || client.nickname) : 'Клиент';
                specialistName = specialist.full_name || specialist.nickname;
            }

            const conflict = await storage.findBookingConflict(specialistId, date, time);
            if (conflict) {
                return res.status(409).json({ error: 'Это время уже занято, выберите другое' });
            }

            const bookingId = await storage.createBooking({
                specialistId,
                clientId,
                clientName,
                specialistName,
                date,
                time,
                format,
                createdBy: req.userId
            });

            const created = await storage.getBookingById(bookingId);
            res.status(201).json({ status: 'created', booking: formatBooking(created) });
        } catch (err) {
            res.status(err.status || 400).json({ error: err.message });
        }
    });

    // Перенос записи
    router.patch('/:id', authMiddleware, async (req, res) => {
        try {
            const booking = await storage.getBookingById(req.params.id);
            if (!booking) return res.status(404).json({ error: 'Запись не найдена' });
            if (!canManage(booking, req.userId)) {
                return res.status(403).json({ error: 'Это не ваша запись' });
            }
            if (booking.status === 'cancelled') {
                return res.status(409).json({ error: 'Запись отменена, её нельзя перенести' });
            }

            const date = normalizeDate(req.body.date === undefined ? booking.date : req.body.date);
            const time = normalizeTime(req.body.time === undefined ? booking.time : req.body.time);

            const conflict = await storage.findBookingConflict(
                booking.specialist_id,
                date,
                time,
                booking.id
            );
            if (conflict) {
                return res.status(409).json({ error: 'Это время уже занято, выберите другое' });
            }

            await storage.updateBooking(booking.id, date, time);
            const updated = await storage.getBookingById(booking.id);
            res.json({ status: 'updated', booking: formatBooking(updated) });
        } catch (err) {
            res.status(err.status || 400).json({ error: err.message });
        }
    });

    // Отмена записи
    router.delete('/:id', authMiddleware, async (req, res) => {
        try {
            const booking = await storage.getBookingById(req.params.id);
            if (!booking) return res.status(404).json({ error: 'Запись не найдена' });
            if (!canManage(booking, req.userId)) {
                return res.status(403).json({ error: 'Это не ваша запись' });
            }

            await storage.cancelBooking(booking.id);
            res.json({ status: 'cancelled', booking_id: booking.id });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
