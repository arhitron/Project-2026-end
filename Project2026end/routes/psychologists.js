const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

module.exports = (storage) => {
    // Справочник психологов для записи на консультацию (новый кабинет)
    router.get('/', authMiddleware, async (req, res) => {
        try {
            const rows = await storage.getPsychologists();
            res.json(rows.map(row => ({
                id: row.id,
                name: row.full_name || row.nickname || row.email,
                specialization: row.specialization || null,
                rating: Number(row.rating) || 0,
                isVerified: Boolean(row.is_verified)
            })));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
