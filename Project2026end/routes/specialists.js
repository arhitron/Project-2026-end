const express = require('express');
const router = express.Router();

module.exports = (storage) => {
    router.get('/', async (req, res) => {
        try {
            let minRating;
            if (req.query.min_rating !== undefined && req.query.min_rating !== '') {
                minRating = Number(req.query.min_rating);
                if (!Number.isFinite(minRating) || minRating < 0 || minRating > 100) {
                    return res.status(400).json({ error: 'min_rating должен быть числом от 0 до 100' });
                }
            }

            const filters = {
                specialization: req.query.specialization,
                min_rating: minRating,
                verified: req.query.verified,
                search: req.query.search
            };

            const specialists = await storage.getAllSpecialists(filters);
            res.json(specialists);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/:id', async (req, res) => {
        try {
            const specialist = await storage.getSpecialistById(req.params.id);
            if (!specialist) {
                return res.status(404).json({ error: 'Специалист не найден' });
            }
            res.json(specialist);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
