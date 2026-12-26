const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const ALLOWED_TYPES = ['guide', 'exercise', 'specialist'];

async function loadFavoriteTarget(storage, itemType, itemId) {
    if (itemType === 'guide') return storage.getGuideById(itemId);
    if (itemType === 'exercise') return storage.getExerciseById(itemId);
    return storage.getSpecialistById(itemId);
}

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

            const itemId = Number(item_id);
            if (!Number.isInteger(itemId) || itemId <= 0) {
                return res.status(400).json({ error: 'item_id должен быть целым положительным числом' });
            }

            const target = await loadFavoriteTarget(storage, item_type, itemId);
            if (!target) {
                return res.status(404).json({ error: 'Запись для избранного не найдена' });
            }

            await storage.addFavorite(req.userId, item_type, itemId);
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
