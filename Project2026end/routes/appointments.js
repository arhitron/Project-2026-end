const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

module.exports = (storage) => {
    // Создать запись к специалисту
    router.post('/', authMiddleware, async (req, res) => {
        try {
            const { id_specialist, date, format } = req.body;

            if (!id_specialist || !date || !format) {
                return res.status(400).json({ error: 'Поля id_specialist, date и format обязательны' });
            }

            const specialist = await storage.getSpecialistById(id_specialist);
            if (!specialist) {
                return res.status(404).json({ error: 'Специалист не найден' });
            }

            const appointmentId = await storage.createAppointment(
                req.userId, id_specialist, date, format
            );

            res.json({ status: 'created', appointment_id: appointmentId });
        } catch (err) {
            res.status(400).json({ error: err.message });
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

            await storage.updateAppointment(req.params.id, date, format);
            res.json({ status: 'updated', appointment_id: Number(req.params.id) });
        } catch (err) {
            res.status(400).json({ error: err.message });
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