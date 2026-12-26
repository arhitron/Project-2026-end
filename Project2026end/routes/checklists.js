const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

module.exports = (storage) => {
    // Все чек-листы с прогрессом текущего пользователя
    router.get('/', authMiddleware, async (req, res) => {
        try {
            const rows = await storage.getChecklistsWithProgress(req.userId);
            res.json(rows.map(row => ({
                id: row.id,
                title: row.title,
                category: row.category,
                isCompleted: Boolean(row.is_completed),
                completedAt: row.completed_at || null
            })));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Прогресс по конкретному чек-листу
    router.get('/:id/progress', authMiddleware, async (req, res) => {
        try {
            const checklist = await storage.getChecklistById(req.params.id);
            if (!checklist) {
                return res.status(404).json({ error: 'Чек-лист не найден' });
            }

            const progress = await storage.getChecklistProgress(req.userId, req.params.id);
            res.json(progress || { id_user: req.userId, id_checklist: Number(req.params.id), is_completed: 0 });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Отметить чек-лист как выполненный
    router.post('/:id/progress', authMiddleware, async (req, res) => {
        try {
            const checklist = await storage.getChecklistById(req.params.id);
            if (!checklist) {
                return res.status(404).json({ error: 'Чек-лист не найден' });
            }

            await storage.markChecklistCompleted(req.userId, req.params.id);
            res.json({ status: 'completed', checklist_id: Number(req.params.id) });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Снять отметку
    router.delete('/:id/progress', authMiddleware, async (req, res) => {
        try {
            const checklist = await storage.getChecklistById(req.params.id);
            if (!checklist) {
                return res.status(404).json({ error: 'Чек-лист не найден' });
            }

            await storage.unmarkChecklistCompleted(req.userId, req.params.id);
            res.json({ status: 'unmarked', checklist_id: Number(req.params.id) });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Весь прогресс пользователя
    router.get('/progress/all', authMiddleware, async (req, res) => {
        try {
            const progress = await storage.getAllProgressByUser(req.userId);
            res.json(progress);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
