const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

module.exports = (storage) => {
    router.post('/', authMiddleware, async (req, res) => {
        try {
            const { mood, comment } = req.body;
            const id_user = req.userId;

            if (!mood) {
                return res.status(400).json({ error: 'Поле mood обязательно' });
            }

            const entryId = await storage.createMoodEntry(id_user, mood, comment);
            res.json({ status: 'created', entry_id: entryId });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/', authMiddleware, async (req, res) => {
        try {
            const entries = await storage.getMoodEntriesByUser(req.userId);
            res.json(entries);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/stats', authMiddleware, async (req, res) => {
        try {
            const period = req.query.period || 'all';
            const stats = await storage.getMoodStats(req.userId, period);
            res.json(stats);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};