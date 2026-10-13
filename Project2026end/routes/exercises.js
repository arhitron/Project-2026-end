const express = require('express');
const router = express.Router();

module.exports = (storage) => {
    router.get('/', async (req, res) => {
        try {
            const exercises = await storage.getAllExercises();
            res.json(exercises);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/type/:type', async (req, res) => {
        try {
            const exercises = await storage.getExercisesByType(req.params.type);
            res.json(exercises);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/:id', async (req, res) => {
        try {
            const exercise = await storage.getExerciseById(req.params.id);
            if (!exercise) {
                return res.status(404).json({ error: 'Упражнение не найдено' });
            }
            res.json(exercise);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};