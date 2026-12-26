const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const DEFAULT_SCHEDULE = {
    workDays: [1, 2, 3, 4, 5],
    startHour: '09:00',
    endHour: '18:00',
    slotMinutes: 60
};

function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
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

function parseDateParts(date) {
    const match = DATE_REGEX.exec(date);
    if (!match) return null;

    return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3])
    };
}

function normalizeDate(value) {
    const date = String(value || '');
    const parts = parseDateParts(date);

    if (!parts) {
        throw httpError(400, 'Дата должна быть в формате YYYY-MM-DD');
    }

    if (parts.year < 2000 || parts.year > 2100) {
        throw httpError(400, 'Некорректный год');
    }

    // Строгая проверка календарной даты: 2027-02-30 и 2027-02-29 не должны проходить.
    const parsed = new Date(parts.year, parts.month - 1, parts.day);
    if (
        parsed.getFullYear() !== parts.year ||
        parsed.getMonth() !== parts.month - 1 ||
        parsed.getDate() !== parts.day
    ) {
        throw httpError(400, 'Такой даты не существует');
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

function timeToMinutes(value) {
    const [hours, minutes] = String(value).split(':').map(Number);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return NaN;
    return hours * 60 + minutes;
}

function weekdayOf(date) {
    const parts = parseDateParts(date);
    return new Date(parts.year, parts.month - 1, parts.day).getDay();
}

function parseWorkDays(value) {
    try {
        const days = JSON.parse(value);
        if (!Array.isArray(days)) return DEFAULT_SCHEDULE.workDays;
        return days
            .map(Number)
            .filter(day => Number.isInteger(day) && day >= 0 && day <= 6);
    } catch {
        return DEFAULT_SCHEDULE.workDays;
    }
}

function scheduleFromRow(row) {
    if (!row) {
        return {
            ...DEFAULT_SCHEDULE,
            workDays: [...DEFAULT_SCHEDULE.workDays]
        };
    }

    return {
        workDays: parseWorkDays(row.work_days),
        startHour: row.start_hour || DEFAULT_SCHEDULE.startHour,
        endHour: row.end_hour || DEFAULT_SCHEDULE.endHour,
        slotMinutes: Number(row.slot_minutes) || DEFAULT_SCHEDULE.slotMinutes
    };
}

function ensureNotPast(date, time, now = new Date()) {
    const today = localDateString(now);
    const currentTime = localTimeString(now);

    if (date < today) {
        throw httpError(400, 'Нельзя записаться на прошедшую дату');
    }

    if (date === today && time <= currentTime) {
        throw httpError(400, 'Нельзя записаться на прошедшее время');
    }
}

async function ensureFitsSchedule(storage, specialistId, date, time) {
    if (!specialistId) return;

    const row = await storage.getSchedule(specialistId);
    const schedule = scheduleFromRow(row);

    if (!schedule.workDays.includes(weekdayOf(date))) {
        throw httpError(400, 'В этот день специалист не принимает');
    }

    const slotMinutes = Number(schedule.slotMinutes) || DEFAULT_SCHEDULE.slotMinutes;
    const start = timeToMinutes(schedule.startHour);
    const end = timeToMinutes(schedule.endHour);
    const minutes = timeToMinutes(time);

    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        !Number.isFinite(minutes) ||
        start >= end
    ) {
        throw httpError(400, 'У специалиста некорректный график приёма');
    }

    if (minutes < start || minutes + slotMinutes > end) {
        throw httpError(400, 'Время вне рабочего графика специалиста');
    }

    if ((minutes - start) % slotMinutes !== 0) {
        throw httpError(400, 'Время не совпадает со слотом консультации');
    }
}

async function validateBookingSlot(storage, specialistId, date, time) {
    ensureNotPast(date, time);
    await ensureFitsSchedule(storage, specialistId, date, time);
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

function isSlotConstraint(err) {
    return String(err && err.code ? err.code : '').includes('SQLITE_CONSTRAINT');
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

            await validateBookingSlot(storage, specialistId, date, time);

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

            if (!bookingId) {
                return res.status(409).json({ error: 'Это время уже занято, выберите другое' });
            }

            const created = await storage.getBookingById(bookingId);
            res.status(201).json({ status: 'created', booking: formatBooking(created) });
        } catch (err) {
            if (isSlotConstraint(err)) {
                return res.status(409).json({ error: 'Это время уже занято, выберите другое' });
            }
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

            await validateBookingSlot(storage, booking.specialist_id, date, time);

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
            if (isSlotConstraint(err)) {
                return res.status(409).json({ error: 'Это время уже занято, выберите другое' });
            }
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
