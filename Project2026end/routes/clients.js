const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const { requireRole } = authMiddleware;

module.exports = (storage) => {
    // Клиенты психолога со статистикой по его опросам
    router.get('/', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const rows = await storage.getClientsWithStats(req.userId);
            res.json(rows.map(row => ({
                id: row.id,
                name: row.full_name || row.nickname || row.email,
                email: row.email,
                assignedCount: Number(row.assigned_count) || 0,
                completedCount: Number(row.completed_count) || 0
            })));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
