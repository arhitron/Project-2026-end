const express = require('express');
const router = express.Router();

module.exports = (storage) => {
    router.get('/', async (req, res) => {
        try {
            const guides = await storage.getAllGuides();
            res.json(guides);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/:id', async (req, res) => {
        try {
            const guide = await storage.getGuideById(req.params.id);
            if (!guide) {
                return res.status(404).json({ error: 'Руководство не найдено' });
            }
            res.json(guide);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/:id/checklists', async (req, res) => {
        try {
            const guide = await storage.getGuideById(req.params.id);
            if (!guide) {
                return res.status(404).json({ error: 'Руководство не найдено' });
            }

            const checklists = await storage.getChecklistsByGuide(req.params.id);
            res.json(checklists);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
