const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const { requireRole } = authMiddleware;

const DEFAULT_SCHEDULE = {
    workDays: [1, 2, 3, 4, 5],
    startHour: '09:00',
    endHour: '18:00',
    slotMinutes: 60
};

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function parseWorkDays(value) {
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : DEFAULT_SCHEDULE.workDays;
    } catch {
        return DEFAULT_SCHEDULE.workDays;
    }
}

function formatSchedule(row) {
    if (!row) return { ...DEFAULT_SCHEDULE, workDays: [...DEFAULT_SCHEDULE.workDays] };

    return {
        workDays: parseWorkDays(row.work_days),
        startHour: row.start_hour,
        endHour: row.end_hour,
        slotMinutes: Number(row.slot_minutes) || 60
    };
}

function validateSchedule(body) {
    const workDays = Array.isArray(body.workDays)
        ? body.workDays.map(value => Number(value)).filter(value => Number.isInteger(value) && value >= 0 && value <= 6)
        : null;

    if (!workDays) return { error: 'workDays должен быть массивом дней недели (0–6)' };

    const startHour = String(body.startHour || '');
    const endHour = String(body.endHour || '');
    if (!TIME_REGEX.test(startHour) || !TIME_REGEX.test(endHour)) {
        return { error: 'Время должно быть в формате HH:MM' };
    }
    if (startHour >= endHour) {
        return { error: 'Начало рабочего дня должно быть раньше окончания' };
    }

    const slotMinutes = Number(body.slotMinutes);
    if (!Number.isInteger(slotMinutes) || slotMinutes < 15 || slotMinutes > 240) {
        return { error: 'Длительность слота должна быть от 15 до 240 минут' };
    }

    return {
        schedule: {
            workDays: Array.from(new Set(workDays)).sort((a, b) => a - b),
            startHour,
            endHour,
            slotMinutes
        }
    };
}

module.exports = (storage) => {
    // График текущего психолога
    router.get('/me', authMiddleware, async (req, res) => {
        try {
            const row = await storage.getSchedule(req.userId);
            res.json(formatSchedule(row));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Сохранение графика
    router.put('/me', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const result = validateSchedule(req.body);
            if (result.error) {
                return res.status(400).json({ error: result.error });
            }

            const { schedule } = result;
            await storage.saveSchedule(
                req.userId,
                schedule.workDays,
                schedule.startHour,
                schedule.endHour,
                schedule.slotMinutes
            );

            res.json({ status: 'updated', schedule });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // График специалиста (для клиента на странице записи)
    router.get('/:userId', authMiddleware, async (req, res) => {
        try {
            const userId = Number(req.params.userId);
            if (!Number.isInteger(userId) || userId <= 0) {
                return res.status(400).json({ error: 'Некорректный id специалиста' });
            }

            const row = await storage.getSchedule(userId);
            res.json(formatSchedule(row));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
