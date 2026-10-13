const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const ALLOWED_TYPES = ['guide', 'exercise', 'specialist'];

module.exports = (storage) => {
    router.get('/', authMiddleware, async (req, res) => {
        try {
            const itemType = req.query.type;
            const items = await storage.getFavorites(req.userId, itemType);
            res.json(items);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.post('/', authMiddleware, async (req, res) => {
        try {
            const { item_type, item_id } = req.body;

            if (!ALLOWED_TYPES.includes(item_type)) {
                return res.status(400).json({ error: 'Такой тип избранного не поддерживается' });
            }

            if (!item_id) {
                return res.status(400).json({ error: 'Укажите item_id' });
            }

            await storage.addFavorite(req.userId, item_type, item_id);
            res.json({ status: 'added' });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.delete('/:type/:id', authMiddleware, async (req, res) => {
        try {
            const { type, id } = req.params;

            if (!ALLOWED_TYPES.includes(type)) {
                return res.status(400).json({ error: 'Такой тип избранного не поддерживается' });
            }

            await storage.removeFavorite(req.userId, type, id);
            res.json({ status: 'removed' });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};