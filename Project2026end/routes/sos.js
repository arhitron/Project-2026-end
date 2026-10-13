const express = require('express');
const router = express.Router();

const SOS_DATA = {
    hotlines: [
        { name: 'Поддержка для людей больных раком', phone: '8 800 100 01 91' },
        { name: 'Поддержка для неизлечимо больных', phone: '8 800 700 84 36' },
        { name: 'Всероссийский детский телефон доверия', phone: '8 800 200 01 22' },
        { name: 'Горячая линия для женщин', phone: '8 800 700 06 00' }
    ],
    grounding_technique: [
        'Шаг 1. Назовите 5 предметов, которые видите.',
        'Шаг 2. Назовите 4 вещи, которые чувствуете телом.',
        'Шаг 3. Назовите 3 вещи, которые слышите.',
        'Шаг 4. Назовите 2 запаха, которые чувствуете.',
        'Шаг 5. Назовите 1 вещь, вкус которой сейчас чувствуете.'
    ]
};

module.exports = () => {
    const router = express.Router();

    router.get('/', (req, res) => {
        res.json(SOS_DATA);
    });

    return router;
};